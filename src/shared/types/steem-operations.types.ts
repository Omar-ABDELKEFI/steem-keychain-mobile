/**
 * Typed interfaces for ALL Steem blockchain operations.
 * These replace `any` types in operation arrays and ensure compile-time correctness.
 */

// ==================== Base Types ====================

export type Asset = `${string} STEEM` | `${string} SBD` | `${string} VESTS`;

export interface SteemUsername {
  readonly value: string; // 3-16 chars, lowercase, alphanumeric + dots + hyphens
}

// ==================== Posting Operations ====================

export interface VoteOperation {
  readonly type: 'vote';
  readonly voter: string;
  readonly author: string;
  readonly permlink: string;
  readonly weight: number; // -10000 to 10000 (basis points)
}

export interface CommentOperation {
  readonly type: 'comment';
  readonly parent_author: string; // '' for root posts
  readonly parent_permlink: string;
  readonly author: string;
  readonly permlink: string;
  readonly title: string;
  readonly body: string;
  readonly json_metadata: string;
}

export interface CommentOptionsOperation {
  readonly type: 'comment_options';
  readonly author: string;
  readonly permlink: string;
  readonly max_accepted_payout: Asset;
  readonly percent_steem_dollars: number;
  readonly allow_votes: boolean;
  readonly allow_curation_rewards: boolean;
  readonly extensions: readonly unknown[];
}

export interface DeleteCommentOperation {
  readonly type: 'delete_comment';
  readonly author: string;
  readonly permlink: string;
}

export interface ClaimRewardBalanceOperation {
  readonly type: 'claim_reward_balance';
  readonly account: string;
  readonly reward_steem: Asset;
  readonly reward_sbd: Asset;
  readonly reward_vests: Asset;
}

// ==================== Active Operations ====================

export interface TransferOperation {
  readonly type: 'transfer';
  readonly from: string;
  readonly to: string;
  readonly amount: Asset;
  readonly memo: string;
}

export interface TransferToVestingOperation {
  readonly type: 'transfer_to_vesting';
  readonly from: string;
  readonly to: string;
  readonly amount: Asset; // Must be STEEM
}

export interface WithdrawVestingOperation {
  readonly type: 'withdraw_vesting';
  readonly account: string;
  readonly vesting_shares: Asset; // Must be VESTS
}

export interface DelegateVestingSharesOperation {
  readonly type: 'delegate_vesting_shares';
  readonly delegator: string;
  readonly delegatee: string;
  readonly vesting_shares: Asset; // Must be VESTS
}

export interface TransferToSavingsOperation {
  readonly type: 'transfer_to_savings';
  readonly from: string;
  readonly to: string;
  readonly amount: Asset;
  readonly memo: string;
}

export interface TransferFromSavingsOperation {
  readonly type: 'transfer_from_savings';
  readonly from: string;
  readonly to: string;
  readonly amount: Asset;
  readonly memo: string;
  readonly request_id: number;
}

export interface CancelTransferFromSavingsOperation {
  readonly type: 'cancel_transfer_from_savings';
  readonly from: string;
  readonly request_id: number;
}

export interface AccountWitnessVoteOperation {
  readonly type: 'account_witness_vote';
  readonly account: string;
  readonly witness: string;
  readonly approve: boolean;
}

export interface AccountWitnessProxyOperation {
  readonly type: 'account_witness_proxy';
  readonly account: string;
  readonly proxy: string; // '' to clear proxy
}

export interface CustomJsonOperation {
  readonly type: 'custom_json';
  readonly id: string;
  readonly required_auths: readonly string[];
  readonly required_posting_auths: readonly string[];
  readonly json: string;
}

export interface RecurrentTransferOperation {
  readonly type: 'recurrent_transfer';
  readonly from: string;
  readonly to: string;
  readonly amount: Asset;
  readonly memo: string;
  readonly recurrence: number; // hours between transfers
  readonly executions: number; // number of times to execute
}

export interface ConvertOperation {
  readonly type: 'convert';
  readonly owner: string;
  readonly requestid: number;
  readonly amount: Asset; // Must be SBD
}

export interface CollateralizedConvertOperation {
  readonly type: 'collateralized_convert';
  readonly owner: string;
  readonly requestid: number;
  readonly amount: Asset; // Must be STEEM
}

export interface CreateClaimedAccountOperation {
  readonly type: 'create_claimed_account';
  readonly creator: string;
  readonly new_account_name: string;
  readonly owner: Authority;
  readonly active: Authority;
  readonly posting: Authority;
  readonly memo_key: string;
  readonly json_metadata: string;
  readonly extensions: readonly unknown[];
}

export interface CreateProposalOperation {
  readonly type: 'create_proposal';
  readonly creator: string;
  readonly receiver: string;
  readonly start_date: string;
  readonly end_date: string;
  readonly daily_pay: Asset;
  readonly subject: string;
  readonly permlink: string;
  readonly extensions: readonly unknown[];
}

export interface UpdateProposalVotesOperation {
  readonly type: 'update_proposal_votes';
  readonly voter: string;
  readonly proposal_ids: readonly number[];
  readonly approve: boolean;
  readonly extensions: readonly unknown[];
}

export interface RemoveProposalOperation {
  readonly type: 'remove_proposal';
  readonly proposal_owner: string;
  readonly proposal_ids: readonly number[];
  readonly extensions: readonly unknown[];
}

// ==================== Owner / Account Update Operations ====================

export interface AccountUpdateOperation {
  readonly type: 'account_update';
  readonly account: string;
  readonly owner?: Authority;
  readonly active?: Authority;
  readonly posting?: Authority;
  readonly memo_key?: string;
  readonly json_metadata?: string;
}

export interface AccountUpdate2Operation {
  readonly type: 'account_update2';
  readonly account: string;
  readonly owner?: Authority;
  readonly active?: Authority;
  readonly posting?: Authority;
  readonly memo_key?: string;
  readonly json_metadata: string;
  readonly posting_json_metadata: string;
  readonly extensions: readonly unknown[];
}

export interface Authority {
  readonly weight_threshold: number;
  readonly account_auths: readonly [string, number][];
  readonly key_auths: readonly [string, number][];
}

// ==================== Union Type ====================

export type SteemOperation =
  | VoteOperation
  | CommentOperation
  | CommentOptionsOperation
  | DeleteCommentOperation
  | ClaimRewardBalanceOperation
  | TransferOperation
  | TransferToVestingOperation
  | WithdrawVestingOperation
  | DelegateVestingSharesOperation
  | TransferToSavingsOperation
  | TransferFromSavingsOperation
  | CancelTransferFromSavingsOperation
  | AccountWitnessVoteOperation
  | AccountWitnessProxyOperation
  | CustomJsonOperation
  | RecurrentTransferOperation
  | ConvertOperation
  | CollateralizedConvertOperation
  | CreateClaimedAccountOperation
  | CreateProposalOperation
  | UpdateProposalVotesOperation
  | RemoveProposalOperation
  | AccountUpdateOperation
  | AccountUpdate2Operation;
