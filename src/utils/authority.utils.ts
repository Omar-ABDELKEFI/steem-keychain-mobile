import {Logger} from '@/services/logging/Logger';

/**
 * Maps each Steem operation type to its required authority level.
 * This is the SINGLE SOURCE OF TRUTH for authority requirements.
 */
export const OPERATION_AUTHORITY: Record<string, AuthorityLevel> = {
  // Posting
  vote: 'posting',
  comment: 'posting',
  comment_options: 'posting',
  delete_comment: 'posting',
  claim_reward_balance: 'posting',

  // Active
  transfer: 'active',
  transfer_to_vesting: 'active',
  withdraw_vesting: 'active',
  delegate_vesting_shares: 'active',
  transfer_to_savings: 'active',
  transfer_from_savings: 'active',
  cancel_transfer_from_savings: 'active',
  convert: 'active',
  collateralized_convert: 'active',
  limit_order_create: 'active',
  limit_order_cancel: 'active',
  escrow_transfer: 'active',
  escrow_approve: 'active',
  escrow_dispute: 'active',
  escrow_release: 'active',
  account_witness_vote: 'active',
  account_witness_proxy: 'active',
  set_withdraw_vesting_route: 'active',
  create_proposal: 'active',
  update_proposal_votes: 'active',
  remove_proposal: 'active',
  recurrent_transfer: 'active',
  create_claimed_account: 'active',
  claim_account: 'active',

  // Owner
  account_update: 'dynamic', // Depends if owner key is being updated
  account_update2: 'dynamic', // Hardfork 24+ modern account update
  change_recovery_account: 'owner',
  request_account_recovery: 'owner',
  recover_account: 'owner',

  // Special (handled separately)
  custom_json: 'dynamic', // Depends on required_auths vs required_posting_auths
};

export type AuthorityLevel = 'posting' | 'active' | 'owner' | 'memo' | 'dynamic';

/**
 * Determines whether a custom_json operation requires active or posting authority.
 * Under Steem protocol consensus rules, non-empty `required_auths` requires active authority,
 * while `required_posting_auths` requires posting authority.
 *
 * @param requiredAuths - Array of account names requiring active authority
 * @param requiredPostingAuths - Array of account names requiring posting authority
 * @returns Resolved authority level ('active' | 'posting')
 * @throws {Error} If neither required_auths nor required_posting_auths is provided
 */
export function getCustomJsonAuthority(
  requiredAuths?: string[] | null,
  requiredPostingAuths?: string[] | null,
): 'active' | 'posting' {
  if (Array.isArray(requiredAuths) && requiredAuths.length > 0) {
    return 'active';
  }
  if (Array.isArray(requiredPostingAuths) && requiredPostingAuths.length > 0) {
    return 'posting';
  }
  throw new Error('custom_json must have either required_auths or required_posting_auths');
}

/** Error thrown when a provided cryptographic key has insufficient authority for an operation. */
export class AuthorityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthorityError';
  }
}

/**
 * Validates that the provided signing key authority satisfies Steem blockchain consensus requirements.
 *
 * Enforces the canonical Steem authority hierarchy:
 * `posting (0) < active (1) < owner (2)`
 *
 * An active key can sign posting operations; an owner key can sign active and posting operations.
 * A posting key can never sign active operations (e.g. transfers, witness votes).
 *
 * @param operationType - Steem operation name (e.g. 'transfer', 'vote', 'custom_json')
 * @param providedKeyType - Authority level of the key presented by the user
 * @param resolvedRequiredAuth - Optional pre-resolved authority level (for dynamic ops)
 * @throws {AuthorityError} When provided authority is lower than required
 * @throws {Error} When operation type is unknown
 */
export function validateKeyAuthority(
  operationType: string,
  providedKeyType: AuthorityLevel,
  resolvedRequiredAuth?: AuthorityLevel,
): void {
  if (providedKeyType === 'memo') {
    throw new AuthorityError('Memo keys cannot be used to sign blockchain transactions.');
  }

  const required = resolvedRequiredAuth || Reflect.get(OPERATION_AUTHORITY, operationType);
  if (!required) {
    throw new Error(`Unknown operation type: ${operationType}`);
  }

  if (required === 'dynamic') {
    throw new AuthorityError(
      `Operation '${operationType}' has dynamic authority and must be resolved before validation.`,
    );
  }

  const hierarchy: AuthorityLevel[] = ['posting', 'active', 'owner'];
  const requiredIndex = hierarchy.indexOf(required);
  const providedIndex = hierarchy.indexOf(providedKeyType);

  // Higher authority is allowed (owner can do anything)
  // But we WARN if using higher than necessary
  if (providedIndex < requiredIndex) {
    throw new AuthorityError(
      `Operation '${operationType}' requires '${required}' authority, ` +
        `but '${providedKeyType}' key was provided (insufficient).`,
    );
  }

  if (providedIndex > requiredIndex) {
    Logger.warn(
      `[SECURITY] Using '${providedKeyType}' key for '${operationType}' ` +
        `which only requires '${required}'. Consider using the minimum authority key.`,
    );
  }
}
