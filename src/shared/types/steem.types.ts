/**
 * Steem Keychain Mobile - Steem Blockchain Type Definitions
 *
 * Core types for Steem blockchain data structures returned by the RPC API
 * and submitted as operations. Used across the codebase to replace `any` types.
 *
 * @module interfaces/steem.types
 */

// ═══════════════════════════════════════════════════
// Authority Types
// ═══════════════════════════════════════════════════

/**
 * Authority structure used for posting, active, and owner permissions.
 * A transaction is valid when the sum of weights of signing keys/accounts
 * meets or exceeds the weight_threshold.
 *
 * Note: The blockchain returns `account_auths` and `key_auths` as tuples
 * `[string, number][]`, not as objects with named fields.
 */
export interface Authority {
  /** Minimum total weight required to authorize a transaction */
  weight_threshold: number;
  /** Account-based authorities as [accountName, weight] tuples */
  account_auths: [string, number][];
  /** Key-based authorities as [publicKey, weight] tuples */
  key_auths: [string, number][];
}

// ═══════════════════════════════════════════════════
// Account Types
// ═══════════════════════════════════════════════════

/**
 * Manabar structure for resource credits and voting power.
 */
export interface ManaBar {
  /** Current mana value */
  current_mana: string;
  /** Last update time in seconds since epoch */
  last_update_time: number;
}

/**
 * Core Steem account data as returned by the `get_accounts` API call.
 */
export interface SteemAccount {
  /** Unique account ID on the blockchain */
  id: number;
  /** Account username */
  name: string;
  /** Owner authority (highest privilege — can change all other keys) */
  owner: Authority;
  /** Active authority (financial operations — transfers, power up/down) */
  active: Authority;
  /** Posting authority (social operations — vote, comment, follow) */
  posting: Authority;
  /** Public memo key for encrypted messages */
  memo_key: string;
  /** JSON-encoded profile metadata */
  json_metadata: string;
  /** JSON-encoded posting-specific metadata */
  posting_json_metadata: string;
  /** Account creation timestamp */
  created: string;
  /** Liquid STEEM balance (e.g., "10.000 STEEM") */
  balance: string;
  /** Steem Backed Dollar balance (e.g., "5.000 SBD") */
  sbd_balance: string;
  /** Savings STEEM balance */
  savings_balance: string;
  /** Savings SBD balance */
  savings_sbd_balance: string;
  /** Vesting shares (Steem Power in VESTS, e.g., "123456.789000 VESTS") */
  vesting_shares: string;
  /** Delegated vesting shares */
  delegated_vesting_shares: string;
  /** Received vesting shares */
  received_vesting_shares: string;
  /** Voting power (0-10000, representing 0%-100%) */
  voting_power: number;
  /** Reputation score (raw bigint string) */
  reputation: string;
  /** Witness vote list */
  witness_votes: string[];
  /** Number of posts */
  post_count: number;
  /** Proxy account for governance votes (empty string if none) */
  proxy: string;
  /** Resource credits manabar */
  rc_manabar?: ManaBar;
  /** Voting manabar */
  voting_manabar?: ManaBar;
  /** Reward STEEM balance pending claim */
  reward_steem_balance?: string;
  /** Reward SBD balance pending claim */
  reward_sbd_balance?: string;
  /** Reward VESTS balance pending claim */
  reward_vesting_balance?: string;
  /** Reward vesting STEEM pending claim */
  reward_vesting_steem?: string;
  /** Number of vesting withdrawal routes */
  withdraw_routes?: number;
  /** Vesting withdraw rate per interval */
  vesting_withdraw_rate?: string;
  /** Next vesting withdrawal timestamp */
  next_vesting_withdrawal?: string;
  /** To-withdraw total */
  to_withdraw?: number;
  /** Already withdrawn */
  withdrawn?: number;
  /** Last post timestamp */
  last_post?: string;
  /** Last root post timestamp */
  last_root_post?: string;
  /** Last vote time */
  last_vote_time?: string;
  /** Pending claimed accounts */
  pending_claimed_accounts?: number;
  /** Allow-index access for optional chain config fields */
  [key: string]: unknown;
}

/**
 * Extended account data with additional computed fields
 * used in the wallet and display components.
 */
export interface ExtendedAccount extends SteemAccount {
  /** Vesting shares as a computed STEEM value */
  vesting_steem?: string;
  /** Account's estimated value in USD */
  estimated_value?: string;
}

// ═══════════════════════════════════════════════════
// Dynamic Global Properties
// ═══════════════════════════════════════════════════

/**
 * Blockchain-wide dynamic properties.
 * Retrieved via `get_dynamic_global_properties` API call.
 */
export interface DynamicGlobalProperties {
  /** Current block height */
  head_block_number: number;
  /** Head block ID */
  head_block_id: string;
  /** Current blockchain time */
  time: string;
  /** Current witness */
  current_witness: string;
  /** Total vesting fund in STEEM */
  total_vesting_fund_steem: string;
  /** Total vesting shares */
  total_vesting_shares: string;
  /** Total reward fund in STEEM */
  total_reward_fund_steem: string;
  /** Current SBD supply */
  current_sbd_supply: string;
  /** Current STEEM supply */
  current_supply: string;
  /** Maximum block size */
  maximum_block_size: number;
  /** Current aslot */
  current_aslot: number;
  /** Recent slots filled (bitmap) */
  recent_slots_filled: string;
  /** Participation count */
  participation_count: number;
  /** Last irreversible block number */
  last_irreversible_block_num: number;
  /** Allow-index access for hardfork-specific fields */
  [key: string]: unknown;
}

// ═══════════════════════════════════════════════════
// Transaction Types
// ═══════════════════════════════════════════════════

/**
 * Result of a successfully broadcast transaction.
 */
export interface TransactionResult {
  /** Transaction ID (hex string) */
  id: string;
  /** Block number where the transaction was included */
  block_num: number;
  /** Transaction number within the block */
  trx_num: number;
  /** Whether the transaction has expired */
  expired: boolean;
}

/**
 * A blockchain operation represented as a tuple of [type, data].
 */
export type Operation = [string, Record<string, unknown>];

// ═══════════════════════════════════════════════════
// Reward Fund
// ═══════════════════════════════════════════════════

/**
 * Reward fund data from `get_reward_fund`.
 */
export interface RewardFund {
  /** Reward fund ID */
  id: number;
  /** Fund name (e.g., "post") */
  name: string;
  /** Current reward balance */
  reward_balance: string;
  /** Recent claims */
  recent_claims: string;
  /** Last update timestamp */
  last_update: string;
  /** Content constant */
  content_constant: string;
  /** Percent curation rewards (basis points) */
  percent_curation_rewards: number;
  /** Percent content rewards (basis points) */
  percent_content_rewards: number;
  /** Author reward curve */
  author_reward_curve: string;
  /** Curation reward curve */
  curation_reward_curve: string;
  /** Allow index access for extended fields */
  [key: string]: unknown;
}

// ═══════════════════════════════════════════════════
// Witness & Governance Types
// ═══════════════════════════════════════════════════

/**
 * Witness account data from `get_witnesses_by_vote`.
 */
export interface Witness {
  /** Witness account name */
  owner: string;
  /** Total votes received (in VESTS) */
  votes: string;
  /** Witness signing key */
  signing_key: string;
  /** Witness URL (usually a Steem post) */
  url: string;
  /** Number of blocks produced */
  total_produced: number;
  /** Number of blocks missed */
  total_missed: number;
  /** Whether this witness is currently disabled */
  is_disabled: boolean;
  /** Block size preference */
  props: WitnessProps;
  /** Allow index access for extended fields */
  [key: string]: unknown;
}

/**
 * Witness blockchain property preferences.
 */
export interface WitnessProps {
  /** SBD interest rate (basis points) */
  sbd_interest_rate: number;
  /** Account creation fee */
  account_creation_fee: string;
  /** Maximum block size */
  maximum_block_size: number;
}

// ═══════════════════════════════════════════════════
// Median Price
// ═══════════════════════════════════════════════════

/**
 * Current median history price from `get_current_median_history_price`.
 */
export interface MedianPrice {
  /** Base amount (e.g., "0.425 SBD") */
  base: string;
  /** Quote amount (e.g., "1.000 STEEM") */
  quote: string;
}

// ═══════════════════════════════════════════════════
// Chain Config
// ═══════════════════════════════════════════════════

/**
 * Partial chain configuration from `condenser_api.get_config`.
 * Contains hardfork-specific parameters that vary by chain version.
 */
export interface ChainConfig {
  /** Power-down intervals after HF23 (typically 4) */
  STEEM_VESTING_WITHDRAW_INTERVALS_HF_23?: number;
  /** Power-down intervals (fallback) */
  STEEM_VESTING_WITHDRAW_INTERVALS?: number;
  /** Seconds per power-down interval (typically 604800 = 1 week) */
  STEEM_VESTING_WITHDRAW_INTERVAL_SECONDS?: number;
  /** Delegation return period after HF20 (in seconds) */
  STEEM_DELEGATION_RETURN_PERIOD_HF20?: number;
  /** Delegation return period HF0 fallback (in seconds) */
  STEEM_DELEGATION_RETURN_PERIOD_HF0?: number;
  /** Allow index access for other config fields */
  [key: string]: unknown;
}

// ═══════════════════════════════════════════════════
// Savings Withdrawal
// ═══════════════════════════════════════════════════

/**
 * Pending savings withdrawal from `get_savings_withdraw_from`.
 */
export interface SavingsWithdrawal {
  /** Withdrawal ID */
  id: number;
  /** Account that initiated the withdrawal */
  from: string;
  /** Destination account */
  to: string;
  /** Memo */
  memo: string;
  /** Request ID */
  request_id: number;
  /** Amount being withdrawn */
  amount: string;
  /** Completion timestamp */
  complete: string;
}

// ═══════════════════════════════════════════════════
// Account History
// ═══════════════════════════════════════════════════

/**
 * A single entry in the account history.
 * Returned as a tuple [index, operationData] from the API.
 */
export type AccountHistoryEntry = [number, AccountHistoryOp];

/**
 * Operation data within an account history entry.
 */
export interface AccountHistoryOp {
  /** Block number containing the operation */
  block: number;
  /** Transaction ID */
  trx_id: string;
  /** Transaction number within the block */
  trx_in_block: number;
  /** Operation number within the transaction */
  op_in_trx: number;
  /** Virtual operation flag */
  virtual_op: number;
  /** Timestamp of the operation */
  timestamp: string;
  /** The operation as [type, data] tuple */
  op: [string, Record<string, unknown>];
}

// ═══════════════════════════════════════════════════
// Resource Credits
// ═══════════════════════════════════════════════════

/**
 * Resource credit data for an account.
 */
export interface ResourceCredits {
  /** Resource credit manabar */
  rc_manabar: ManaBar;
  /** Maximum RC value */
  max_rc: string;
  /** Maximum RC creation adjustment */
  max_rc_creation_adjustment?: {
    amount: string;
    precision: number;
    nai: string;
  };
}

// ═══════════════════════════════════════════════════
// Delegation Types
// ═══════════════════════════════════════════════════

/**
 * Vesting delegation from `getVestingDelegations`.
 */
export interface VestingDelegation {
  /** Delegation ID */
  id: number;
  /** Account delegating SP */
  delegator: string;
  /** Account receiving delegation */
  delegatee: string;
  /** Amount of VESTS delegated */
  vesting_shares: string;
  /** Minimum delegation time */
  min_delegation_time: string;
}
