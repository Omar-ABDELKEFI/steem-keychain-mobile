/**
 * Steem Keychain Mobile - Request Operations Types
 *
 * Common types for browser request operation components.
 */

import {Account} from '@/shared/types/actions.interfaces';
import {RequestError, RequestSuccess, KeychainRequestData} from '@/shared/types/keychain.interface';

/**
 * Common props shared by all request operation components
 */
export interface RequestComponentCommonProps<T extends KeychainRequestData = KeychainRequestData> {
  accounts: Account[];
  closeGracefully: () => void;
  sendResponse: (obj: RequestSuccess<T>) => void;
  sendError: (obj: RequestError<T>) => void;
}
