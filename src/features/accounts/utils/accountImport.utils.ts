/**
 * Shared Account Import Utilities
 *
 * Validates, verifies against the Steem blockchain, and imports account payloads
 * received from QR codes or `steem-keychain://add_account=` deep links.
 */

import {addAccount} from '@/features/accounts/store/accounts.actions';
import {setActiveAccount} from '@/features/accounts/store/activeAccount.actions';
import {setAuth} from '@/features/auth/store/auth.actions';
import {getMasterKey, updateDecryptedKey} from '@/services/crypto/mk.utils';
import {Logger} from '@/services/logging';
import {SteemClient} from '@/services/steem/SteemClient';
import {ConfirmDialogOptions} from '@/shared/context/dialog.context';
import {AppDispatch} from '@/store/types';
import {getMatchingKeyRoles, validateWIF, KeyType} from '@/utils/keyValidation.utils';

const PRIVATE_KEY_TYPES = ['posting', 'active', 'memo', 'owner'] as const;
type PrivateKeyType = (typeof PRIVATE_KEY_TYPES)[number];

export interface ParsedAccountImportPayload {
  name: string;
  keys: Record<string, string>;
}

export type AccountImportParseResult =
  | {ok: true; payload: ParsedAccountImportPayload}
  | {ok: false; reason: 'invalid_format' | 'no_private_keys'};

/**
 * Parse and sanitize an account import payload from either a raw URI/JSON string
 * or a pre-parsed object. Extracts only known private key fields (ignoring public keys).
 */
export const parseAccountImportPayload = (rawOrObject: unknown): AccountImportParseResult => {
  let obj: unknown = rawOrObject;

  if (typeof rawOrObject === 'string') {
    const stripped = rawOrObject
      .trim()
      .replace(/^(?:steem-?keychain|keychain):\/\/add_account=/i, '');
    const candidates = [stripped];
    try {
      const decoded = decodeURIComponent(stripped);
      if (decoded !== stripped) {
        candidates.push(decoded);
      }
    } catch {
      // Malformed percent-encoding; leave raw candidate only
    }

    let parsedOk = false;
    for (const candidate of candidates) {
      try {
        obj = JSON.parse(candidate);
        parsedOk = true;
        break;
      } catch {
        // Try next candidate
      }
    }
    if (!parsedOk) {
      return {ok: false, reason: 'invalid_format'};
    }
  }

  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return {ok: false, reason: 'invalid_format'};
  }

  const {name: rawName, keys: rawKeys} = obj as {name?: unknown; keys?: unknown};

  if (
    typeof rawName !== 'string' ||
    rawName.trim().length === 0 ||
    !rawKeys ||
    typeof rawKeys !== 'object' ||
    Array.isArray(rawKeys)
  ) {
    return {ok: false, reason: 'invalid_format'};
  }

  const allowedKeyTypes = new Set<string>(PRIVATE_KEY_TYPES);
  const privateKeysOnly: Record<string, string> = {};
  for (const [keyType, keyVal] of Object.entries(rawKeys as Record<string, unknown>)) {
    if (allowedKeyTypes.has(keyType) && typeof keyVal === 'string' && keyVal.trim().length > 0) {
      Reflect.set(privateKeysOnly, keyType, keyVal.trim());
    }
  }

  if (Object.keys(privateKeysOnly).length === 0) {
    return {ok: false, reason: 'no_private_keys'};
  }

  return {
    ok: true,
    payload: {
      name: rawName.trim().toLowerCase(),
      keys: privateKeysOnly,
    },
  };
};

export interface AccountImportNavigation {
  navigate: (route: string) => void;
  getState?: () => {routeNames?: readonly string[]};
}

export interface ImportAccountFromPayloadOptions {
  rawPayload: unknown;
  isConnected: boolean;
  showConfirm: (options: ConfirmDialogOptions) => Promise<boolean>;
  dispatch: AppDispatch;
  navigation?: AccountImportNavigation;
  sourceLabel?: string;
  invalidFormatTitle?: string;
  invalidFormatMessage?: string;
}

/**
 * Verify keys on the Steem blockchain and import a parsed QR/deep-link account payload.
 * Returns `true` if the account was imported and confirmed, `false` otherwise.
 */
export const importAccountFromPayload = async ({
  rawPayload,
  isConnected,
  showConfirm,
  dispatch,
  navigation,
  sourceLabel = 'QR code',
  invalidFormatTitle = 'Invalid QR Code',
  invalidFormatMessage = 'This QR code is not a valid Steem Keychain export.',
}: ImportAccountFromPayloadOptions): Promise<boolean> => {
  const parsed = parseAccountImportPayload(rawPayload);
  if (!parsed.ok) {
    await showConfirm({
      title: invalidFormatTitle,
      message:
        parsed.reason === 'no_private_keys'
          ? `No valid private keys found in ${sourceLabel}.`
          : invalidFormatMessage,
      variant: 'danger',
      confirmLabel: 'OK',
      showCancel: false,
    });
    return false;
  }

  if (!isConnected) {
    await showConfirm({
      title: 'No Connection',
      message: 'An active internet connection is required to verify the account.',
      variant: 'danger',
      confirmLabel: 'OK',
      showCancel: false,
    });
    return false;
  }

  const mk = getMasterKey();
  if (!mk) {
    await showConfirm({
      title: 'Wallet Locked',
      message: 'Please unlock your wallet first.',
      variant: 'warning',
      confirmLabel: 'OK',
      showCancel: false,
    });
    return false;
  }

  const hasActiveSession = (): string | null => {
    const currentMk = getMasterKey();
    if (!currentMk || currentMk !== mk) {
      return null;
    }
    return currentMk;
  };

  try {
    const {name, keys} = parsed.payload;
    const account = await SteemClient.getInstance().getAccount(name);

    if (!hasActiveSession()) {
      await showConfirm({
        title: 'Wallet Locked',
        message:
          'Your session locked before import completed. Please unlock your wallet and try again.',
        variant: 'warning',
        confirmLabel: 'OK',
        showCancel: false,
      });
      return false;
    }

    if (!account) {
      await showConfirm({
        title: 'Account Not Found',
        message: `Account @${name} was not found on Steem. Please verify the ${sourceLabel}.`,
        variant: 'danger',
        confirmLabel: 'Try Again',
        showCancel: false,
      });
      return false;
    }

    const validatedKeys: Record<string, string> = {};
    const invalidKeys: string[] = [];

    for (const [keyType, keyValue] of Object.entries(keys)) {
      if (!validateWIF(keyValue)) {
        invalidKeys.push(keyType);
        continue;
      }
      const matchingRoles = getMatchingKeyRoles(keyValue, account);
      if (matchingRoles.length > 0) {
        if (matchingRoles.includes(keyType as KeyType)) {
          Reflect.set(validatedKeys, keyType, keyValue);
        } else {
          Reflect.set(validatedKeys, matchingRoles[0], keyValue);
        }
      } else {
        invalidKeys.push(keyType);
      }
    }

    if (Object.keys(validatedKeys).length === 0) {
      await showConfirm({
        title: 'Invalid Keys',
        message: `None of the keys in the ${sourceLabel} match @${name} on the blockchain.`,
        variant: 'danger',
        confirmLabel: 'Try Again',
        showCancel: false,
      });
      return false;
    }

    if (validatedKeys.owner) {
      const shouldContinue = await showConfirm({
        title: 'Owner Key Detected',
        message: `The ${sourceLabel} contains an Owner key. For security, owner keys should be kept offline and only used for account recovery. Are you sure you want to import it?`,
        variant: 'warning',
        confirmLabel: 'Import Anyway',
        cancelLabel: 'Skip Owner Key',
      });
      if (!shouldContinue) {
        delete validatedKeys.owner;
        if (Object.keys(validatedKeys).length === 0) {
          return false;
        }
      }
    }

    const activeMk = hasActiveSession();
    if (!activeMk) {
      await showConfirm({
        title: 'Wallet Locked',
        message:
          'Your session locked before import completed. Please unlock your wallet and try again.',
        variant: 'warning',
        confirmLabel: 'OK',
        showCancel: false,
      });
      return false;
    }

    const accountData = {name: account.name, keys: validatedKeys};
    dispatch(addAccount(accountData, activeMk));

    for (const [keyType, keyValue] of Object.entries(validatedKeys)) {
      updateDecryptedKey(account.name, keyType as PrivateKeyType, keyValue);
    }

    void dispatch(setActiveAccount(account.name));
    void dispatch(setAuth({isUnlocked: true, hasAccounts: true}));

    const keyCount = Object.keys(validatedKeys).length;
    const warningNote =
      invalidKeys.length > 0
        ? `\n${String(invalidKeys.length)} key(s) could not be verified and were skipped.`
        : '';

    const confirmed = await showConfirm({
      title: 'Success!',
      message: `Account @${account.name} imported with ${String(keyCount)} verified key(s).${warningNote}`,
      variant: 'success',
      confirmLabel: 'Continue',
      showCancel: false,
    });

    if (confirmed && navigation) {
      const routeNames = navigation.getState?.()?.routeNames;
      if (routeNames?.includes('Wallet')) {
        navigation.navigate('Wallet');
      }
    }

    return true;
  } catch (error) {
    Logger.warn('[AccountImport] Failed to verify and import account', {
      error: error instanceof Error ? error.message : String(error),
    });
    await showConfirm({
      title: 'Import Failed',
      message:
        'Unable to verify this account with the Steem blockchain right now. Please try again.',
      variant: 'danger',
      confirmLabel: 'OK',
      showCancel: false,
    });
    return false;
  }
};
