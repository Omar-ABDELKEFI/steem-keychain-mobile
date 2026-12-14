/**
 * Steem Keychain Mobile - Keychain Interface
 *
 * Types for keychain operations and browser request handling.
 * Based on steem-keychain-extension and adapted for mobile WebView integration.
 */

/**
 * Key types in lowercase for internal use
 */
export enum KeychainKeyTypesLC {
  posting = 'posting',
  active = 'active',
  memo = 'memo',
  owner = 'owner',
}

/**
 * Key types with proper casing for display (matching browser extension)
 */
export enum KeychainKeyTypes {
  Posting = 'Posting',
  Active = 'Active',
  Memo = 'Memo',
  Owner = 'Owner',
}

/**
 * Map display key types to lowercase
 */
export const keyTypeToLC = (keyType: KeychainKeyTypes): KeychainKeyTypesLC => {
  const map: Record<KeychainKeyTypes, KeychainKeyTypesLC> = {
    [KeychainKeyTypes.Posting]: KeychainKeyTypesLC.posting,
    [KeychainKeyTypes.Active]: KeychainKeyTypesLC.active,
    [KeychainKeyTypes.Memo]: KeychainKeyTypesLC.memo,
    [KeychainKeyTypes.Owner]: KeychainKeyTypesLC.owner,
  };
  return Reflect.get(map, keyType);
};

/**
 * Map lowercase key types to display
 */
export const lcToKeyType = (keyType: KeychainKeyTypesLC): KeychainKeyTypes => {
  const map: Record<KeychainKeyTypesLC, KeychainKeyTypes> = {
    [KeychainKeyTypesLC.posting]: KeychainKeyTypes.Posting,
    [KeychainKeyTypesLC.active]: KeychainKeyTypes.Active,
    [KeychainKeyTypesLC.memo]: KeychainKeyTypes.Memo,
    [KeychainKeyTypesLC.owner]: KeychainKeyTypes.Owner,
  };
  return Reflect.get(map, keyType);
};

/**
 * Request types supported by the keychain
 */
export enum KeychainRequestTypes {
  decode = 'decode',
  encode = 'encode',
  encodeWithKeys = 'encodeWithKeys',
  signBuffer = 'signBuffer',
  broadcast = 'broadcast',
  addAccountAuthority = 'addAccountAuthority',
  removeAccountAuthority = 'removeAccountAuthority',
  addKeyAuthority = 'addKeyAuthority',
  removeKeyAuthority = 'removeKeyAuthority',
  signTx = 'signTx',
  post = 'post',
  vote = 'vote',
  custom = 'custom',
  transfer = 'transfer',

  delegation = 'delegation',
  witnessVote = 'witnessVote',
  proxy = 'proxy',
  powerUp = 'powerUp',
  powerDown = 'powerDown',
  createClaimedAccount = 'createClaimedAccount',
  addAccount = 'addAccount',
  createProposal = 'createProposal',
  removeProposal = 'removeProposal',
  updateProposalVote = 'updateProposalVote',
  convert = 'convert',

  swap = 'swap',
}

/**
 * Common request parameters sent from the browser
 */
export interface CommonRequestParams {
  rpc?: string;
  domain: string;
  request_id?: number;
  title?: string;
}

/**
 * Decode message request (verify authority)
 */
export interface RequestDecode extends CommonRequestParams {
  type: KeychainRequestTypes.decode;
  username: string;
  message: string;
  method: KeychainKeyTypes;
}

/**
 * Encode message request
 */
export interface RequestEncode extends CommonRequestParams {
  type: KeychainRequestTypes.encode;
  username: string;
  receiver: string;
  message: string;
  method: KeychainKeyTypes;
}

/**
 * Sign buffer request
 */
export interface RequestSignBuffer extends CommonRequestParams {
  type: KeychainRequestTypes.signBuffer;
  username?: string;
  message: string;
  method: KeychainKeyTypes;
}

/**
 * Broadcast operations request
 */
export interface RequestBroadcast extends CommonRequestParams {
  type: KeychainRequestTypes.broadcast;
  username: string;
  operations: string | unknown[];
  method: KeychainKeyTypes;
}

/**
 * Add account authority request
 */
export interface RequestAddAccountAuthority extends CommonRequestParams {
  type: KeychainRequestTypes.addAccountAuthority;
  authorizedUsername: string;
  role: KeychainKeyTypes;
  weight: number;
  username: string;
  method: KeychainKeyTypes.Active;
}

/**
 * Remove account authority request
 */
export interface RequestRemoveAccountAuthority extends CommonRequestParams {
  type: KeychainRequestTypes.removeAccountAuthority;
  authorizedUsername: string;
  role: KeychainKeyTypes;
  username: string;
  method: KeychainKeyTypes.Active;
}

/**
 * Add key authority request
 */
export interface RequestAddKeyAuthority extends CommonRequestParams {
  type: KeychainRequestTypes.addKeyAuthority;
  authorizedKey: string;
  role: KeychainKeyTypes;
  username: string;
  method: KeychainKeyTypes.Active;
  weight: number;
}

/**
 * Remove key authority request
 */
export interface RequestRemoveKeyAuthority extends CommonRequestParams {
  type: KeychainRequestTypes.removeKeyAuthority;
  authorizedKey: string;
  role: KeychainKeyTypes;
  username: string;
  method: KeychainKeyTypes.Active;
}

/**
 * Sign transaction request
 */
export interface RequestSignTx extends CommonRequestParams {
  type: KeychainRequestTypes.signTx;
  username: string;
  tx: Record<string, unknown>;
  method: KeychainKeyTypes;
}

/**
 * Post/comment request
 */
export interface RequestPost extends CommonRequestParams {
  type: KeychainRequestTypes.post;
  username: string;
  title?: string;
  body: string;
  parent_perm: string;
  parent_username?: string;
  json_metadata: string;
  permlink: string;
  comment_options: string;
}

/**
 * Vote request
 */
export interface RequestVote extends CommonRequestParams {
  type: KeychainRequestTypes.vote;
  username: string;
  permlink: string;
  author: string;
  weight: string | number;
}

/**
 * Custom JSON request
 */
export interface RequestCustomJSON extends CommonRequestParams {
  type: KeychainRequestTypes.custom;
  username?: string;
  id: string;
  method: KeychainKeyTypes;
  json: string;
  display_msg: string;
}

/**
 * Transfer request
 */
export interface RequestTransfer extends CommonRequestParams {
  type: KeychainRequestTypes.transfer;
  username?: string;
  to: string;
  amount: string;
  memo: string;
  enforce: boolean;
  currency: string;
}

/**
 * Delegation request
 */
export interface RequestDelegation extends CommonRequestParams {
  type: KeychainRequestTypes.delegation;
  username?: string;
  delegatee: string;
  amount: string;
  unit: 'SP' | 'VESTS';
}

/**
 * Witness vote request
 */
export interface RequestWitnessVote extends CommonRequestParams {
  type: KeychainRequestTypes.witnessVote;
  username?: string;
  witness: string;
  vote: boolean;
}

/**
 * Proxy request
 */
export interface RequestProxy extends CommonRequestParams {
  type: KeychainRequestTypes.proxy;
  username?: string;
  proxy: string;
}

/**
 * Power up request
 */
export interface RequestPowerUp extends CommonRequestParams {
  type: KeychainRequestTypes.powerUp;
  username: string;
  recipient: string;
  steem: string;
}

/**
 * Power down request
 */
export interface RequestPowerDown extends CommonRequestParams {
  type: KeychainRequestTypes.powerDown;
  username: string;
  steem_power: string;
}

/**
 * Create claimed account request
 */
export interface RequestCreateClaimedAccount extends CommonRequestParams {
  type: KeychainRequestTypes.createClaimedAccount;
  username: string;
  new_account: string;
  owner: string;
  active: string;
  posting: string;
  memo: string;
}

/**
 * Keys for add account request
 */
export interface RequestAddAccountKeys {
  posting?: string;
  active?: string;
  memo?: string;
}

/**
 * Add account request
 */
export interface RequestAddAccount extends CommonRequestParams {
  type: KeychainRequestTypes.addAccount;
  username: string;
  keys: RequestAddAccountKeys;
}

/**
 * Convert request (SBD → STEEM, 3.5-day median price)
 * NOTE: Steem only supports SBD→STEEM conversion.
 * Collateralized conversion (STEEM→HBD) is Hive-only (HF25).
 */
export interface RequestConvert extends CommonRequestParams {
  type: KeychainRequestTypes.convert;
  username: string;
  amount: string;
}

/**
 * Encode message with multiple public keys (multisig)
 */
export interface RequestEncodeWithKeys extends CommonRequestParams {
  type: KeychainRequestTypes.encodeWithKeys;
  username: string;
  publicKeys: string[];
  message: string;
  method: KeychainKeyTypes;
}

/**
 * Create SPS proposal request
 */
export interface RequestCreateProposal extends CommonRequestParams {
  type: KeychainRequestTypes.createProposal;
  username: string;
  receiver: string;
  subject: string;
  permlink: string;
  daily_pay: string;
  start: string;
  end: string;
  extensions?: string | unknown[];
}

/**
 * Remove SPS proposal request
 */
export interface RequestRemoveProposal extends CommonRequestParams {
  type: KeychainRequestTypes.removeProposal;
  username: string;
  proposal_ids: string | number[];
  extensions?: string | unknown[];
}

/**
 * Vote/unvote SPS proposal request
 */
export interface RequestUpdateProposalVote extends CommonRequestParams {
  type: KeychainRequestTypes.updateProposalVote;
  username: string;
  proposal_ids: string | number[];
  approve: boolean;
  extensions?: string | unknown[];
}

/**
 * Swap tokens request
 */
export interface RequestSwap extends CommonRequestParams {
  type: KeychainRequestTypes.swap;
  username: string;
  startToken: string;
  endToken: string;
  amount: number | string;
  slippage: number | string;
  steps: unknown;
  partnerUsername?: string;
  partnerFee?: number;
}

/**
 * Union type of all request data types
 */
export type KeychainRequestData =
  | RequestDecode
  | RequestEncode
  | RequestEncodeWithKeys
  | RequestSignBuffer
  | RequestBroadcast
  | RequestAddAccountAuthority
  | RequestRemoveAccountAuthority
  | RequestAddKeyAuthority
  | RequestRemoveKeyAuthority
  | RequestSignTx
  | RequestPost
  | RequestVote
  | RequestCustomJSON
  | RequestTransfer
  | RequestDelegation
  | RequestWitnessVote
  | RequestProxy
  | RequestPowerUp
  | RequestPowerDown
  | RequestCreateClaimedAccount
  | RequestAddAccount
  | RequestConvert
  | RequestCreateProposal
  | RequestRemoveProposal
  | RequestUpdateProposalVote
  | RequestSwap;

/**
 * Request ID wrapper
 */
export interface RequestId {
  request_id?: number;
}

/**
 * Full keychain request type
 */
export type KeychainRequest = KeychainRequestData & RequestId;

/**
 * Error message structure
 */
export interface SteemErrorMessage {
  message: string;
  code: number;
  data?: unknown;
}

/**
 * Successful request response
 */
export interface RequestSuccess<T extends KeychainRequestData = KeychainRequestData> {
  data: T;
  request_id: number;
  result: unknown;
  message: string;
}

/**
 * Failed request response
 */
export interface RequestError<T extends KeychainRequestData = KeychainRequestData> {
  data: T;
  request_id: number;
  error: unknown;
  message: string;
}

/**
 * Full response type
 */
export interface RequestResponse {
  success: boolean;
  error: unknown;
  result: unknown;
  data?: KeychainRequestData;
  request_id?: number;
  message?: string;
  publicKey?: string;
}

/**
 * Account keys structure
 */
export interface AccountKeys {
  posting?: string;
  active?: string;
  memo?: string;
  owner?: string;
  postingPubkey?: string;
  activePubkey?: string;
  memoPubkey?: string;
  ownerPubkey?: string;
}

/**
 * Account stored in keychain
 */
export interface Account {
  name: string;
  keys: AccountKeys;
}

/**
 * Keychain account with encrypted keys
 */
export interface KeychainAccount {
  name: string;
  keys: Record<string, string>;
}

// Legacy types for backwards compatibility
export type TransferRequest = RequestTransfer;
export type DelegationRequest = RequestDelegation;
export type VoteRequest = RequestVote;
export type CustomJsonRequest = RequestCustomJSON;
export type WitnessVoteRequest = RequestWitnessVote;
export type ProxyRequest = RequestProxy;
export type PowerUpRequest = RequestPowerUp;
export type PowerDownRequest = RequestPowerDown;
export type SignBufferRequest = RequestSignBuffer;
export type BroadcastRequest = RequestBroadcast;

export type KeychainResponse = RequestResponse;
