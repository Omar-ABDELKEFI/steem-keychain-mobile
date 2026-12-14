import {TransactionBuilder} from '@/services/steem/TransactionBuilder';
import {SteemClient} from '@/services/steem/SteemClient';
import {AuthorityError} from '@/utils/authority.utils';
import {
  auditTransactionBeforeSign,
  validateSteemAsset,
  validateSteemMemo,
} from '@/utils/transactionAudit.utils';
import type {SignedTransaction} from '@steempro/dsteem';

// Real test keys generated via dsteem.PrivateKey.fromLogin('alice', ...)
const ALICE_ACTIVE_KEY = '5KBXVcKMcoF2EQVfTZEw2NLvFGhKF1mXeFXPHsCR95jW8Rwo6KM';
const ALICE_ACTIVE_PUBKEY = 'STM6j2TqVTTEMVbpZMHEEZAQPgJeHfkVAUGdV6wY4vicfNdC1effY';

const ALICE_POSTING_KEY = '5KfFZXFiWnMF7XrepixXf4iEu5WQ4u2TmKvCCkUk9KX7kdj7qa9';
const ALICE_POSTING_PUBKEY = 'STM6ZRdfM6JgCqU3UHMUG2LnN2FjSJpMQboKC9BAfpZMxDzUdSaGN';

import type {TransactionResult} from '@/shared/types/steem.types';
import type {Authority, SteemOperation} from '@/shared/types/steem-operations.types';

describe('Governance & Savings Transactions (TransactionBuilder)', () => {
  let mockBroadcastTx: jest.Mock<Promise<TransactionResult>, [SignedTransaction]>;
  let mockGetAccount: jest.Mock;
  let mockGetDynamicGlobalProps: jest.Mock;

  const mockAliceAccount = {
    name: 'alice',
    posting: {
      weight_threshold: 1,
      account_auths: [] as [string, number][],
      key_auths: [[ALICE_POSTING_PUBKEY, 1]],
    },
    active: {
      weight_threshold: 1,
      account_auths: [] as [string, number][],
      key_auths: [[ALICE_ACTIVE_PUBKEY, 1]],
    },
    owner: {
      weight_threshold: 1,
      account_auths: [] as [string, number][],
      key_auths: [[ALICE_ACTIVE_PUBKEY, 1]],
    },
    memo_key: ALICE_ACTIVE_PUBKEY,
  };

  beforeEach(() => {
    mockBroadcastTx = jest.fn<Promise<TransactionResult>, [SignedTransaction]>().mockResolvedValue({
      id: 'tx_governance_test_123',
      block_num: 80000001,
      trx_num: 0,
      expired: false,
    });

    mockGetAccount = jest.fn().mockImplementation((username: string) => {
      if (username === 'alice') {
        return Promise.resolve(mockAliceAccount);
      }
      return Promise.resolve(null);
    });

    mockGetDynamicGlobalProps = jest.fn().mockResolvedValue({
      head_block_number: 80000000,
      head_block_id: '04c4b4001234567890abcdef1234567890abcdef',
      time: new Date().toISOString().split('.')[0],
      current_supply: '400000000.000 STEEM',
      total_vesting_shares: '1000000000.000000 VESTS',
      total_vesting_fund_steem: '500000000.000 STEEM',
    });

    jest.spyOn(SteemClient, 'getInstance').mockReturnValue({
      getAccount: mockGetAccount,
      getDynamicGlobalProperties: mockGetDynamicGlobalProps,
      broadcastTransaction: mockBroadcastTx,
    } as unknown as SteemClient);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Witness Voting', () => {
    it('should successfully build, sign, and broadcast an approval vote for a witness', async () => {
      const res = await TransactionBuilder.witnessVote(ALICE_ACTIVE_KEY, 'alice', 'stoodkev', true);

      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      expect(signedTx.operations).toHaveLength(1);
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {account: string; witness: string; approve: boolean},
      ];
      expect(opType).toBe('account_witness_vote');
      expect(payload.account).toBe('alice');
      expect(payload.witness).toBe('stoodkev');
      expect(payload.approve).toBe(true);
    });

    it('should successfully build, sign, and broadcast an unvote for a witness', async () => {
      const res = await TransactionBuilder.witnessVote(
        ALICE_ACTIVE_KEY,
        'alice',
        'stoodkev',
        false,
      );

      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {account: string; witness: string; approve: boolean},
      ];
      expect(opType).toBe('account_witness_vote');
      expect(payload.approve).toBe(false);
    });

    it('should reject witness vote when attempted with Posting key', async () => {
      await expect(
        TransactionBuilder.witnessVote(ALICE_POSTING_KEY, 'alice', 'stoodkev', true),
      ).rejects.toThrow(AuthorityError);
      expect(mockBroadcastTx).not.toHaveBeenCalled();
    });
  });

  describe('Witness Proxy', () => {
    it('should successfully set a witness voting proxy', async () => {
      const res = await TransactionBuilder.setProxy(ALICE_ACTIVE_KEY, 'alice', 'stoodkev');

      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      expect(signedTx.operations).toHaveLength(1);
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {account: string; proxy: string},
      ];
      expect(opType).toBe('account_witness_proxy');
      expect(payload.account).toBe('alice');
      expect(payload.proxy).toBe('stoodkev');
    });

    it('should successfully clear a witness voting proxy with empty string', async () => {
      const res = await TransactionBuilder.setProxy(ALICE_ACTIVE_KEY, 'alice', '');

      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {account: string; proxy: string},
      ];
      expect(opType).toBe('account_witness_proxy');
      expect(payload.proxy).toBe('');
    });

    it('should reject proxy operation when attempted with Posting key', async () => {
      await expect(
        TransactionBuilder.setProxy(ALICE_POSTING_KEY, 'alice', 'stoodkev'),
      ).rejects.toThrow(AuthorityError);
      expect(mockBroadcastTx).not.toHaveBeenCalled();
    });
  });

  describe('Power Down (Vesting Withdrawal)', () => {
    it('should successfully start a power down with specified vesting shares', async () => {
      const res = await TransactionBuilder.powerDown(
        ALICE_ACTIVE_KEY,
        'alice',
        '1000.000000 VESTS',
      );

      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      expect(signedTx.operations).toHaveLength(1);
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {account: string; vesting_shares: string},
      ];
      expect(opType).toBe('withdraw_vesting');
      expect(payload.account).toBe('alice');
      expect(payload.vesting_shares).toBe('1000.000000 VESTS');
    });

    it('should successfully cancel a power down using 0.000000 VESTS', async () => {
      const res = await TransactionBuilder.powerDown(ALICE_ACTIVE_KEY, 'alice', '0.000000 VESTS');

      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {account: string; vesting_shares: string},
      ];
      expect(opType).toBe('withdraw_vesting');
      expect(payload.vesting_shares).toBe('0.000000 VESTS');
    });

    it('should reject power down when attempted with Posting key', async () => {
      await expect(
        TransactionBuilder.powerDown(ALICE_POSTING_KEY, 'alice', '1000.000000 VESTS'),
      ).rejects.toThrow(AuthorityError);
      expect(mockBroadcastTx).not.toHaveBeenCalled();
    });
  });

  describe('Savings Operations', () => {
    it('should successfully transfer to savings', async () => {
      const res = await TransactionBuilder.transferToSavings(
        ALICE_ACTIVE_KEY,
        'alice',
        'alice',
        '100.000 STEEM',
        'saving for rainy day',
      );

      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {from: string; to: string; amount: string; memo: string},
      ];
      expect(opType).toBe('transfer_to_savings');
      expect(payload.from).toBe('alice');
      expect(payload.to).toBe('alice');
      expect(payload.amount).toBe('100.000 STEEM');
      expect(payload.memo).toBe('saving for rainy day');
    });

    it('should successfully initiate transfer from savings (withdrawal)', async () => {
      const res = await TransactionBuilder.transferFromSavings(
        ALICE_ACTIVE_KEY,
        'alice',
        'alice',
        '50.000 STEEM',
        987654,
        'emergency fund',
      );

      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {from: string; to: string; amount: string; request_id: number; memo: string},
      ];
      expect(opType).toBe('transfer_from_savings');
      expect(payload.from).toBe('alice');
      expect(payload.to).toBe('alice');
      expect(payload.amount).toBe('50.000 STEEM');
      expect(payload.request_id).toBe(987654);
      expect(payload.memo).toBe('emergency fund');
    });

    it('should successfully cancel a savings withdrawal', async () => {
      const res = await TransactionBuilder.cancelTransferFromSavings(
        ALICE_ACTIVE_KEY,
        'alice',
        987654,
      );

      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {from: string; request_id: number},
      ];
      expect(opType).toBe('cancel_transfer_from_savings');
      expect(payload.from).toBe('alice');
      expect(payload.request_id).toBe(987654);
    });

    it('should reject savings operations when attempted with Posting key', async () => {
      await expect(
        TransactionBuilder.transferToSavings(ALICE_POSTING_KEY, 'alice', 'alice', '100.000 STEEM'),
      ).rejects.toThrow(AuthorityError);
      expect(mockBroadcastTx).not.toHaveBeenCalled();
    });
  });

  describe('Custom JSON & Steem Engine (broadcastJson)', () => {
    it('should successfully broadcast a valid Steem Engine token transfer with active key', async () => {
      const payload = {
        contractName: 'tokens',
        contractAction: 'transfer',
        contractPayload: {symbol: 'BEE', to: 'bob', quantity: '10.000'},
      };
      const res = await TransactionBuilder.broadcastJson(
        ALICE_ACTIVE_KEY,
        'alice',
        'ssc-mainnet-steem',
        true,
        payload,
      );
      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);
      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [opType, opPayload] = signedTx.operations[0] as [
        string,
        {id: string; required_auths: string[]; required_posting_auths: string[]; json: string},
      ];
      expect(opType).toBe('custom_json');
      expect(opPayload.id).toBe('ssc-mainnet-steem');
      expect(opPayload.required_auths).toEqual(['alice']);
      expect(opPayload.required_posting_auths).toEqual([]);
    });

    it('should reject Steem Engine operation when attempted with posting authority', async () => {
      const payload = {
        contractName: 'tokens',
        contractAction: 'transfer',
        contractPayload: {symbol: 'BEE', to: 'bob', quantity: '10.000'},
      };
      await expect(
        TransactionBuilder.broadcastJson(
          ALICE_POSTING_KEY,
          'alice',
          'ssc-mainnet-steem',
          false,
          payload,
        ),
      ).rejects.toThrow('Steem Engine operations require active authority.');
      expect(mockBroadcastTx).not.toHaveBeenCalled();
    });

    it('should reject Steem Engine operation with invalid contract payload', async () => {
      const invalidPayload = {
        contractName: 'invalid_contract',
        contractAction: 'hack',
      };
      await expect(
        TransactionBuilder.broadcastJson(
          ALICE_ACTIVE_KEY,
          'alice',
          'ssc-mainnet-steem',
          true,
          invalidPayload,
        ),
      ).rejects.toThrow(/Invalid Steem Engine payload/);
      expect(mockBroadcastTx).not.toHaveBeenCalled();
    });
    it('should support ssc-testnet-steem contract broadcast with active key', async () => {
      const payload = {
        contractName: 'tokens',
        contractAction: 'transfer',
        contractPayload: {symbol: 'TESTS', to: 'bob', quantity: '5.000'},
      };
      const res = await TransactionBuilder.broadcastJson(
        ALICE_ACTIVE_KEY,
        'alice',
        'ssc-testnet-steem',
        true,
        payload,
      );
      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);
      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [, opPayload] = signedTx.operations[0] as [
        string,
        {id: string; required_auths: string[]; required_posting_auths: string[]; json: string},
      ];
      expect(opPayload.id).toBe('ssc-testnet-steem');
      expect(opPayload.required_auths).toEqual(['alice']);
    });
  });

  describe('Convert Operations (SBD to STEEM)', () => {
    it('should successfully build, sign, and broadcast a conversion with active key', async () => {
      const res = await TransactionBuilder.convert(ALICE_ACTIVE_KEY, 'alice', '25.000 SBD', 778899);
      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);
      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {owner: string; amount: string; requestid: number},
      ];
      expect(opType).toBe('convert');
      expect(payload.owner).toBe('alice');
      expect(payload.amount).toBe('25.000 SBD');
      expect(payload.requestid).toBe(778899);
    });

    it('should reject convert when attempted with Posting key', async () => {
      await expect(
        TransactionBuilder.convert(ALICE_POSTING_KEY, 'alice', '25.000 SBD', 778899),
      ).rejects.toThrow(AuthorityError);
      expect(mockBroadcastTx).not.toHaveBeenCalled();
    });
  });

  describe('Claimed Account Creation (createClaimedAccount)', () => {
    const dummyAuth: Authority = {
      weight_threshold: 1,
      account_auths: [],
      key_auths: [[ALICE_POSTING_PUBKEY, 1]],
    };

    it('should successfully build, sign, and broadcast createClaimedAccount with active key', async () => {
      const res = await TransactionBuilder.createClaimedAccount(
        ALICE_ACTIVE_KEY,
        'alice',
        'charlie',
        dummyAuth,
        dummyAuth,
        dummyAuth,
        ALICE_ACTIVE_PUBKEY,
      );
      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);
      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {creator: string; new_account_name: string; memo_key: string},
      ];
      expect(opType).toBe('create_claimed_account');
      expect(payload.creator).toBe('alice');
      expect(payload.new_account_name).toBe('charlie');
      expect(payload.memo_key).toBe(ALICE_ACTIVE_PUBKEY);
    });

    it('should reject createClaimedAccount when attempted with Posting key', async () => {
      await expect(
        TransactionBuilder.createClaimedAccount(
          ALICE_POSTING_KEY,
          'alice',
          'charlie',
          dummyAuth,
          dummyAuth,
          dummyAuth,
          ALICE_ACTIVE_PUBKEY,
        ),
      ).rejects.toThrow(AuthorityError);
      expect(mockBroadcastTx).not.toHaveBeenCalled();
    });
  });

  describe('Authority Helper Mutations (TransactionBuilder pure helpers)', () => {
    const baseAuth: Authority = {
      weight_threshold: 1,
      account_auths: [['bob', 1]],
      key_auths: [[ALICE_POSTING_PUBKEY, 1]],
    };

    it('should add account to authority maintaining alphabetical sorting without mutating original', () => {
      const updated = TransactionBuilder.addAccountToAuthority(baseAuth, 'alice', 1);
      expect(updated.account_auths).toEqual([
        ['alice', 1],
        ['bob', 1],
      ]);
      expect(baseAuth.account_auths).toEqual([['bob', 1]]);
    });

    it('should remove account from authority without mutating original', () => {
      const updated = TransactionBuilder.removeAccountFromAuthority(baseAuth, 'bob');
      expect(updated.account_auths).toEqual([]);
      expect(baseAuth.account_auths).toEqual([['bob', 1]]);
    });

    it('should add key to authority maintaining sorting without mutating original', () => {
      const newKey = 'STM5NewKeyForTesting1234567890abcdefghijklmnopqr';
      const updated = TransactionBuilder.addKeyToAuthority(baseAuth, newKey, 1);
      expect(updated.key_auths).toHaveLength(2);
      expect(baseAuth.key_auths).toHaveLength(1);
    });

    it('should remove key from authority without mutating original', () => {
      const updated = TransactionBuilder.removeKeyFromAuthority(baseAuth, ALICE_POSTING_PUBKEY);
      expect(updated.key_auths).toEqual([]);
      expect(baseAuth.key_auths).toHaveLength(1);
    });
  });

  describe('Post & Comment Operations (TransactionBuilder.post)', () => {
    it('should successfully broadcast post without comment_options with posting key', async () => {
      const res = await TransactionBuilder.post(
        ALICE_POSTING_KEY,
        'alice',
        'my-first-post',
        'My First Post',
        'This is the body of the post.',
        '',
        'steem',
        JSON.stringify({tags: ['steem', 'test']}),
      );
      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      expect(signedTx.operations).toHaveLength(1);
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {author: string; permlink: string; title: string; body: string},
      ];
      expect(opType).toBe('comment');
      expect(payload.author).toBe('alice');
      expect(payload.permlink).toBe('my-first-post');
      expect(payload.title).toBe('My First Post');
    });

    it('should successfully broadcast post with comment_options', async () => {
      const commentOptions = JSON.stringify({
        max_accepted_payout: '100000.000 SBD',
        percent_steem_dollars: 10000,
        allow_votes: true,
        allow_curation_rewards: true,
        extensions: [],
      });
      const res = await TransactionBuilder.post(
        ALICE_POSTING_KEY,
        'alice',
        'my-monetized-post',
        'Monetized Post',
        'Body content with payout options',
        '',
        'steem',
        '{}',
        commentOptions,
      );
      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      expect(signedTx.operations).toHaveLength(2);
      const [op1Type] = signedTx.operations[0] as [string, unknown];
      const [op2Type, op2Payload] = signedTx.operations[1] as [
        string,
        {author: string; permlink: string; max_accepted_payout: string},
      ];
      expect(op1Type).toBe('comment');
      expect(op2Type).toBe('comment_options');
      expect(op2Payload.author).toBe('alice');
      expect(op2Payload.permlink).toBe('my-monetized-post');
      expect(op2Payload.max_accepted_payout).toBe('100000.000 SBD');
    });

    it('should reject post when attempted with non-matching key', async () => {
      await expect(
        TransactionBuilder.post(
          '5JNonExistentKey111111111111111111111111111111111111',
          'alice',
          'perm',
          'title',
          'body',
          '',
          'steem',
          '{}',
        ),
      ).rejects.toThrow();
    });
  });

  describe('SP Delegation (TransactionBuilder.delegate)', () => {
    it('should successfully broadcast delegation with active key', async () => {
      const res = await TransactionBuilder.delegate(
        ALICE_ACTIVE_KEY,
        'alice',
        'bob',
        '1000.000000 VESTS',
      );
      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {delegator: string; delegatee: string; vesting_shares: string},
      ];
      expect(opType).toBe('delegate_vesting_shares');
      expect(payload.delegator).toBe('alice');
      expect(payload.delegatee).toBe('bob');
      expect(payload.vesting_shares).toBe('1000.000000 VESTS');
    });

    it('should reject delegation when attempted with posting key', async () => {
      await expect(
        TransactionBuilder.delegate(ALICE_POSTING_KEY, 'alice', 'bob', '1000.000000 VESTS'),
      ).rejects.toThrow(AuthorityError);
      expect(mockBroadcastTx).not.toHaveBeenCalled();
    });
  });

  describe('Claim Reward Balance (TransactionBuilder.claimRewardBalance)', () => {
    it('should successfully claim rewards with posting key', async () => {
      const res = await TransactionBuilder.claimRewardBalance(
        ALICE_POSTING_KEY,
        'alice',
        '10.000 STEEM',
        '5.000 SBD',
        '100.000000 VESTS',
      );
      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {account: string; reward_steem: string; reward_sbd: string; reward_vests: string},
      ];
      expect(opType).toBe('claim_reward_balance');
      expect(payload.account).toBe('alice');
      expect(payload.reward_steem).toBe('10.000 STEEM');
      expect(payload.reward_sbd).toBe('5.000 SBD');
      expect(payload.reward_vests).toBe('100.000000 VESTS');
    });
  });

  describe('Account Authority Update (TransactionBuilder.updateAccount)', () => {
    const newAuth: Authority = {
      weight_threshold: 1,
      account_auths: [],
      key_auths: [[ALICE_POSTING_PUBKEY, 1]],
    };

    it('should successfully update active/posting authorities with active key', async () => {
      const res = await TransactionBuilder.updateAccount(
        ALICE_ACTIVE_KEY,
        'alice',
        undefined,
        newAuth,
        newAuth,
        ALICE_ACTIVE_PUBKEY,
        '{}',
      );
      expect(res.id).toBe('tx_governance_test_123');
      expect(mockBroadcastTx).toHaveBeenCalledTimes(1);

      const signedTx = mockBroadcastTx.mock.calls[0][0];
      const [opType, payload] = signedTx.operations[0] as [
        string,
        {account: string; active?: Authority; posting?: Authority},
      ];
      expect(opType).toBe('account_update');
      expect(payload.account).toBe('alice');
      expect(payload.active).toEqual(newAuth);
      expect(payload.posting).toEqual(newAuth);
    });

    it('should reject account update when attempted with Posting key', async () => {
      await expect(
        TransactionBuilder.updateAccount(
          ALICE_POSTING_KEY,
          'alice',
          undefined,
          newAuth,
          newAuth,
          ALICE_ACTIVE_PUBKEY,
          '{}',
        ),
      ).rejects.toThrow(AuthorityError);
      expect(mockBroadcastTx).not.toHaveBeenCalled();
    });
  });

  describe('Pre-Sign Transaction Security Audit (auditTransactionBeforeSign)', () => {
    const validDummyTx = {
      ref_block_num: 12345,
      ref_block_prefix: 67890,
      expiration: new Date(Date.now() + 30000).toISOString().split('.')[0],
      operations: [] as unknown[],
      extensions: [] as unknown[],
    };

    it('should pass audit for valid transaction and mapped operations', () => {
      const ops: SteemOperation[] = [
        {type: 'vote', voter: 'alice', author: 'bob', permlink: 'p', weight: 10000},
      ];
      const res = auditTransactionBeforeSign(validDummyTx, ops, 'posting');
      expect(res.valid).toBe(true);
      expect(res.issues).toHaveLength(0);
    });

    it('should fail audit with CRITICAL issue for unmapped operation type', () => {
      const ops = [{type: 'unknown_unmapped_op_hack'}] as unknown as SteemOperation[];
      const res = auditTransactionBeforeSign(validDummyTx, ops, 'posting');
      expect(res.valid).toBe(false);
      expect(res.issues.some(i => i.severity === 'CRITICAL')).toBe(true);
      expect(res.issues[0].message).toContain(
        "Unknown or unmapped operation type 'unknown_unmapped_op_hack'",
      );
    });

    it('should fail audit with CRITICAL issue for expired transaction', () => {
      const expiredTx = {
        ...validDummyTx,
        expiration: new Date(Date.now() - 60000).toISOString().split('.')[0],
      };
      const ops: SteemOperation[] = [
        {type: 'vote', voter: 'alice', author: 'bob', permlink: 'p', weight: 10000},
      ];
      const res = auditTransactionBeforeSign(expiredTx, ops, 'posting');
      expect(res.valid).toBe(false);
      expect(res.issues.some(i => i.severity === 'CRITICAL' && i.message.includes('expired'))).toBe(
        true,
      );
    });

    it('should fail audit with CRITICAL issue for ref_block_num 0 and prefix 0', () => {
      const invalidRefTx = {
        ...validDummyTx,
        ref_block_num: 0,
        ref_block_prefix: 0,
      };
      const ops: SteemOperation[] = [
        {type: 'vote', voter: 'alice', author: 'bob', permlink: 'p', weight: 10000},
      ];
      const res = auditTransactionBeforeSign(invalidRefTx, ops, 'posting');
      expect(res.valid).toBe(false);
      expect(
        res.issues.some(i => i.severity === 'CRITICAL' && i.message.includes('ref_block_num')),
      ).toBe(true);
    });

    it('should fail audit with CRITICAL issue for expired transaction with ISO Z suffix', () => {
      const expiredZTx = {
        ...validDummyTx,
        expiration: '2020-01-01T00:00:00Z',
      };
      const ops: SteemOperation[] = [
        {type: 'vote', voter: 'alice', author: 'bob', permlink: 'p', weight: 10000},
      ];
      const res = auditTransactionBeforeSign(expiredZTx, ops, 'posting');
      expect(res.valid).toBe(false);
      expect(res.issues.some(i => i.severity === 'CRITICAL' && i.message.includes('expired'))).toBe(
        true,
      );
    });

    it('should fail audit with CRITICAL issue for negative asset amounts', () => {
      const ops: SteemOperation[] = [
        {
          type: 'transfer',
          from: 'alice',
          to: 'bob',
          amount: '-10.000 STEEM' as unknown as SteemOperation extends {amount: infer A}
            ? A
            : never,
          memo: 'test',
        },
      ];
      const res = auditTransactionBeforeSign(validDummyTx, ops, 'active');
      expect(res.valid).toBe(false);
      expect(
        res.issues.some(
          i => i.severity === 'CRITICAL' && i.message.includes('Negative asset amounts'),
        ),
      ).toBe(true);
    });

    it('should fail audit with CRITICAL issue for precision mismatches in transfer and vesting', () => {
      const ops2Decimals: SteemOperation[] = [
        {
          type: 'transfer',
          from: 'alice',
          to: 'bob',
          amount: '1.00 STEEM' as unknown as SteemOperation extends {amount: infer A} ? A : never,
          memo: 'test',
        },
      ];
      const res2 = auditTransactionBeforeSign(validDummyTx, ops2Decimals, 'active');
      expect(res2.valid).toBe(false);
      expect(
        res2.issues.some(
          i => i.severity === 'CRITICAL' && i.message.includes('Precision mismatch'),
        ),
      ).toBe(true);

      const opsVests3Decimals: SteemOperation[] = [
        {
          type: 'delegate_vesting_shares',
          delegator: 'alice',
          delegatee: 'bob',
          vesting_shares: '100.000 VESTS' as unknown as SteemOperation extends {
            vesting_shares: infer V;
          }
            ? V
            : never,
        },
      ];
      const resVests = auditTransactionBeforeSign(validDummyTx, opsVests3Decimals, 'active');
      expect(resVests.valid).toBe(false);
      expect(
        resVests.issues.some(
          i => i.severity === 'CRITICAL' && i.message.includes('requires exactly 6 decimal places'),
        ),
      ).toBe(true);
    });

    it('should fail audit with CRITICAL issue for invalid memo prefix', () => {
      const opsLoneHash: SteemOperation[] = [
        {
          type: 'transfer',
          from: 'alice',
          to: 'bob',
          amount: '1.000 STEEM',
          memo: '#',
        },
      ];
      const resLone = auditTransactionBeforeSign(validDummyTx, opsLoneHash, 'active');
      expect(resLone.valid).toBe(false);
      expect(
        resLone.issues.some(i => i.severity === 'CRITICAL' && i.message.includes('lone "#"')),
      ).toBe(true);

      const opsWhitespaceHash: SteemOperation[] = [
        {
          type: 'transfer',
          from: 'alice',
          to: 'bob',
          amount: '1.000 STEEM',
          memo: '# please decrypt this',
        },
      ];
      const resWs = auditTransactionBeforeSign(validDummyTx, opsWhitespaceHash, 'active');
      expect(resWs.valid).toBe(false);
      expect(
        resWs.issues.some(
          i => i.severity === 'CRITICAL' && i.message.includes('cannot be followed by whitespace'),
        ),
      ).toBe(true);
    });

    it('should fail audit with CRITICAL issue for out-of-range vote weight', () => {
      const opsOverWeight: SteemOperation[] = [
        {type: 'vote', voter: 'alice', author: 'bob', permlink: 'p', weight: 15000},
      ];
      const res = auditTransactionBeforeSign(validDummyTx, opsOverWeight, 'posting');
      expect(res.valid).toBe(false);
      expect(
        res.issues.some(
          i => i.severity === 'CRITICAL' && i.message.includes('between -10000 and 10000'),
        ),
      ).toBe(true);
    });
  });

  describe('Asset & Memo Validators (validateSteemAsset & validateSteemMemo)', () => {
    it('should validate standard 3-decimal STEEM and SBD assets', () => {
      expect(validateSteemAsset('10.000 STEEM', ['STEEM', 'SBD'])).toBeNull();
      expect(validateSteemAsset('0.001 SBD', ['STEEM', 'SBD'])).toBeNull();
      expect(validateSteemAsset('0.000 STEEM', ['STEEM', 'SBD'], true)).toBeNull();
    });

    it('should reject non-positive amounts when allowZero is false', () => {
      expect(validateSteemAsset('0.000 STEEM', ['STEEM', 'SBD'], false)).toContain(
        'must be greater than zero',
      );
      expect(validateSteemAsset('-5.000 STEEM', ['STEEM', 'SBD'])).toContain(
        'Negative asset amounts',
      );
    });

    it('should validate 6-decimal VESTS assets and reject 3-decimal precision mismatches', () => {
      expect(validateSteemAsset('100.123456 VESTS', ['VESTS'])).toBeNull();
      expect(validateSteemAsset('100.123 VESTS', ['VESTS'])).toContain(
        'requires exactly 6 decimal places',
      );
    });

    it('should validate normal memos and detect malformed encrypted memo prefixes', () => {
      expect(validateSteemMemo('plain text memo')).toBeNull();
      expect(validateSteemMemo('')).toBeNull();
      expect(validateSteemMemo('#STM7aBCdef12345678901234567890')).toBeNull();
      expect(validateSteemMemo('#')).toContain('lone "#"');
      expect(validateSteemMemo('# secret info')).toContain('cannot be followed by whitespace');
      expect(validateSteemMemo('a'.repeat(2049))).toContain('exceeds maximum length of 2048 bytes');
    });
  });

  describe('Error Cases & Authority Boundaries', () => {
    it('should reject operation if target account is not found on blockchain', async () => {
      await expect(
        TransactionBuilder.witnessVote(ALICE_ACTIVE_KEY, 'nonexistent_user', 'stoodkev', true),
      ).rejects.toThrow('Account nonexistent_user not found');
      expect(mockBroadcastTx).not.toHaveBeenCalled();
    });
  });
});
