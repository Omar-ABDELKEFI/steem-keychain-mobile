import {Logger} from '@/services/logging';
import {SteemClient} from './SteemClient';
import {AuthorityError, AuthorityLevel, OPERATION_AUTHORITY} from '@/utils/authority.utils';
import {validateSteemEnginePayload} from '@/utils/steemEngine.utils';
import {auditTransactionBeforeSign} from '@/utils/transactionAudit.utils';
import {
  SteemOperation,
  Authority,
  Asset,
  CommentOptionsOperation,
} from '@/shared/types/steem-operations.types';
import {TransactionResult} from '@/shared/types/steem.types';
import * as dsteem from '@steempro/dsteem';

/**
 * Transaction construction, validation, and broadcasting service for the Steem blockchain.
 *
 * Implements strict authority hierarchy enforcement (posting < active < owner),
 * pre-sign integrity checks against dynamic global properties, and payload validation
 * for custom_json and sidechain (Steem Engine) contracts.
 */
export class TransactionBuilder {
  /**
   * Verifies that the provided private key satisfies the required authority role for the specified account.
   *
   * Enforces Steem consensus hierarchy:
   * Posting < Active < Owner. An active key satisfies posting operations; an owner key satisfies active/posting.
   *
   * @param username - Account on behalf of which the operation is performed
   * @param privateKey - WIF-encoded private key string
   * @param expectedRole - Required authority level ('posting' | 'active' | 'owner')
   * @throws {AuthorityError} If the derived public key does not match or satisfy the authority threshold
   */
  private static async verifyAuthority(
    username: string,
    privateKey: string,
    expectedRole: 'posting' | 'active' | 'owner',
  ) {
    const client = SteemClient.getInstance();
    const account = await client.getAccount(username);
    if (!account) {
      throw new Error(`Account ${username} not found`);
    }

    const derivedPublic = dsteem.PrivateKey.fromString(privateKey).createPublic().toString();

    const checkKeyInAuths = (auths: [string | dsteem.PublicKey, number][]) =>
      auths.some(([pubKey, weight]) => String(pubKey) === derivedPublic && weight > 0);

    let hasAuth = false;
    if (expectedRole === 'posting') {
      hasAuth =
        checkKeyInAuths(account.posting.key_auths) ||
        checkKeyInAuths(account.active.key_auths) ||
        checkKeyInAuths(account.owner.key_auths);
    } else if (expectedRole === 'active') {
      hasAuth =
        checkKeyInAuths(account.active.key_auths) || checkKeyInAuths(account.owner.key_auths);
    } else if (expectedRole === 'owner') {
      hasAuth = checkKeyInAuths(account.owner.key_auths);
    }

    if (!hasAuth) {
      throw new AuthorityError(
        `Provided key does not match ${username}'s ${expectedRole} authority. ` +
          `Operation requires ${expectedRole} key or higher authority.`,
      );
    }
  }

  /**
   * Constructs, signs, and broadcasts a transaction containing one or more operations.
   *
   * Automatically fetches current head block and block prefix from dynamic global properties,
   * sets a 55-second expiration window, executes pre-sign audit guards, and signs using dsteem.
   *
   * @param key - WIF-encoded private key used to sign the transaction
   * @param operations - Array of typed Steem operations to include
   * @param keyType - Optional explicit authority level (deduced from operations if omitted)
   * @returns Broadcast confirmation including transaction ID and block number
   * @throws If pre-sign audit fails or RPC broadcasting rejects
   */
  static async broadcast(
    key: string,
    operations: SteemOperation[],
    keyType?: AuthorityLevel,
  ): Promise<TransactionResult> {
    try {
      const privateKey = dsteem.PrivateKey.fromString(key);
      const steemClient = SteemClient.getInstance();

      const normalizedOps: SteemOperation[] = operations.map((op: unknown) => {
        if (
          Array.isArray(op) &&
          typeof op[0] === 'string' &&
          typeof op[1] === 'object' &&
          op[1] !== null
        ) {
          return {type: op[0], ...(op[1] as Record<string, unknown>)} as SteemOperation;
        }
        return op as SteemOperation;
      });

      let deducedKeyType = keyType;
      if (!deducedKeyType) {
        let highestAuthIndex = -1;
        const hierarchy = ['posting', 'active', 'owner'];
        for (const op of normalizedOps) {
          let requiredRole = OPERATION_AUTHORITY[op.type] || 'posting';
          if (requiredRole === 'dynamic') {
            if (op.type === 'custom_json') {
              requiredRole = op.required_auths?.length ? 'active' : 'posting';
            } else if (op.type === 'account_update' || op.type === 'account_update2') {
              requiredRole = op.owner ? 'owner' : 'active';
            }
          }
          const index = hierarchy.indexOf(requiredRole);
          if (index > highestAuthIndex) {
            highestAuthIndex = index;
          }
        }
        deducedKeyType = hierarchy[Math.max(highestAuthIndex, 0)] as AuthorityLevel;
      }

      const props = await steemClient.getDynamicGlobalProperties();
      const timeStr = props.time.endsWith('Z') ? props.time : `${props.time}Z`;
      const expiration = new Date(new Date(timeStr).getTime() + 55 * 1000)
        .toISOString()
        .split('.')[0];

      const dummyTransaction = {
        ref_block_num: props.head_block_number & 0xffff,
        ref_block_prefix: Buffer.from(props.head_block_id, 'hex').readUInt32LE(4),
        expiration,
        operations: normalizedOps,
        extensions: [] as unknown[],
      };

      const auditResult = auditTransactionBeforeSign(
        dummyTransaction,
        normalizedOps,
        deducedKeyType,
      );
      if (!auditResult.valid) {
        throw new Error(
          `Transaction audit failed: ${auditResult.issues.map(i => i.message).join(', ')}`,
        );
      }

      const formattedOps = normalizedOps.map((op: SteemOperation) => {
        const {type, ...payload} = op;
        return [type, payload] as dsteem.Operation;
      });

      const tx = {
        ref_block_num: props.head_block_number & 0xffff,
        ref_block_prefix: Buffer.from(props.head_block_id, 'hex').readUInt32LE(4),
        expiration,
        operations: formattedOps,
        extensions: [] as unknown[],
      };

      const signedTx = dsteem.cryptoUtils.signTransaction(tx, [privateKey]);
      return await steemClient.broadcastTransaction(signedTx);
    } catch (error) {
      Logger.error('Broadcast failed', error);
      throw error;
    }
  }

  /**
   * Broadcasts a liquid STEEM or SBD token transfer between accounts.
   *
   * @param key - Active private key of sender
   * @param from - Sender username
   * @param to - Recipient username
   * @param amount - Formatted asset string (e.g., '10.000 STEEM' or '5.000 SBD')
   * @param memo - Optional transfer memo (plain or encrypted)
   * @returns Broadcast confirmation result
   */
  static async transfer(
    key: string,
    from: string,
    to: string,
    amount: string,
    memo = '',
  ): Promise<TransactionResult> {
    await this.verifyAuthority(from, key, 'active');
    return await this.broadcast(
      key,
      [{type: 'transfer', from, to, amount: amount as Asset, memo}],
      'active',
    );
  }

  /**
   * Powers up (stakes) liquid STEEM into Vesting Shares (Steem Power).
   *
   * @param key - Active private key of sender
   * @param from - Sender username
   * @param to - Recipient username receiving the staked Steem Power
   * @param amount - Formatted asset string (e.g., '10.000 STEEM')
   * @returns Broadcast confirmation result
   */
  static async powerUp(
    key: string,
    from: string,
    to: string,
    amount: string,
  ): Promise<TransactionResult> {
    await this.verifyAuthority(from, key, 'active');
    return await this.broadcast(
      key,
      [{type: 'transfer_to_vesting', from, to, amount: amount as Asset}],
      'active',
    );
  }

  /**
   * Initiates or cancels a power down (unstaking) of Vesting Shares over a 13-week schedule.
   *
   * @param key - Active private key
   * @param account - Account powering down
   * @param vestingShares - Formatted asset string (e.g., '1000.000000 VESTS', or '0.000000 VESTS' to cancel)
   * @returns Broadcast confirmation result
   */
  static async powerDown(
    key: string,
    account: string,
    vestingShares: string,
  ): Promise<TransactionResult> {
    await this.verifyAuthority(account, key, 'active');
    return await this.broadcast(
      key,
      [{type: 'withdraw_vesting', account, vesting_shares: vestingShares as Asset}],
      'active',
    );
  }

  /**
   * Delegates Vesting Shares (Steem Power) to another account without transferring ownership.
   *
   * @param key - Active private key
   * @param delegator - Account delegating Steem Power
   * @param delegatee - Account receiving delegated Steem Power
   * @param vestingShares - Formatted asset string ('0.000000 VESTS' to revoke delegation)
   * @returns Broadcast confirmation result
   */
  static async delegate(
    key: string,
    delegator: string,
    delegatee: string,
    vestingShares: string,
  ): Promise<TransactionResult> {
    await this.verifyAuthority(delegator, key, 'active');
    return await this.broadcast(
      key,
      [
        {
          type: 'delegate_vesting_shares',
          delegator,
          delegatee,
          vesting_shares: vestingShares as Asset,
        },
      ],
      'active',
    );
  }

  /**
   * Casts an upvote or downvote (flag) on a post or comment.
   *
   * @param key - Posting private key
   * @param voter - Voting account username
   * @param author - Content author username
   * @param permlink - Content permlink identifier
   * @param weight - Vote weight from -10000 (-100%) to 10000 (+100%)
   * @returns Broadcast confirmation result
   */
  static async vote(
    key: string,
    voter: string,
    author: string,
    permlink: string,
    weight: number,
  ): Promise<TransactionResult> {
    await this.verifyAuthority(voter, key, 'posting');
    const clampedWeight = Math.max(-10000, Math.min(10000, weight));
    return await this.broadcast(
      key,
      [{type: 'vote', voter, author, permlink, weight: clampedWeight}],
      'posting',
    );
  }

  /**
   * Publishes a new root post or submits a reply to an existing comment.
   *
   * @param key - Posting private key
   * @param author - Author username
   * @param permlink - Unique URL permlink
   * @param title - Post title (empty for replies)
   * @param body - Markdown / HTML content body
   * @param parentAuthor - Parent author username (empty for root posts)
   * @param parentPermlink - Parent category/tag (for root posts) or parent permlink
   * @param jsonMetadata - Serialized JSON string of post metadata (tags, apps, images)
   * @param commentOptions - Optional JSON string configuring beneficiary payouts or curation rewards
   * @returns Broadcast confirmation result
   */
  static async post(
    key: string,
    author: string,
    permlink: string,
    title: string,
    body: string,
    parentAuthor: string,
    parentPermlink: string,
    jsonMetadata: string,
    commentOptions?: string,
  ): Promise<TransactionResult> {
    await this.verifyAuthority(author, key, 'posting');
    const operations: SteemOperation[] = [
      {
        type: 'comment',
        parent_author: parentAuthor || '',
        parent_permlink: parentPermlink,
        author,
        permlink,
        title: title || '',
        body,
        json_metadata: jsonMetadata || '{}',
      },
    ];

    if (commentOptions && commentOptions.length > 0) {
      try {
        const options = JSON.parse(commentOptions) as Partial<CommentOptionsOperation>;
        operations.push({
          type: 'comment_options',
          author: options.author || author,
          permlink: options.permlink || permlink,
          max_accepted_payout: options.max_accepted_payout || '1000000.000 SBD',
          percent_steem_dollars:
            typeof options.percent_steem_dollars === 'number'
              ? options.percent_steem_dollars
              : 10000,
          allow_votes: typeof options.allow_votes === 'boolean' ? options.allow_votes : true,
          allow_curation_rewards:
            typeof options.allow_curation_rewards === 'boolean'
              ? options.allow_curation_rewards
              : true,
          extensions: Array.isArray(options.extensions) ? options.extensions : [],
        });
      } catch (e) {
        Logger.error('Failed to parse comment_options', e);
        throw new Error(
          `Invalid comment_options JSON: ${e instanceof Error ? e.message : 'Parse error'}`,
        );
      }
    }
    return await this.broadcast(key, operations, 'posting');
  }

  /**
   * Broadcasts a custom_json operation, enforcing sidechain validation for Steem Engine contracts.
   *
   * @param key - Signing private key (posting or active depending on required auths)
   * @param username - Account name
   * @param id - Protocol identifier (e.g. 'ssc-mainnet-steem', 'sm_token_transfer')
   * @param active - True if active authority is required; false for posting
   * @param json - Payload object or pre-serialized JSON string
   * @returns Broadcast confirmation result
   */
  static async broadcastJson(
    key: string,
    username: string,
    id: string,
    active: boolean,
    json: object | string,
  ): Promise<TransactionResult> {
    const jsonStr = typeof json === 'object' ? JSON.stringify(json) : json;

    if (id === 'ssc-mainnet-steem' || id === 'ssc-testnet-steem') {
      const seValid = validateSteemEnginePayload(jsonStr);
      if (!seValid.valid) {
        throw new Error(`Invalid Steem Engine payload: ${seValid.error ?? 'Validation failed'}`);
      }
      if (!active) {
        throw new Error(`Steem Engine operations require active authority.`);
      }
    }

    await this.verifyAuthority(username, key, active ? 'active' : 'posting');

    return await this.broadcast(
      key,
      [
        {
          type: 'custom_json',
          required_auths: active ? [username] : [],
          required_posting_auths: !active ? [username] : [],
          id,
          json: jsonStr,
        },
      ],
      active ? 'active' : 'posting',
    );
  }

  /**
   * Claims pending author and curation reward balances (STEEM, SBD, and VESTS).
   *
   * @param key - Posting private key
   * @param account - Beneficiary account name
   * @param rewardSteem - Formatted reward STEEM asset string
   * @param rewardSbd - Formatted reward SBD asset string
   * @param rewardVests - Formatted reward VESTS asset string
   * @returns Broadcast confirmation result
   */
  static async claimRewardBalance(
    key: string,
    account: string,
    rewardSteem: string,
    rewardSbd: string,
    rewardVests: string,
  ): Promise<TransactionResult> {
    await this.verifyAuthority(account, key, 'posting');
    return await this.broadcast(
      key,
      [
        {
          type: 'claim_reward_balance',
          account,
          reward_steem: rewardSteem as Asset,
          reward_sbd: rewardSbd as Asset,
          reward_vests: rewardVests as Asset,
        },
      ],
      'posting',
    );
  }

  /**
   * Casts a consensus witness vote or revokes a prior vote.
   *
   * @param key - Active private key
   * @param account - Voting account
   * @param witness - Target witness username
   * @param approve - True to vote in favor, false to revoke vote
   * @returns Broadcast confirmation result
   */
  static async witnessVote(
    key: string,
    account: string,
    witness: string,
    approve: boolean,
  ): Promise<TransactionResult> {
    await this.verifyAuthority(account, key, 'active');
    return await this.broadcast(
      key,
      [{type: 'account_witness_vote', account, witness, approve}],
      'active',
    );
  }

  /**
   * Sets or clears a governance voting proxy for the account.
   *
   * @param key - Active private key
   * @param account - Delegating account username
   * @param proxy - Target proxy username, or empty string to revoke proxy
   * @returns Broadcast confirmation result
   */
  static async setProxy(key: string, account: string, proxy: string): Promise<TransactionResult> {
    await this.verifyAuthority(account, key, 'active');
    return await this.broadcast(key, [{type: 'account_witness_proxy', account, proxy}], 'active');
  }

  /**
   * Transfers liquid STEEM or SBD into interest-bearing time-locked savings.
   *
   * @param key - Active private key
   * @param from - Sender account
   * @param to - Recipient account
   * @param amount - Formatted asset string
   * @param memo - Optional transfer memo
   * @returns Broadcast confirmation result
   */
  static async transferToSavings(
    key: string,
    from: string,
    to: string,
    amount: string,
    memo = '',
  ): Promise<TransactionResult> {
    await this.verifyAuthority(from, key, 'active');
    return await this.broadcast(
      key,
      [{type: 'transfer_to_savings', from, to, amount: amount as Asset, memo}],
      'active',
    );
  }

  /**
   * Initiates a withdrawal request from savings back to liquid balance (subject to a 3-day lockup).
   *
   * @param key - Active private key
   * @param from - Owner of savings account
   * @param to - Recipient of liquid funds
   * @param amount - Formatted asset string
   * @param requestId - Unique 32-bit integer identifier for tracking this withdrawal
   * @param memo - Optional transfer memo
   * @returns Broadcast confirmation result
   */
  static async transferFromSavings(
    key: string,
    from: string,
    to: string,
    amount: string,
    requestId: number,
    memo = '',
  ): Promise<TransactionResult> {
    await this.verifyAuthority(from, key, 'active');
    return await this.broadcast(
      key,
      [
        {
          type: 'transfer_from_savings',
          from,
          to,
          amount: amount as Asset,
          memo,
          request_id: requestId,
        },
      ],
      'active',
    );
  }

  /**
   * Cancels a pending savings withdrawal request prior to the 3-day maturity window.
   *
   * @param key - Active private key
   * @param from - Account that initiated the withdrawal
   * @param requestId - ID of the pending withdrawal to cancel
   * @returns Broadcast confirmation result
   */
  static async cancelTransferFromSavings(
    key: string,
    from: string,
    requestId: number,
  ): Promise<TransactionResult> {
    await this.verifyAuthority(from, key, 'active');
    return await this.broadcast(
      key,
      [
        {
          type: 'cancel_transfer_from_savings',
          from,
          request_id: requestId,
        },
      ],
      'active',
    );
  }

  /**
   * Submits a request to convert SBD into STEEM at the median feed exchange rate (subject to a 3.5-day conversion delay).
   *
   * @param key - Active private key
   * @param owner - Account executing conversion
   * @param amount - SBD amount to convert
   * @param requestid - Unique 32-bit integer request ID
   * @returns Broadcast confirmation result
   */
  static async convert(
    key: string,
    owner: string,
    amount: string,
    requestid: number,
  ): Promise<TransactionResult> {
    await this.verifyAuthority(owner, key, 'active');
    const numericStr = amount.replace(/[^0-9.]/g, '');
    const num = parseFloat(numericStr);
    if (isNaN(num) || num <= 0) {
      throw new Error(`Invalid SBD convert amount: '${amount}'`);
    }
    const formattedAmount = `${num.toFixed(3)} SBD` as Asset;
    return await this.broadcast(
      key,
      [
        {
          type: 'convert',
          owner,
          amount: formattedAmount,
          requestid,
        },
      ],
      'active',
    );
  }

  /**
   * Updates an account's cryptographic authorities, memo key, or profile metadata.
   * Requires owner key if updating owner authority; requires active key otherwise.
   *
   * @param key - Signing private key (owner or active)
   * @param account - Target account username
   * @param ownerAuth - New owner authority object (optional)
   * @param activeAuth - New active authority object (optional)
   * @param postingAuth - New posting authority object (optional)
   * @param memoKey - New public memo key string (optional)
   * @param jsonMetadata - New profile metadata JSON string (optional)
   * @returns Broadcast confirmation result
   */
  static async updateAccount(
    key: string,
    account: string,
    ownerAuth: Authority | undefined,
    activeAuth: Authority | undefined,
    postingAuth: Authority | undefined,
    memoKey: string | undefined,
    jsonMetadata: string | undefined,
  ): Promise<TransactionResult> {
    const role = ownerAuth ? 'owner' : 'active';
    if (role === 'owner') {
      await this.verifyAuthority(account, key, 'owner');
    } else {
      await this.verifyAuthority(account, key, 'active').catch(() =>
        this.verifyAuthority(account, key, 'owner'),
      );
    }

    return await this.broadcast(
      key,
      [
        {
          type: 'account_update',
          account,
          owner: ownerAuth,
          active: activeAuth,
          posting: postingAuth,
          memo_key: memoKey,
          json_metadata: jsonMetadata,
        },
      ],
      role,
    );
  }

  /**
   * Adds or updates an account authorization weight on an authority structure.
   */
  static addAccountToAuthority(authority: Authority, accountName: string, weight = 1): Authority {
    const newAuth = JSON.parse(JSON.stringify(authority)) as Authority;
    const existing = newAuth.account_auths.find(a => a[0] === accountName);
    if (existing) {
      existing[1] = weight;
    } else {
      const auths = [...newAuth.account_auths, [accountName, weight] as [string, number]];
      auths.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
      (newAuth as unknown as {account_auths: [string, number][]}).account_auths = auths;
    }
    return newAuth;
  }

  /**
   * Removes an account authorization from an authority structure.
   */
  static removeAccountFromAuthority(authority: Authority, accountName: string): Authority {
    const newAuth = JSON.parse(JSON.stringify(authority)) as Authority;
    (newAuth as unknown as {account_auths: [string, number][]}).account_auths =
      newAuth.account_auths.filter(a => a[0] !== accountName);
    return newAuth;
  }

  /**
   * Adds or updates a public key authorization weight on an authority structure.
   */
  static addKeyToAuthority(authority: Authority, publicKey: string, weight = 1): Authority {
    const newAuth = JSON.parse(JSON.stringify(authority)) as Authority;
    const existing = newAuth.key_auths.find(a => a[0] === publicKey);
    if (existing) {
      existing[1] = weight;
    } else {
      const auths = [...newAuth.key_auths, [publicKey, weight] as [string, number]];
      auths.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
      (newAuth as unknown as {key_auths: [string, number][]}).key_auths = auths;
    }
    return newAuth;
  }

  /**
   * Removes a public key authorization from an authority structure.
   */
  static removeKeyFromAuthority(authority: Authority, publicKey: string): Authority {
    const newAuth = JSON.parse(JSON.stringify(authority)) as Authority;
    (newAuth as unknown as {key_auths: [string, number][]}).key_auths = newAuth.key_auths.filter(
      a => a[0] !== publicKey,
    );
    return newAuth;
  }

  /**
   * Creates a new Steem account using a subsidized discounted account creation token.
   *
   * @param key - Active private key of creator
   * @param creator - Creator account name possessing claimed account tokens
   * @param newAccountName - Desired new account username
   * @param owner - Owner authority definition
   * @param active - Active authority definition
   * @param posting - Posting authority definition
   * @param memoKey - Public memo key for the new account
   * @returns Broadcast confirmation result
   */
  static async createClaimedAccount(
    key: string,
    creator: string,
    newAccountName: string,
    owner: Authority,
    active: Authority,
    posting: Authority,
    memoKey: string,
  ): Promise<TransactionResult> {
    await this.verifyAuthority(creator, key, 'active');
    return await this.broadcast(
      key,
      [
        {
          type: 'create_claimed_account',
          creator,
          new_account_name: newAccountName,
          owner,
          active,
          posting,
          memo_key: memoKey,
          json_metadata: '{}',
          extensions: [],
        },
      ],
      'active',
    );
  }

  /**
   * Creates a Steem Proposal System (SPS) funding proposal.
   */
  static async createProposal(
    key: string,
    creator: string,
    receiver: string,
    startDate: string,
    endDate: string,
    dailyPay: string,
    subject: string,
    permlink: string,
    extensions: unknown[] = [],
  ): Promise<TransactionResult> {
    await this.verifyAuthority(creator, key, 'active');
    const numericPay = parseFloat(dailyPay.replace(/[^0-9.]/g, ''));
    if (isNaN(numericPay) || numericPay < 0) {
      throw new Error(`Invalid proposal daily_pay amount: '${dailyPay}'`);
    }
    const formattedDailyPay = `${numericPay.toFixed(3)} SBD` as Asset;
    return await this.broadcast(
      key,
      [
        {
          type: 'create_proposal',
          creator,
          receiver,
          start_date: startDate,
          end_date: endDate,
          daily_pay: formattedDailyPay,
          subject,
          permlink,
          extensions,
        },
      ],
      'active',
    );
  }

  /**
   * Votes or unvotes one or more Steem Proposal System (SPS) proposals.
   */
  static async updateProposalVote(
    key: string,
    voter: string,
    proposalIds: number[],
    approve: boolean,
    extensions: unknown[] = [],
  ): Promise<TransactionResult> {
    await this.verifyAuthority(voter, key, 'active');
    const normalizedIds = proposalIds.filter(id => Number.isInteger(id) && id >= 0);
    if (normalizedIds.length === 0) {
      throw new Error('At least one valid proposal ID is required');
    }
    return await this.broadcast(
      key,
      [
        {
          type: 'update_proposal_votes',
          voter,
          proposal_ids: normalizedIds,
          approve,
          extensions,
        },
      ],
      'active',
    );
  }

  /**
   * Removes one or more Steem Proposal System (SPS) proposals owned by the caller.
   */
  static async removeProposal(
    key: string,
    proposalOwner: string,
    proposalIds: number[],
    extensions: unknown[] = [],
  ): Promise<TransactionResult> {
    await this.verifyAuthority(proposalOwner, key, 'active');
    const normalizedIds = proposalIds.filter(id => Number.isInteger(id) && id >= 0);
    if (normalizedIds.length === 0) {
      throw new Error('At least one valid proposal ID is required');
    }
    return await this.broadcast(
      key,
      [
        {
          type: 'remove_proposal',
          proposal_owner: proposalOwner,
          proposal_ids: normalizedIds,
          extensions,
        },
      ],
      'active',
    );
  }
}
