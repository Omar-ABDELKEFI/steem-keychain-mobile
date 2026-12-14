/**
 * Deep Linking Utilities for Steem Keychain Mobile
 *
 * Handles incoming deep links from:
 * - steem:// protocol (signing operations)
 * - steem-keychain:// protocol (app commands)
 * - https://steem-keychain.com (universal links)
 *
 * Based on Hive Keychain Mobile's linking implementation.
 */

import {Linking, EventSubscription} from 'react-native';
import {Logger} from '@/services/logging';
import {parseSteemUri, isSteemUri} from './steemUri.utils';
import {navigate, goBack} from './navigation.utils';
import Toast from 'react-native-root-toast';
import {z} from 'zod';

// Define strict schemas for deep link actions
const SteemUsernameSchema = z.string().regex(/^[a-z][a-z0-9\-.]{2,15}$/, 'Invalid Steem username');

const TransferLinkSchema = z.object({
  type: z.literal('transfer'),
  username: SteemUsernameSchema.optional(),
  to: SteemUsernameSchema,
  amount: z.string().regex(/^(\d+\.\d{3}|\d+)(\s(STEEM|SBD))?$/, 'Invalid amount format'),
  currency: z.enum(['STEEM', 'SBD', 'steem', 'sbd']).optional(),
  memo: z.string().max(2048).optional(),
  enforce: z.boolean().optional(),
});

const VoteLinkSchema = z.object({
  type: z.literal('vote'),
  username: SteemUsernameSchema.optional(),
  author: SteemUsernameSchema,
  permlink: z.string().regex(/^[a-z0-9-]+$/),
  weight: z.number().min(-10000).max(10000),
});

const SignBufferLinkSchema = z.object({
  type: z.literal('signBuffer'),
  username: SteemUsernameSchema.optional(),
  message: z.string().min(1).max(100000),
  method: z.enum(['Posting', 'Active', 'Memo', 'posting', 'active', 'memo']).optional(),
  title: z.string().max(100).optional(),
});

const DelegationLinkSchema = z.object({
  type: z.literal('delegation'),
  username: SteemUsernameSchema.optional(),
  delegatee: SteemUsernameSchema,
  amount: z.string().regex(/^\d+\.\d{3}$|^\d+$/, 'Invalid amount format'),
  unit: z.enum(['SP', 'VESTS', 'sp', 'vests']).optional(),
});

const PowerUpLinkSchema = z.object({
  type: z.literal('powerUp'),
  username: SteemUsernameSchema.optional(),
  recipient: SteemUsernameSchema.optional(),
  steem: z.string().regex(/^\d+\.\d{3}$|^\d+$/, 'Invalid amount format'),
});

const CustomJsonLinkSchema = z.object({
  type: z.literal('custom'),
  username: SteemUsernameSchema.optional(),
  method: z.enum(['Posting', 'Active', 'posting', 'active']).optional(),
  id: z.string().min(1).max(100),
  json: z.string().max(100000),
  display_msg: z.string().max(200).optional(),
});

const PostLinkSchema = z.object({
  type: z.literal('post'),
  username: SteemUsernameSchema.optional(),
  title: z.string().max(500),
  body: z.string().max(200000),
  parent_perm: z.string().max(255),
  parent_username: SteemUsernameSchema.optional().nullable(),
  json_metadata: z.string().max(100000),
  permlink: z.string().regex(/^[a-z0-9-]+$/),
});

const DeepLinkSchema = z.discriminatedUnion('type', [
  TransferLinkSchema,
  VoteLinkSchema,
  SignBufferLinkSchema,
  DelegationLinkSchema,
  PowerUpLinkSchema,
  CustomJsonLinkSchema,
  PostLinkSchema,
]);

export function validateDeepLink(rawData: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(rawData) as Record<string, unknown>;
    const result = DeepLinkSchema.safeParse(parsed);

    if (!result.success) {
      Logger.warn('Invalid deep link rejected:', {issues: result.error.issues});
      return null;
    }

    return result.data;
  } catch {
    Logger.warn('Malformed deep link JSON rejected');
    return null;
  }
}

/**
 * URL schemes the app handles
 */
export const URL_SCHEMES = {
  steem: 'steem://',
  steemKeychain: 'steem-keychain://',
  steemkeychainNoHyphen: 'steemkeychain://',
  universal: 'https://steem-keychain.com',
  universalHttp: 'http://steem-keychain.com',
  universalWww: 'https://www.steem-keychain.com',
  universalWwwHttp: 'http://www.steem-keychain.com',
  universalSteemHubLink: 'https://keychain.steemhub.tech/link',
};

// Keep old export for compatibility
export const URL_PREFIXES = [
  URL_SCHEMES.steem,
  URL_SCHEMES.steemKeychain,
  URL_SCHEMES.steemkeychainNoHyphen,
  URL_SCHEMES.universal,
  URL_SCHEMES.universalHttp,
  URL_SCHEMES.universalWww,
  URL_SCHEMES.universalWwwHttp,
  URL_SCHEMES.universalSteemHubLink,
];

// App readiness gate & pending deep link queue
type AuthCheckFn = () => boolean;
let isAppReadyForDeepLinks: AuthCheckFn = () => true;
let pendingDeepLink: {url: string; fromQR: boolean} | null = null;

export const setAppReadyCheck = (fn: AuthCheckFn): void => {
  isAppReadyForDeepLinks = fn;
};

export const getPendingDeepLink = (): {url: string; fromQR: boolean} | null => pendingDeepLink;

export const clearPendingDeepLink = (): void => {
  pendingDeepLink = null;
};

export const processPendingDeepLink = async (): Promise<void> => {
  if (pendingDeepLink && isAppReadyForDeepLinks()) {
    const next = pendingDeepLink;
    pendingDeepLink = null;
    await handleDeepLink(next.url, next.fromQR);
  }
};

// Store the subscription for proper cleanup
let linkingSubscription: EventSubscription | null = null;

/**
 * Initialize deep link listeners
 * Call this in the main App component's useEffect
 */
export const setupLinking = async (): Promise<void> => {
  Logger.debug('[DeepLink] Setting up deep link listeners');

  // Clean up any existing subscription first
  linkingSubscription?.remove();

  // Listen for incoming deep links while app is running
  linkingSubscription = Linking.addEventListener('url', ({url}) => {
    if (url) {
      Logger.debug('[DeepLink] Received URL while running', {url});
      void handleDeepLink(url);
    }
  });

  // Check if app was opened via deep link
  const initialUrl = await Linking.getInitialURL();
  if (initialUrl) {
    Logger.debug('[DeepLink] App opened with URL', {url: initialUrl});
    // Small delay to ensure navigation is ready
    setTimeout(() => {
      void handleDeepLink(initialUrl);
    }, 500);
  }
};

/**
 * Clean up deep link listeners
 * Call this in the main App component's cleanup
 */
export const clearLinkingListeners = (): void => {
  Logger.debug('[DeepLink] Clearing deep link listeners');
  linkingSubscription?.remove();
  linkingSubscription = null;
};

const isUniversalLink = (url: string): boolean => {
  const lower = url.toLowerCase();
  return (
    lower.startsWith(URL_SCHEMES.universal) ||
    lower.startsWith(URL_SCHEMES.universalHttp) ||
    lower.startsWith(URL_SCHEMES.universalWww) ||
    lower.startsWith(URL_SCHEMES.universalWwwHttp) ||
    lower.startsWith(`${URL_SCHEMES.universalSteemHubLink}/`) ||
    lower === URL_SCHEMES.universalSteemHubLink
  );
};

/**
 * Handle incoming deep link URL
 */
export const handleDeepLink = (url: string, fromQR = false): Promise<void> => {
  Logger.debug('[DeepLink] Processing', {url});

  if (!url || typeof url !== 'string') {
    return Promise.resolve();
  }

  // If the app is locked or not ready, queue it for processing after unlock
  if (!isAppReadyForDeepLinks()) {
    Logger.debug('[DeepLink] App not ready or locked. Queueing deep link', {url});
    pendingDeepLink = {url, fromQR};
    return Promise.resolve();
  }

  try {
    const trimmed = url.trim();

    // Handle steem:// signing protocol
    if (trimmed.startsWith(URL_SCHEMES.steem)) {
      handleSteemProtocol(trimmed, fromQR);
      return Promise.resolve();
    }

    // Handle steem-keychain:// or steemkeychain:// app protocol
    if (
      trimmed.startsWith(URL_SCHEMES.steemKeychain) ||
      trimmed.startsWith(URL_SCHEMES.steemkeychainNoHyphen)
    ) {
      handleKeychainProtocol(trimmed, fromQR);
      return Promise.resolve();
    }

    // Handle https://steem-keychain.com universal links
    if (isUniversalLink(trimmed)) {
      handleUniversalLink(trimmed, fromQR);
      return Promise.resolve();
    }

    // Handle regular URLs - open in browser
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      handleWebUrl(trimmed, fromQR);
      return Promise.resolve();
    }

    Logger.debug('[DeepLink] Unrecognized URL scheme', {url: trimmed});
    return Promise.resolve();
  } catch (error) {
    if (__DEV__) {
      Logger.warn('[DeepLink] Error handling URL', {error: String(error), url});
    }
    Toast.show('Error processing link', {
      duration: Toast.durations.SHORT,
      position: Toast.positions.BOTTOM,
    });
    return Promise.resolve();
  }
};

/**
 * Handle steem:// protocol URLs
 * Examples:
 * - steem://transfer?to=user&amount=1.000&currency=STEEM
 * - steem://vote?author=user&permlink=post&weight=10000
 * - steem://sign?message=hello&keyType=Posting
 */
const handleSteemProtocol = (url: string, fromQR: boolean): void => {
  Logger.debug('[DeepLink] Handling steem:// protocol', {url});

  if (fromQR) {
    goBack(); // Close QR scanner
  }

  // Parse the steem:// URI
  const request = parseSteemUri(url);

  if (request) {
    Logger.debug('[DeepLink] Parsed request', {type: request.type});

    // Navigate to the operation confirmation screen
    navigate('ModalScreen', {
      name: 'RequestOperation',
      data: {
        request,
        origin: 'Deep Link',
        isFromDeepLink: true,
      },
    });
  } else {
    Logger.debug('[DeepLink] Failed to parse steem:// URL');
    Toast.show('Invalid Steem link', {
      duration: Toast.durations.SHORT,
      position: Toast.positions.BOTTOM,
    });
  }
};

/**
 * Handle steem-keychain:// protocol URLs
 * Examples:
 * - steem-keychain://browser/https%3A%2F%2Fsteempro.com
 * - steem-keychain://add_account={"name":"user","keys":{...}}
 * - steem-keychain://request?data={...}
 */
/**
 * Decode (at most once if needed) and validate a browser deep-link target URL,
 * allowing only http(s) destinations.
 */
const sanitizeBrowserUrl = (rawUrl: string): string | null => {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  const candidates = [trimmed];
  try {
    const decoded = decodeURIComponent(trimmed).trim();
    if (decoded && decoded !== trimmed) {
      candidates.push(decoded);
    }
  } catch {
    // Already decoded URLs with literal '%' characters will keep the raw trimmed candidate
  }

  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return candidate;
      }
    } catch {
      // Try next candidate
    }
  }

  Logger.warn('[DeepLink] Rejected unsafe or invalid browser URL');
  return null;
};

/**
 * Parse a JSON object payload from a deep link, handling either raw or percent-encoded JSON.
 */
const parseJsonDeepLinkPayload = (raw: string): Record<string, unknown> | null => {
  const candidates = [raw];
  try {
    const decoded = decodeURIComponent(raw);
    if (decoded !== raw) {
      candidates.push(decoded);
    }
  } catch {
    // Malformed percent-encoding; only raw JSON will be attempted
  }

  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try next candidate
    }
  }

  return null;
};

/**
 * Handle steem-keychain:// and steemkeychain:// protocols
 */
const handleKeychainProtocol = (url: string, fromQR: boolean): void => {
  Logger.debug('[DeepLink] Handling keychain protocol', {url});

  const prefix = url.startsWith(URL_SCHEMES.steemKeychain)
    ? URL_SCHEMES.steemKeychain
    : URL_SCHEMES.steemkeychainNoHyphen;
  const path = url.slice(prefix.length);

  // Ignore Expo dev client internal URLs
  if (path.startsWith('expo-development-client')) {
    Logger.debug('[DeepLink] Ignoring Expo dev client URL');
    return;
  }

  // Handle browser command: browser/https%3A%2F%2F... or browser?url=https...
  if (path.startsWith('browser/') || path.startsWith('browser?')) {
    let rawUrl = '';
    if (path.startsWith('browser/')) {
      rawUrl = path.replace('browser/', '');
    } else {
      const query = path.replace('browser?', '');
      const searchParams = new URLSearchParams(query);
      rawUrl = searchParams.get('url') || '';
    }
    const safeUrl = sanitizeBrowserUrl(rawUrl);
    if (!safeUrl) {
      return;
    }
    if (fromQR) {
      goBack();
    }
    navigate('Browser', {url: safeUrl});
    return;
  }

  // Handle add account command
  if (path.startsWith('add_account=')) {
    const jsonData = path.replace('add_account=', '');
    const parsed = parseJsonDeepLinkPayload(jsonData);
    if (parsed) {
      if (fromQR) {
        goBack();
      }
      // Navigate to add account screen with data
      navigate('AddAccount', {importData: parsed});
    } else {
      Logger.warn('[DeepLink] Invalid add_account JSON');
      Toast.show('Invalid account data', {
        duration: Toast.durations.SHORT,
        position: Toast.positions.BOTTOM,
      });
    }
    return;
  }

  // Handle request command (operation to sign)
  if (path.startsWith('request?')) {
    const params = new URLSearchParams(path.replace('request?', ''));
    const data = params.get('data');
    if (data) {
      let request = validateDeepLink(data);
      if (!request) {
        try {
          const decodedData = decodeURIComponent(data);
          if (decodedData !== data) {
            request = validateDeepLink(decodedData);
          }
        } catch {
          // Ignore malformed percent-encoding; invalid state handled below
        }
      }
      if (request) {
        if (fromQR) {
          goBack();
        }
        navigate('ModalScreen', {
          name: 'RequestOperation',
          data: {
            request,
            origin: 'Deep Link',
            isFromDeepLink: true,
          },
        });
      } else {
        Logger.warn('[DeepLink] Invalid request data');
        Toast.show('Invalid request data', {
          duration: Toast.durations.SHORT,
          position: Toast.positions.BOTTOM,
        });
      }
    } else {
      Logger.warn('[DeepLink] Missing request data parameter');
      Toast.show('Invalid request data', {
        duration: Toast.durations.SHORT,
        position: Toast.positions.BOTTOM,
      });
    }
    return;
  }

  Logger.debug('[DeepLink] Unknown keychain protocol command', {path});
};

/**
 * Handle universal links (steem-keychain.com and scoped keychain.steemhub.tech/link)
 */
const handleUniversalLink = (url: string, fromQR: boolean): void => {
  Logger.debug('[DeepLink] Handling universal link', {url});

  let path = url;
  let linkOrigin = 'steem-keychain.com';
  for (const scheme of [
    URL_SCHEMES.universalSteemHubLink,
    URL_SCHEMES.universal,
    URL_SCHEMES.universalHttp,
    URL_SCHEMES.universalWww,
    URL_SCHEMES.universalWwwHttp,
  ]) {
    if (path.toLowerCase().startsWith(scheme)) {
      if (scheme === URL_SCHEMES.universalSteemHubLink) {
        linkOrigin = 'keychain.steemhub.tech';
      }
      path = path.slice(scheme.length);
      break;
    }
  }

  // Handle signing URLs: /sign/<encoded-request>
  if (path.startsWith('/sign/')) {
    const encodedRequest = path.replace('/sign/', '');
    let decodedRequest = encodedRequest;
    try {
      decodedRequest = decodeURIComponent(encodedRequest);
    } catch {
      // Malformed percent-encoding; leave raw string for validator rejection
    }
    const request = validateDeepLink(decodedRequest);
    if (request) {
      if (fromQR) {
        goBack();
      }
      navigate('ModalScreen', {
        name: 'RequestOperation',
        data: {
          request,
          origin: linkOrigin,
          isFromDeepLink: true,
        },
      });
    } else {
      Logger.warn('[DeepLink] Invalid sign URL data');
      Toast.show('Invalid sign link', {
        duration: Toast.durations.SHORT,
        position: Toast.positions.BOTTOM,
      });
    }
    return;
  }

  // Handle /browser?url=...
  if (path.startsWith('/browser?')) {
    const searchParams = new URLSearchParams(path.replace('/browser?', ''));
    const targetUrl = searchParams.get('url');
    const safeUrl = targetUrl ? sanitizeBrowserUrl(targetUrl) : null;
    if (safeUrl) {
      if (fromQR) {
        goBack();
      }
      navigate('Browser', {url: safeUrl});
    }
    return;
  }

  // Handle universal operation links: /transfer?..., /vote?..., /delegate?..., etc.
  const trimmedPath = path.startsWith('/') ? path.slice(1) : path;
  if (trimmedPath) {
    const steemRequest = parseSteemUri(`steem://${trimmedPath}`);
    if (steemRequest) {
      if (fromQR) {
        goBack();
      }
      navigate('ModalScreen', {
        name: 'RequestOperation',
        data: {
          request: steemRequest,
          origin: linkOrigin,
          isFromDeepLink: true,
        },
      });
      return;
    }
  }

  // Open other pages in browser
  if (fromQR) {
    goBack();
  }
  navigate('Browser', {url});
};

/**
 * Handle regular web URLs
 */
const handleWebUrl = (url: string, fromQR: boolean): void => {
  Logger.debug('[DeepLink] Opening web URL in browser', {url});
  if (fromQR) {
    goBack();
  }
  navigate('Browser', {url});
};

/**
 * Create a shareable deep link for an operation
 */
export const createDeepLink = (operation: string, params: Record<string, unknown>): string => {
  const queryParts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      let valStr: string;
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        valStr = String(value);
      } else {
        valStr = JSON.stringify(value);
      }
      queryParts.push(`${encodeURIComponent(key)}=${encodeURIComponent(valStr)}`);
    }
  }
  return `steem://${operation}${queryParts.length > 0 ? '?' + queryParts.join('&') : ''}`;
};

// Alias for backward compatibility
export const createShareableLink = createDeepLink;

/**
 * Check if a URL can be handled by the app
 */
export const canHandleUrl = (url: string): boolean => {
  if (!url || typeof url !== 'string') {
    return false;
  }
  const trimmed = url.trim();
  return (
    trimmed.startsWith(URL_SCHEMES.steem) ||
    trimmed.startsWith(URL_SCHEMES.steemKeychain) ||
    trimmed.startsWith(URL_SCHEMES.steemkeychainNoHyphen) ||
    isUniversalLink(trimmed) ||
    isSteemUri(trimmed)
  );
};

/**
 * Open a URL in the app's browser
 */
export const openInAppBrowser = (url: string): void => {
  navigate('Browser', {url});
};

/**
 * Open a URL in the system browser
 */
export const openExternalBrowser = async (url: string): Promise<void> => {
  await Linking.openURL(url);
};

// Legacy export - kept for compatibility but not used
export const processDeepLink = (url: string): string | null => {
  if (!url) {
    return null;
  }
  // Just handle it directly now
  void handleDeepLink(url);
  return url;
};

export default setupLinking;
