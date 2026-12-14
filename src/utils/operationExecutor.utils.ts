/**
 * Steem Keychain Mobile - Operation Executor
 *
 * Executes blockchain and cryptographic operations for DApp requests
 * (both auto-approved and confirmed requests).
 */

import {
  KeychainRequest,
  KeychainRequestTypes,
  RequestSuccess,
} from '@/shared/types/keychain.interface';
import {TransactionResult} from '@/shared/types/steem.types';
import {
  vote,
  post,
  transfer,
  broadcastJson,
  broadcast,
  powerUp,
  powerDown,
  delegate,
  witnessVote,
  setProxy,
  spToVestsAsync,
  getAccount,
  updateAccount,
  addAccountToAuthority,
  removeAccountFromAuthority,
  addKeyToAuthority,
  removeKeyFromAuthority,
  createClaimedAccount,
  convert,
  createProposal,
  updateProposalVote,
  removeProposal,
} from './steemLibs.utils';
import {signBuffer, encodeMemo, decodeMemo} from '@/shared/components/bridge';
import * as dsteem from '@steempro/dsteem';
import {withZeroization} from '@/utils/security.utils';
import {resolveAndEncryptMemo, resolveRecipientPublicKey, MemoKeyRole} from './memo.utils';
import {Authority, SteemOperation} from '@/shared/types/steem-operations.types';

export interface DecryptedKeys {
  posting?: string;
  active?: string;
  memo?: string;
  owner?: string;
}

/** Result of a signBuffer operation */
interface SignBufferResult {
  signature: string;
  publicKey: string;
  message: string;
}

/**
 * Execute an operation based on its type
 */
export const executeOperation = async (
  type: string,
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<unknown> => {
  switch (type) {
    case 'vote':
      return executeVote(request, keys, username);
    case 'post':
      return executePost(request, keys, username);
    case 'custom':
      return executeCustomJson(request, keys, username);
    case 'transfer':
      return executeTransfer(request, keys, username);
    case 'delegation':
      return executeDelegation(request, keys, username);
    case 'powerUp':
      return executePowerUp(request, keys, username);
    case 'powerDown':
      return executePowerDown(request, keys, username);
    case 'witnessVote':
      return executeWitnessVote(request, keys, username);
    case 'proxy':
      return executeProxy(request, keys, username);
    case 'broadcast':
      return executeBroadcast(request, keys, username);
    case 'signBuffer':
      return executeSignBuffer(request, keys, username);
    case 'signTx':
      return executeSignTx(request, keys, username);
    case 'encode':
      return executeEncode(request, keys, username);
    case 'encodeWithKeys':
      return executeEncodeWithKeys(request, keys, username);
    case 'decode':
      return executeDecode(request, keys, username);
    case 'addAccountAuthority':
      return executeAddAccountAuthority(request, keys, username);
    case 'removeAccountAuthority':
      return executeRemoveAccountAuthority(request, keys, username);
    case 'addKeyAuthority':
      return executeAddKeyAuthority(request, keys, username);
    case 'removeKeyAuthority':
      return executeRemoveKeyAuthority(request, keys, username);
    case 'createClaimedAccount':
      return executeCreateClaimedAccount(request, keys, username);
    case 'convert':
      return executeConvert(request, keys, username);
    case 'createProposal':
      return executeCreateProposal(request, keys, username);
    case 'removeProposal':
      return executeRemoveProposal(request, keys, username);
    case 'updateProposalVote':
      return executeUpdateProposalVote(request, keys, username);
    case 'addAccount':
      throw new Error('Account import requires interactive user confirmation');
    case 'swap':
      throw new Error('Token swap service is not supported on the Steem blockchain');
    default:
      throw new Error(`Unsupported operation type: ${type}`);
  }
};

const executeVote = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.posting) {
    throw new Error('Posting key required for vote');
  }
  const {author, permlink, weight} = request as KeychainRequest & {
    author: string;
    permlink: string;
    weight: string | number;
  };
  const parsedWeight = isNaN(Number(weight)) ? 0 : Number(weight);
  return vote(keys.posting, username, author, permlink, parsedWeight);
};

const executePost = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.posting) {
    throw new Error('Posting key required for post');
  }
  const {title, body, parent_perm, parent_username, json_metadata, permlink, comment_options} =
    request as KeychainRequest & {
      title?: string;
      body: string;
      parent_perm: string;
      parent_username?: string;
      json_metadata?: string | Record<string, unknown>;
      permlink: string;
      comment_options?: string;
    };
  const metadataStr =
    typeof json_metadata === 'object' && json_metadata !== null
      ? JSON.stringify(json_metadata)
      : json_metadata || '{}';
  return post(
    keys.posting,
    username,
    permlink,
    title || '',
    body,
    parent_username || '',
    parent_perm,
    metadataStr,
    comment_options,
  );
};

const executeCustomJson = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  const {
    id: jsonId,
    json,
    method,
  } = request as KeychainRequest & {id: string; json: string; method?: string};
  const keyType = method?.toLowerCase() || 'posting';
  const key = keyType === 'active' ? keys.active : keys.posting;

  if (!key) {
    throw new Error(`${keyType} key required for custom_json`);
  }

  return broadcastJson(key, username, jsonId, keyType === 'active', json);
};

const executeTransfer = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for transfer');
  }
  const {to, amount, currency, memo} = request as KeychainRequest & {
    to: string;
    amount: string;
    currency: string;
    memo?: string;
  };
  const parsedAmount = parseFloat(amount);
  if (isNaN(parsedAmount) || parsedAmount <= 0) {
    throw new Error('Transfer amount must be a positive number');
  }
  const fullAmount = `${parsedAmount.toFixed(3)} ${currency}`;
  const finalMemo = await resolveAndEncryptMemo(memo, to, () => keys.memo);
  return transfer(keys.active, username, to, fullAmount, finalMemo);
};

const executeDelegation = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for delegation');
  }
  const {delegatee, amount, unit} = request as KeychainRequest & {
    delegatee: string;
    amount: string;
    unit?: string;
  };
  let vestingShares: string;
  if (unit === 'VESTS') {
    vestingShares = `${parseFloat(amount).toFixed(6)} VESTS`;
  } else {
    const vestsAmount = await spToVestsAsync(parseFloat(amount));
    vestingShares = `${parseFloat(vestsAmount).toFixed(6)} VESTS`;
  }
  return delegate(keys.active, username, delegatee, vestingShares);
};

const executePowerUp = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for power up');
  }
  const {recipient, steem} = request as KeychainRequest & {recipient?: string; steem: string};
  const parsedSteem = parseFloat(steem);
  if (isNaN(parsedSteem) || parsedSteem <= 0) {
    throw new Error('Power up amount must be a positive number');
  }
  const fullAmount = `${parsedSteem.toFixed(3)} STEEM`;
  return powerUp(keys.active, username, recipient || username, fullAmount);
};

const executePowerDown = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for power down');
  }
  const {steem_power} = request as KeychainRequest & {steem_power: string};
  const parsedSp = parseFloat(steem_power);
  if (isNaN(parsedSp) || parsedSp < 0) {
    throw new Error('Power down amount must be non-negative');
  }
  if (parsedSp === 0) {
    return powerDown(keys.active, username, '0.000000 VESTS');
  }
  const vestsAmount = await spToVestsAsync(parsedSp);
  const vestingShares = `${parseFloat(vestsAmount).toFixed(6)} VESTS`;
  return powerDown(keys.active, username, vestingShares);
};

const executeWitnessVote = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for witness vote');
  }
  const {witness, vote: voteFlag} = request as KeychainRequest & {witness: string; vote: boolean};
  return witnessVote(keys.active, username, witness, voteFlag);
};

const executeProxy = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for setting proxy');
  }
  const {proxy} = request as KeychainRequest & {proxy?: string};
  return setProxy(keys.active, username, proxy || '');
};

const executeBroadcast = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  _username: string,
): Promise<TransactionResult> => {
  const {operations, method} = request as KeychainRequest & {
    operations: string | unknown[];
    method?: string;
  };
  const keyType = method?.toLowerCase() || 'posting';
  const key = keyType === 'active' ? keys.active : keyType === 'owner' ? keys.owner : keys.posting;

  if (!key) {
    throw new Error(`${keyType} key required for broadcast`);
  }

  let parsedOps: unknown[];
  if (typeof operations === 'string') {
    try {
      parsedOps = JSON.parse(operations) as unknown[];
    } catch {
      throw new Error('Invalid JSON operations string');
    }
  } else {
    parsedOps = operations;
  }

  if (!Array.isArray(parsedOps)) {
    throw new Error('Broadcast operations must be an array');
  }

  const keyHolder = {value: key};
  return withZeroization(keyHolder, async k => {
    return broadcast(k, parsedOps as unknown as SteemOperation[]);
  });
};

const executeSignBuffer = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  _username: string,
): Promise<SignBufferResult> => {
  const {message, method} = request as KeychainRequest & {message: string; method?: string};
  const keyType = method?.toLowerCase() || 'posting';

  let key: string | undefined;
  switch (keyType) {
    case 'active':
      key = keys.active;
      break;
    case 'owner':
      key = keys.owner;
      break;
    case 'memo':
      key = keys.memo;
      break;
    default:
      key = keys.posting;
  }

  if (!key) {
    throw new Error(`${keyType} key required for signBuffer`);
  }

  const signature = await signBuffer(message, key);
  const privateKey = dsteem.PrivateKey.fromString(key);

  return {
    signature,
    publicKey: privateKey.createPublic().toString(),
    message,
  };
};

const executeSignTx = (
  request: KeychainRequest,
  keys: DecryptedKeys,
  _username: string,
): Promise<unknown> => {
  const {tx, method} = request as KeychainRequest & {
    tx: string | Record<string, unknown>;
    method?: string;
  };
  const keyType = method?.toLowerCase() || 'posting';

  let key: string | undefined;
  switch (keyType) {
    case 'active':
      key = keys.active;
      break;
    case 'owner':
      key = keys.owner;
      break;
    case 'memo':
      key = keys.memo;
      break;
    default:
      key = keys.posting;
  }

  if (!key) {
    throw new Error(`${keyType} key required for signTx`);
  }

  const privateKey = dsteem.PrivateKey.fromString(key);
  const transaction = (typeof tx === 'string'
    ? JSON.parse(tx)
    : tx) as unknown as dsteem.Transaction;
  return Promise.resolve(dsteem.cryptoUtils.signTransaction(transaction, [privateKey]));
};

const resolvePrivateKeyByMethod = (
  keys: DecryptedKeys,
  method?: string,
  defaultRole: MemoKeyRole = 'memo',
): {key: string; keyType: MemoKeyRole} => {
  const rawRole = (method || defaultRole).toLowerCase();
  const keyType: MemoKeyRole =
    rawRole === 'active' || rawRole === 'posting' || rawRole === 'owner' || rawRole === 'memo'
      ? rawRole
      : defaultRole;

  let key: string | undefined;
  switch (keyType) {
    case 'active':
      key = keys.active;
      break;
    case 'posting':
      key = keys.posting;
      break;
    case 'owner':
      key = keys.owner;
      break;
    default:
      key = keys.memo;
      break;
  }

  if (!key) {
    throw new Error(`${keyType} key required for this operation`);
  }
  return {key, keyType};
};

const executeEncode = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  _username: string,
): Promise<string> => {
  const {message, receiver, method} = request as KeychainRequest & {
    message: string;
    receiver?: string;
    method?: string;
  };
  const {key, keyType} = resolvePrivateKeyByMethod(keys, method, 'memo');

  if (!receiver) {
    throw new Error('No recipient provided');
  }

  const recipientPubKey = await resolveRecipientPublicKey(receiver, keyType);
  return encodeMemo(key, recipientPubKey, message);
};

const executeEncodeWithKeys = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  _username: string,
): Promise<Record<string, string>> => {
  const {message, publicKeys, method} = request as KeychainRequest & {
    message: string;
    publicKeys?: string[] | string;
    method?: string;
  };
  const {key} = resolvePrivateKeyByMethod(keys, method, 'memo');

  const keyList: string[] =
    typeof publicKeys === 'string'
      ? (JSON.parse(publicKeys) as string[])
      : Array.isArray(publicKeys)
        ? publicKeys
        : [];

  if (keyList.length === 0) {
    throw new Error('At least one recipient public key is required');
  }

  const normalizedMessage = message.startsWith('#') ? message : `#${message}`;
  const results = new Map<string, string>();

  for (const pubKey of keyList) {
    const trimmedKey = pubKey.trim();
    if (!trimmedKey.startsWith('STM')) {
      throw new Error(`Invalid Steem public key: ${trimmedKey}`);
    }
    const encoded = await encodeMemo(key, trimmedKey, normalizedMessage);
    if (!encoded?.startsWith('#')) {
      throw new Error(`Failed to encode message for public key ${trimmedKey}`);
    }
    results.set(trimmedKey, encoded);
  }

  return Object.fromEntries(results.entries());
};

const executeDecode = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  _username: string,
): Promise<string> => {
  const {message, method} = request as KeychainRequest & {message: string; method?: string};
  const {key, keyType} = resolvePrivateKeyByMethod(keys, method, 'memo');

  const decoded = await decodeMemo(key, message);
  if (decoded === message) {
    throw new Error(`Failed to decode with ${keyType} key`);
  }
  return decoded;
};

const executeAddAccountAuthority = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for adding account authority');
  }
  const {authorizedUsername, role, weight} = request as KeychainRequest & {
    authorizedUsername: string;
    role: string;
    weight: number;
  };
  const chainAccount = await getAccount(username);
  if (!chainAccount) {
    throw new Error(`Account @${username} not found on blockchain`);
  }
  const roleKey = (role || 'posting').toLowerCase();
  const currentAuth = Reflect.get(chainAccount, roleKey) as Authority | undefined;
  if (!currentAuth) {
    throw new Error(`Cannot read ${roleKey} authority from blockchain`);
  }
  const updatedAuth = addAccountToAuthority(currentAuth, authorizedUsername, weight || 1);
  return updateAccount(
    keys.active,
    username,
    roleKey === 'owner' ? updatedAuth : undefined,
    roleKey === 'active' ? updatedAuth : undefined,
    roleKey === 'posting' ? updatedAuth : undefined,
    chainAccount.memo_key,
    chainAccount.json_metadata,
  );
};

const executeRemoveAccountAuthority = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for removing account authority');
  }
  const {authorizedUsername, role} = request as KeychainRequest & {
    authorizedUsername: string;
    role: string;
  };
  const chainAccount = await getAccount(username);
  if (!chainAccount) {
    throw new Error(`Account @${username} not found on blockchain`);
  }
  const roleKey = (role || 'posting').toLowerCase();
  const currentAuth = Reflect.get(chainAccount, roleKey) as Authority | undefined;
  if (!currentAuth) {
    throw new Error(`Cannot read ${roleKey} authority from blockchain`);
  }
  const updatedAuth = removeAccountFromAuthority(currentAuth, authorizedUsername);
  return updateAccount(
    keys.active,
    username,
    roleKey === 'owner' ? updatedAuth : undefined,
    roleKey === 'active' ? updatedAuth : undefined,
    roleKey === 'posting' ? updatedAuth : undefined,
    chainAccount.memo_key,
    chainAccount.json_metadata,
  );
};

const executeAddKeyAuthority = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for adding key authority');
  }
  const {authorizedKey, role, weight} = request as KeychainRequest & {
    authorizedKey: string;
    role: string;
    weight: number;
  };
  if (!authorizedKey?.startsWith('STM')) {
    throw new Error('Invalid public key format. Must start with STM.');
  }
  const chainAccount = await getAccount(username);
  if (!chainAccount) {
    throw new Error(`Account @${username} not found on blockchain`);
  }
  const roleKey = (role || 'posting').toLowerCase();
  const currentAuth = Reflect.get(chainAccount, roleKey) as Authority | undefined;
  if (!currentAuth) {
    throw new Error(`Cannot read ${roleKey} authority from blockchain`);
  }
  const updatedAuth = addKeyToAuthority(currentAuth, authorizedKey, weight || 1);
  return updateAccount(
    keys.active,
    username,
    roleKey === 'owner' ? updatedAuth : undefined,
    roleKey === 'active' ? updatedAuth : undefined,
    roleKey === 'posting' ? updatedAuth : undefined,
    chainAccount.memo_key,
    chainAccount.json_metadata,
  );
};

const executeRemoveKeyAuthority = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for removing key authority');
  }
  const {authorizedKey, role} = request as KeychainRequest & {
    authorizedKey: string;
    role: string;
  };
  const chainAccount = await getAccount(username);
  if (!chainAccount) {
    throw new Error(`Account @${username} not found on blockchain`);
  }
  const roleKey = (role || 'posting').toLowerCase();
  const currentAuth = Reflect.get(chainAccount, roleKey) as Authority | undefined;
  if (!currentAuth) {
    throw new Error(`Cannot read ${roleKey} authority from blockchain`);
  }
  const updatedAuth = removeKeyFromAuthority(currentAuth, authorizedKey);
  return updateAccount(
    keys.active,
    username,
    roleKey === 'owner' ? updatedAuth : undefined,
    roleKey === 'active' ? updatedAuth : undefined,
    roleKey === 'posting' ? updatedAuth : undefined,
    chainAccount.memo_key,
    chainAccount.json_metadata,
  );
};

const parseAuthority = (auth: unknown): Authority => {
  if (typeof auth === 'object' && auth !== null) {
    return auth as Authority;
  }
  try {
    return JSON.parse(String(auth)) as Authority;
  } catch {
    return {
      weight_threshold: 1,
      account_auths: [],
      key_auths: [[String(auth), 1]],
    };
  }
};

const executeCreateClaimedAccount = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for creating claimed account');
  }
  const {new_account, owner, active, posting, memo} = request as KeychainRequest & {
    new_account: string;
    owner: unknown;
    active: unknown;
    posting: unknown;
    memo: string;
  };
  return createClaimedAccount(
    keys.active,
    username,
    new_account.trim().toLowerCase(),
    parseAuthority(owner),
    parseAuthority(active),
    parseAuthority(posting),
    memo || '',
  );
};

const executeConvert = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for conversion');
  }
  const {amount} = request as KeychainRequest & {amount: string};
  const requestId = Math.floor(Date.now() / 1000);
  return convert(keys.active, username, amount, requestId);
};

const parseExtensions = (extensions?: string | unknown[]): unknown[] => {
  if (!extensions) {
    return [];
  }
  if (Array.isArray(extensions)) {
    return extensions;
  }
  try {
    const parsed: unknown = JSON.parse(extensions);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const parseProposalIds = (proposalIds: unknown): number[] => {
  let raw: unknown[];
  if (Array.isArray(proposalIds)) {
    raw = proposalIds;
  } else if (typeof proposalIds === 'string') {
    try {
      const parsed: unknown = JSON.parse(proposalIds);
      raw = Array.isArray(parsed) ? parsed : [Number(proposalIds)];
    } catch {
      raw = proposalIds.split(',').map(s => s.trim());
    }
  } else {
    raw = [];
  }
  return raw.map(id => Number(id)).filter(id => Number.isInteger(id) && id >= 0);
};

const executeCreateProposal = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for creating a proposal');
  }
  const {receiver, subject, permlink, daily_pay, start, end, extensions} =
    request as KeychainRequest & {
      receiver: string;
      subject: string;
      permlink: string;
      daily_pay: string;
      start: string;
      end: string;
      extensions?: string | unknown[];
    };
  return createProposal(
    keys.active,
    username,
    receiver.trim().replace(/^@/, '').toLowerCase(),
    start,
    end,
    daily_pay,
    subject,
    permlink,
    parseExtensions(extensions),
  );
};

const executeRemoveProposal = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for removing a proposal');
  }
  const {proposal_ids, extensions} = request as KeychainRequest & {
    proposal_ids: string | number[];
    extensions?: string | unknown[];
  };
  return removeProposal(
    keys.active,
    username,
    parseProposalIds(proposal_ids),
    parseExtensions(extensions),
  );
};

const executeUpdateProposalVote = async (
  request: KeychainRequest,
  keys: DecryptedKeys,
  username: string,
): Promise<TransactionResult> => {
  if (!keys.active) {
    throw new Error('Active key required for voting on a proposal');
  }
  const {proposal_ids, approve, extensions} = request as KeychainRequest & {
    proposal_ids: string | number[];
    approve: boolean;
    extensions?: string | unknown[];
  };
  return updateProposalVote(
    keys.active,
    username,
    parseProposalIds(proposal_ids),
    approve,
    parseExtensions(extensions),
  );
};

/**
 * Normalize an auto-executed operation result into the canonical Keychain
 * response shape matching interactive confirmation modals.
 */
export const buildAutoExecuteSuccessResponse = (
  data: KeychainRequest,
  requestId: number,
  result: unknown,
): RequestSuccess<KeychainRequest> & {publicKey?: string} => {
  if (
    data.type === KeychainRequestTypes.signBuffer &&
    typeof result === 'object' &&
    result !== null &&
    'signature' in result
  ) {
    const signResult = result as Partial<SignBufferResult>;
    return {
      data,
      request_id: requestId,
      result: signResult.signature,
      ...(signResult.publicKey ? {publicKey: signResult.publicKey} : {}),
      message: 'Message signed successfully',
    };
  }

  return {
    data,
    request_id: requestId,
    result,
    message: `Operation ${data.type} completed successfully`,
  };
};
