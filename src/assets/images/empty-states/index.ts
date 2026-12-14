/**
 * Empty State Illustrations Index
 *
 * Illustrations displayed when content is empty or unavailable.
 */

import EmptyWallet from './empty-wallet.png';
export {EmptyWallet};
import EmptyOffline from './empty-offline.png';
export {EmptyOffline};

/**
 * Empty State Map
 * Use this for dynamic empty state rendering by type
 */
export const EmptyStateMap = {
  wallet: EmptyWallet,
  offline: EmptyOffline,
} as const;

export type EmptyStateType = keyof typeof EmptyStateMap;
