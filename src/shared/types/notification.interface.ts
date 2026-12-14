/**
 * Notification Interfaces
 *
 * Unified notification types for Steem Keychain Mobile
 */

export type NotificationType =
  | 'vote'
  | 'reply'
  | 'mention'
  | 'follow'
  | 'resteem'
  | 'transfer_in'
  | 'transfer_out'
  | 'power_up'
  | 'power_down'
  | 'delegation_in'
  | 'delegation_out';

/**
 * Unified notification object
 */
export interface UnifiedNotification {
  id: string;
  type: NotificationType;
  timestamp: number;
  isRead: boolean;
  account: string; // Account that triggered the notification

  // Social notification fields
  author?: string;
  permlink?: string;
  linkDepth?: number; // 0 = post, 1+ = comment
  votedRshares?: number;

  // Transfer notification fields
  amount?: string; // "10.000 STEEM"
  unit?: 'STEEM' | 'SBD';
  memo?: string;

  // Delegation fields
  vestingShares?: string; // "1000.000000 VESTS"
}

/**
 * Notification preferences
 */
export interface NotificationPreferences {
  enabled: boolean;
  transfers: boolean;
  votes: boolean;
  replies: boolean;
  mentions: boolean;
  follows: boolean;
  resteems: boolean;
  minTransferAmount: number;
}

/**
 * Default notification preferences
 */
export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enabled: true,
  transfers: true,
  votes: true,
  replies: true,
  mentions: true,
  follows: true,
  resteems: true,
  minTransferAmount: 0,
};

/**
 * Notification group for display
 */
export interface NotificationGroup {
  date: string; // "Today", "Yesterday", "Jan 5, 2026"
  notifications: UnifiedNotification[];
}

/**
 * Push notification registration response
 */
export interface RegistrationResponse {
  success: boolean;
  data?: {
    accountName: string;
    registeredAt: number;
    preferences: NotificationPreferences;
  };
  error?: string;
}
