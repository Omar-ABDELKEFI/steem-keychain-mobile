/**
 * Steem Keychain Mobile - Trusted Operations Storage
 *
 * Manages the "Don't show again" feature for operation confirmations.
 * Stores trusted operation entries per normalized domain in AsyncStorage.
 *
 * Security invariants:
 * 1. Active/Owner authority operations, account import, authority mutations,
 *    and Deep Link origins can NEVER be auto-trusted.
 * 2. Trust entries can be scoped by (domain, operationType, username, method).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {Logger} from '@/services/logging';

const TRUSTED_OPS_KEY = '@steem_keychain_trusted_operations';

export type TrustedOperations = Record<string, string[]>;

let trustedOpsCache = new Map<string, string[]>();

/**
 * Operations that require Active/Owner authority or mutate local wallet state
 * and must NEVER be auto-approved via "Don't ask again".
 */
const NON_TRUSTABLE_OPERATIONS: ReadonlySet<string> = new Set<string>([
  'transfer',
  'delegation',
  'witnessVote',
  'proxy',
  'powerUp',
  'powerDown',
  'createClaimedAccount',
  'convert',
  'createProposal',
  'removeProposal',
  'updateProposalVote',
  'swap',
  'addAccount',
  'addAccountAuthority',
  'removeAccountAuthority',
  'addKeyAuthority',
  'removeKeyAuthority',
]);

/**
 * Returns true only if an operation is safe to offer/persist "Don't ask again" for.
 * Disallows Active/Owner methods, financial/authority operations, and Deep Link origins.
 */
export const canTrustOperation = (
  domain?: string | null,
  operationType?: string,
  method?: string,
): boolean => {
  if (!operationType || NON_TRUSTABLE_OPERATIONS.has(operationType)) {
    return false;
  }
  const normalizedMethod = (method || '').trim().toLowerCase();
  if (normalizedMethod === 'active' || normalizedMethod === 'owner') {
    return false;
  }
  const normalizedDomain = normalizeDomain(domain);
  if (!normalizedDomain || normalizedDomain === 'deep link') {
    return false;
  }
  return true;
};

/**
 * Build a scoped operation token within a domain's trust list.
 */
const buildTrustToken = (operationType: string, username?: string, method?: string): string => {
  const normUser = (username || '').trim().replace(/^@/, '').toLowerCase();
  const normMethod = (method || '').trim().toLowerCase();
  if (!normUser && !normMethod) {
    return operationType;
  }
  return `${operationType}:${normUser || '*'}:${normMethod || 'posting'}`;
};

/**
 * Load trusted operations from storage into memory cache
 */
export const loadTrustedOperations = async (): Promise<TrustedOperations> => {
  try {
    const stored = await AsyncStorage.getItem(TRUSTED_OPS_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        trustedOpsCache = new Map<string, string[]>(
          Object.entries(parsed as Record<string, string[]>),
        );
      }
    }
  } catch (error) {
    Logger.error('[TrustedOps] Failed to load', error);
    trustedOpsCache = new Map<string, string[]>();
  }
  return getAllTrustedOperations();
};

/**
 * Save trusted operations to storage
 */
const saveTrustedOperations = async (): Promise<void> => {
  try {
    const obj = Object.fromEntries(trustedOpsCache);
    await AsyncStorage.setItem(TRUSTED_OPS_KEY, JSON.stringify(obj));
  } catch (error) {
    Logger.error('[TrustedOps] Failed to save', error);
  }
};

/**
 * Check if an operation type is trusted for a specific domain (and optional account/method scope).
 */
export const isOperationTrusted = (
  domain?: string | null,
  operationType?: string,
  username?: string,
  method?: string,
): boolean => {
  if (!operationType || !canTrustOperation(domain, operationType, method)) {
    return false;
  }
  const normalizedDomain = normalizeDomain(domain);
  if (!normalizedDomain) {
    return false;
  }
  const trustedOps = trustedOpsCache.get(normalizedDomain) || [];
  const scopedToken = buildTrustToken(operationType, username, method);
  const wildcardUserToken = buildTrustToken(operationType, undefined, method);
  return (
    trustedOps.includes(scopedToken) ||
    trustedOps.includes(wildcardUserToken) ||
    trustedOps.includes(operationType)
  );
};

/**
 * Mark an operation type as trusted for a specific domain (and optional account/method scope).
 */
export const trustOperation = async (
  domain?: string | null,
  operationType?: string,
  username?: string,
  method?: string,
): Promise<void> => {
  if (!operationType || !canTrustOperation(domain, operationType, method)) {
    return;
  }
  const normalizedDomain = normalizeDomain(domain);
  if (!normalizedDomain) {
    return;
  }

  let ops = trustedOpsCache.get(normalizedDomain);
  if (!ops) {
    ops = [];
    trustedOpsCache.set(normalizedDomain, ops);
  }

  const token = buildTrustToken(operationType, username, method);
  if (!ops.includes(token)) {
    ops.push(token);
    await saveTrustedOperations();
    Logger.debug(`[TrustedOps] Trusted ${token} for ${normalizedDomain}`);
  }
};

/**
 * Remove trust for an operation type from a specific domain
 */
export const untrustOperation = async (
  domain?: string | null,
  operationType?: string,
  username?: string,
  method?: string,
): Promise<void> => {
  if (!operationType) {
    return;
  }
  const normalizedDomain = normalizeDomain(domain);
  if (!normalizedDomain) {
    return;
  }

  let ops = trustedOpsCache.get(normalizedDomain);
  if (ops) {
    const scopedToken = buildTrustToken(operationType, username, method);
    ops = ops.filter(
      op =>
        op !== operationType &&
        op !== scopedToken &&
        (!username ? !op.startsWith(`${operationType}:`) : true),
    );
    trustedOpsCache.set(normalizedDomain, ops);

    if (ops.length === 0) {
      trustedOpsCache.delete(normalizedDomain);
    }

    await saveTrustedOperations();
    Logger.debug(`[TrustedOps] Untrusted ${operationType} for ${normalizedDomain}`);
  }
};

/**
 * Get all trusted operations for a domain
 */
export const getTrustedOperationsForDomain = (domain?: string | null): string[] => {
  const normalizedDomain = normalizeDomain(domain);
  if (!normalizedDomain) {
    return [];
  }
  return trustedOpsCache.get(normalizedDomain) || [];
};

/**
 * Clear all trusted operations for a domain
 */
export const clearDomainTrust = async (domain?: string | null): Promise<void> => {
  const normalizedDomain = normalizeDomain(domain);
  if (!normalizedDomain) {
    return;
  }
  trustedOpsCache.delete(normalizedDomain);
  await saveTrustedOperations();
  Logger.debug(`[TrustedOps] Cleared all trust for ${normalizedDomain}`);
};

/**
 * Clear all trusted operations for all domains
 */
export const clearAllTrust = async (): Promise<void> => {
  trustedOpsCache.clear();
  await saveTrustedOperations();
  Logger.debug('[TrustedOps] Cleared all trusted operations');
};

/**
 * Get all trusted operations (for settings/debugging)
 */
export const getAllTrustedOperations = (): TrustedOperations => {
  return Object.fromEntries(trustedOpsCache);
};

/**
 * Normalize domain for consistent storage
 * Extracts hostname from URL if needed
 */
export const normalizeDomain = (domain?: string | null): string => {
  if (!domain || typeof domain !== 'string') {
    return '';
  }
  const trimmed = domain.trim();
  if (!trimmed || trimmed.toLowerCase() === 'deep link') {
    return '';
  }
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      return (url.hostname || trimmed).toLowerCase();
    }
    return trimmed.toLowerCase();
  } catch {
    return trimmed.toLowerCase();
  }
};

/**
 * Get human-readable operation name
 */
export const getOperationDisplayName = (operationType: string): string => {
  const baseType = operationType.split(':')[0];
  const names = new Map<string, string>([
    ['vote', 'Vote'],
    ['post', 'Post/Comment'],
    ['custom', 'Custom JSON'],
    ['custom_json', 'Custom JSON'],
    ['transfer', 'Transfer'],
    ['delegation', 'Delegation'],
    ['powerUp', 'Power Up'],
    ['powerDown', 'Power Down'],
    ['witnessVote', 'Witness Vote'],
    ['proxy', 'Set Proxy'],
    ['addAccountAuthority', 'Add Account Authority'],
    ['removeAccountAuthority', 'Remove Account Authority'],
    ['addKeyAuthority', 'Add Key Authority'],
    ['removeKeyAuthority', 'Remove Key Authority'],
    ['broadcast', 'Broadcast'],
    ['signBuffer', 'Sign Buffer'],
    ['signTx', 'Sign Transaction'],
    ['encode', 'Encode Memo'],
    ['encodeWithKeys', 'Encode Multipack Memo'],
    ['decode', 'Decode Memo'],
    ['createClaimedAccount', 'Create Account'],
    ['createProposal', 'Create Proposal'],
    ['removeProposal', 'Remove Proposal'],
    ['updateProposalVote', 'Vote Proposal'],
    ['convert', 'Convert SBD'],
  ]);
  return names.get(baseType) || baseType;
};
