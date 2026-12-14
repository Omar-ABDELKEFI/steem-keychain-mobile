/**
 * SDS (Steem Data Services) API Interfaces
 *
 * Type definitions for data fetched from SDS API.
 * @see https://sds.steemworld.org
 *
 * Architecture:
 * - Activity notifications (social): votes, replies, mentions, follows, resteems
 *   → Has read/unread status, supports "mark all as read"
 *
 * - Wallet transactions (financial): transfers, power ups/downs, delegations, savings
 *   → Permanent ledger, NO read/unread concept, never dismissed
 */

// ============================================================================
// NOTIFICATION TYPES (Social Activity)
// ============================================================================

/**
 * Social notification types from SDS notifications_api
 */
export type NotificationType = 'vote' | 'reply' | 'mention' | 'follow' | 'resteem';

/**
 * Social notification from SDS
 * These support read/unread status and can be marked as read via blockchain
 */
export interface SdsNotification {
  id: number;
  time: number; // Unix timestamp
  type: NotificationType;
  isRead: boolean;
  isUpdate: boolean;
  account: string; // Account that triggered the notification
  author: string; // Post author (for vote/reply/resteem)
  permlink: string; // Post permlink
  linkDepth: number; // 0 = post, 1+ = comment depth
  votedRshares: number; // Vote weight in rshares
}

/**
 * Unread notification summary by type
 */
export interface SdsUnreadSummary {
  total: number;
  follow: number;
  mention: number;
  reply: number;
  resteem: number;
  vote: number;
}

// ============================================================================
// WALLET TRANSACTION TYPES (Financial Ledger)
// ============================================================================

/**
 * Transfer types from SDS transfers_api
 */
export type TransferType =
  | 'transfer' // Regular STEEM/SBD transfer
  | 'transfer_to_vesting' // Power up
  | 'withdraw_vesting' // Power down
  | 'transfer_to_savings' // Savings deposit
  | 'transfer_from_savings' // Savings withdrawal
  | 'cancel_transfer_from_savings'; // Cancel savings withdrawal

/**
 * Wallet transaction types (unified for display)
 */
export type WalletTransactionType =
  | 'transfer_in'
  | 'transfer_out'
  | 'power_up'
  | 'power_down'
  | 'delegation_in'
  | 'delegation_out'
  | 'savings_deposit'
  | 'savings_withdraw'
  | 'author_reward'
  | 'curation_reward';

/**
 * Transfer from SDS transfers_api
 */
export interface SdsTransfer {
  time: number; // Unix timestamp
  from: string;
  to: string;
  amount: number;
  unit: string; // 'STEEM' | 'SBD' | 'VESTS'
  memo: string;
}

/**
 * Unified wallet transaction for display
 * This is a FINANCIAL RECORD - never has read/unread status
 */
export interface WalletTransaction {
  id: string;
  type: WalletTransactionType;
  time: number;
  from: string;
  to: string;
  amount: number;
  unit: 'STEEM' | 'SBD' | 'VESTS';
  memo?: string;
}

// ============================================================================
// ACCOUNT HISTORY TYPES
// ============================================================================

/**
 * Account operation from SDS account_history_api
 */
export interface SdsAccountOperation {
  id: number;
  time: number; // Unix timestamp
  blockNum: number;
  transIndex: number;
  opIndex: number;
  virtual: boolean;
  op: [string, Record<string, unknown>]; // [opType, opData]
}

// ============================================================================
// DELEGATION TYPES
// ============================================================================

/**
 * Delegation from SDS delegations_api
 *
 * SDS returns columns: time, from, to, vests
 * parseRows preserves these names (no underscore conversion needed).
 */
export interface SdsDelegation {
  time: number;
  from: string;
  to: string;
  vests: number; // In VESTS
}

// ============================================================================
// REWARD TYPES
// ============================================================================

/**
 * Author reward from SDS rewards_api
 */
export interface SdsAuthorReward {
  time: number;
  author: string;
  permlink: string;
  sbdPayout: number;
  steemPayout: number;
  vestingPayout: number;
}

/**
 * Curation reward from SDS rewards_api
 */
export interface SdsCurationReward {
  time: number;
  curator: string;
  author: string;
  permlink: string;
  reward: number; // In VESTS
}

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

/**
 * Generic SDS API response wrapper
 */
export interface SdsApiResponse<T = unknown> {
  code: number; // 0 = success
  result?: T;
  error?: string;
}

/**
 * SDS column-based result format
 */
export interface SdsColumnResult {
  cols: Record<string, number>;
  rows: unknown[][];
}

// ============================================================================
// DISPLAY CONFIG
// ============================================================================

/**
 * Icon configuration for notification types
 */
export interface NotificationDisplayConfig {
  icon: string;
  color: string;
  label: string;
}

/**
 * Activity notification config
 */
export const ACTIVITY_CONFIG: Record<NotificationType, NotificationDisplayConfig> = {
  vote: {icon: 'heart', color: '#EF4444', label: 'Upvote'},
  reply: {icon: 'chatbubble', color: '#8B5CF6', label: 'Reply'},
  mention: {icon: 'at', color: '#06B6D4', label: 'Mention'},
  follow: {icon: 'person-add', color: '#F59E0B', label: 'New Follower'},
  resteem: {icon: 'repeat', color: '#3B82F6', label: 'Resteem'},
};

/**
 * Wallet transaction config
 */
export const WALLET_TX_CONFIG: Record<WalletTransactionType, NotificationDisplayConfig> = {
  transfer_in: {icon: 'arrow-down-circle', color: '#00D4AA', label: 'Received'},
  transfer_out: {icon: 'arrow-up-circle', color: '#F97316', label: 'Sent'},
  power_up: {icon: 'trending-up', color: '#8B5CF6', label: 'Power Up'},
  power_down: {icon: 'trending-down', color: '#F59E0B', label: 'Power Down'},
  delegation_in: {icon: 'git-branch', color: '#00D4AA', label: 'Delegation Received'},
  delegation_out: {icon: 'git-branch-outline', color: '#F97316', label: 'Delegated'},
  savings_deposit: {icon: 'wallet', color: '#06B6D4', label: 'Savings Deposit'},
  savings_withdraw: {icon: 'wallet-outline', color: '#3B82F6', label: 'Savings Withdrawal'},
  author_reward: {icon: 'ribbon', color: '#00D4AA', label: 'Author Reward'},
  curation_reward: {icon: 'star', color: '#F59E0B', label: 'Curation Reward'},
};
