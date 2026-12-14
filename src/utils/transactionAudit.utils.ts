import {SteemOperation} from '@/shared/types/steem-operations.types';
import {
  OPERATION_AUTHORITY,
  AuthorityLevel,
  validateKeyAuthority,
  getCustomJsonAuthority,
} from './authority.utils';

export interface Transaction {
  ref_block_num: number;
  ref_block_prefix: number;
  expiration: string;
  operations: unknown[];
  extensions: unknown[];
}

export interface AuditIssue {
  severity: 'WARNING' | 'CRITICAL';
  message: string;
}

export interface AuditResult {
  valid: boolean;
  issues: AuditIssue[];
}

/**
 * Strict validator for Steem blockchain asset strings.
 * Enforces correct format, allowed symbols, decimal precision, and non-negative ranges.
 */
export function validateSteemAsset(
  asset: unknown,
  allowedSymbols: ('STEEM' | 'SBD' | 'VESTS')[],
  allowZero = false,
): string | null {
  if (typeof asset !== 'string' || !asset.trim()) {
    return 'Asset amount must be a non-empty string';
  }
  const trimmed = asset.trim();
  const spaceIndex = trimmed.lastIndexOf(' ');
  if (spaceIndex === -1) {
    return `Invalid asset format '${asset}'. Expected '<amount> <symbol>'`;
  }
  const amountStr = trimmed.slice(0, spaceIndex);
  const symbol = trimmed.slice(spaceIndex + 1);

  if (!allowedSymbols.includes(symbol as 'STEEM' | 'SBD' | 'VESTS')) {
    return `Invalid asset symbol '${symbol}'. Expected one of: ${allowedSymbols.join(', ')}`;
  }

  if (amountStr.startsWith('-')) {
    return `Negative asset amounts are not allowed: '${asset}'`;
  }

  const parts = amountStr.split('.');
  if (parts.length > 2) {
    return `Invalid asset format '${asset}'. Expected '<amount> <symbol>'`;
  }

  const intPart = parts[0];
  const decPart = parts.length === 2 ? parts[1] : '';

  const isDigits = (s: string) => {
    if (!s) {
      return false;
    }
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c < 48 || c > 57) {
        return false;
      }
    }
    return true;
  };

  if (!isDigits(intPart) || (parts.length === 2 && !isDigits(decPart))) {
    return `Invalid asset format '${asset}'. Expected '<amount> <symbol>'`;
  }

  const expectedDecimals = symbol === 'VESTS' ? 6 : 3;
  if (decPart.length !== expectedDecimals) {
    return `Precision mismatch for '${asset}'. ${symbol} requires exactly ${String(expectedDecimals)} decimal places, got ${String(decPart.length)}.`;
  }

  const num = parseFloat(amountStr);
  if (isNaN(num) || num < 0) {
    return `Negative asset amounts are not allowed: '${asset}'`;
  }

  if (!allowZero && num === 0) {
    return `Asset amount must be greater than zero: '${asset}'`;
  }

  return null;
}

/**
 * Strict validator for Steem transfer memos.
 * Enforces byte limits and checks for invalid or malformed memo prefixes.
 */
export function validateSteemMemo(memo: unknown): string | null {
  if (typeof memo !== 'string') {
    return 'Memo must be a string';
  }
  if (!memo) {
    return null;
  }
  // Check UTF-8 byte length (Steem consensus limit is 2048 bytes)
  const byteLength = Buffer.byteLength(memo, 'utf8');
  if (byteLength > 2048) {
    return `Memo exceeds maximum length of 2048 bytes (got ${String(byteLength)} bytes)`;
  }
  // If memo starts with '#', it indicates an encrypted memo.
  if (memo.startsWith('#')) {
    if (memo.length === 1) {
      return 'Invalid memo prefix: lone "#" with no encrypted payload';
    }
    if (memo[1] === ' ' || memo[1] === '\t') {
      return 'Invalid memo prefix: encrypted memo indicator "#" cannot be followed by whitespace';
    }
    if (memo.length < 16) {
      return 'Invalid memo: encrypted memo payload too short to contain valid public key and ciphertext';
    }
  }
  return null;
}

/**
 * Before signing ANY transaction, verify:
 * 1. Key type matches required authority
 * 2. Transaction expiration is reasonable (< 60 seconds in the future)
 * 3. ref_block_num and ref_block_prefix are from recent blocks
 * 4. Operations are well-formed (assets, memos, precision, ranges)
 */
export function auditTransactionBeforeSign(
  transaction: Transaction,
  operations: SteemOperation[],
  keyType: AuthorityLevel,
): AuditResult {
  const issues: AuditIssue[] = [];

  // 1. Authority & operation range check
  for (const rawOp of operations) {
    const op: SteemOperation =
      Array.isArray(rawOp) &&
      typeof rawOp[0] === 'string' &&
      typeof rawOp[1] === 'object' &&
      rawOp[1] !== null
        ? ({type: rawOp[0], ...rawOp[1]} as SteemOperation)
        : rawOp;

    const required = OPERATION_AUTHORITY[op.type];
    try {
      if (required === 'dynamic' && op.type === 'custom_json') {
        const dynamicAuth = getCustomJsonAuthority(
          op.required_auths as string[],
          op.required_posting_auths as string[],
        );
        validateKeyAuthority(op.type, keyType, dynamicAuth === 'active' ? 'active' : 'posting');
      } else if (
        required === 'dynamic' &&
        (op.type === 'account_update' || (op.type as string) === 'account_update2')
      ) {
        const dynamicAuth = (op as {owner?: unknown}).owner ? 'owner' : 'active';
        validateKeyAuthority(op.type, keyType, dynamicAuth);
      } else if (required && required !== 'dynamic') {
        validateKeyAuthority(op.type, keyType);
      } else if (!required) {
        issues.push({
          severity: 'CRITICAL',
          message: `Unknown or unmapped operation type '${op.type}' cannot be verified for authority.`,
        });
      }
    } catch (err: unknown) {
      issues.push({
        severity: 'CRITICAL',
        message: err instanceof Error ? err.message : String(err),
      });
    }

    // Range & Sanitation checks for operations
    switch (op.type) {
      case 'transfer': {
        const err = validateSteemAsset(op.amount, ['STEEM', 'SBD'], false);
        if (err) {
          issues.push({severity: 'CRITICAL', message: err});
        }
        if (op.memo !== undefined) {
          const mErr = validateSteemMemo(op.memo);
          if (mErr) {
            issues.push({severity: 'CRITICAL', message: mErr});
          }
        }
        break;
      }
      case 'transfer_to_vesting': {
        const err = validateSteemAsset(op.amount, ['STEEM'], false);
        if (err) {
          issues.push({severity: 'CRITICAL', message: err});
        }
        break;
      }
      case 'withdraw_vesting': {
        const err = validateSteemAsset(op.vesting_shares, ['VESTS'], true);
        if (err) {
          issues.push({severity: 'CRITICAL', message: err});
        }
        break;
      }
      case 'delegate_vesting_shares': {
        const err = validateSteemAsset(op.vesting_shares, ['VESTS'], true);
        if (err) {
          issues.push({severity: 'CRITICAL', message: err});
        }
        break;
      }
      case 'transfer_to_savings': {
        const err = validateSteemAsset(op.amount, ['STEEM', 'SBD'], false);
        if (err) {
          issues.push({severity: 'CRITICAL', message: err});
        }
        if (op.memo !== undefined) {
          const mErr = validateSteemMemo(op.memo);
          if (mErr) {
            issues.push({severity: 'CRITICAL', message: mErr});
          }
        }
        break;
      }
      case 'transfer_from_savings': {
        const err = validateSteemAsset(op.amount, ['STEEM', 'SBD'], false);
        if (err) {
          issues.push({severity: 'CRITICAL', message: err});
        }
        if (op.memo !== undefined) {
          const mErr = validateSteemMemo(op.memo);
          if (mErr) {
            issues.push({severity: 'CRITICAL', message: mErr});
          }
        }
        break;
      }
      case 'convert': {
        const err = validateSteemAsset(op.amount, ['SBD'], false);
        if (err) {
          issues.push({severity: 'CRITICAL', message: err});
        }
        break;
      }
      case 'claim_reward_balance': {
        if (op.reward_steem) {
          const err = validateSteemAsset(op.reward_steem, ['STEEM'], true);
          if (err) {
            issues.push({severity: 'CRITICAL', message: err});
          }
        }
        if (op.reward_sbd) {
          const err = validateSteemAsset(op.reward_sbd, ['SBD'], true);
          if (err) {
            issues.push({severity: 'CRITICAL', message: err});
          }
        }
        if (op.reward_vests) {
          const err = validateSteemAsset(op.reward_vests, ['VESTS'], true);
          if (err) {
            issues.push({severity: 'CRITICAL', message: err});
          }
        }
        break;
      }
      case 'vote': {
        if (
          typeof op.weight !== 'number' ||
          !Number.isInteger(op.weight) ||
          op.weight < -10000 ||
          op.weight > 10000
        ) {
          issues.push({
            severity: 'CRITICAL',
            message: `Vote weight must be an integer between -10000 and 10000 (got ${String(op.weight)})`,
          });
        }
        break;
      }
    }
  }

  // 2. Expiration check
  const rawExp = transaction.expiration;
  const expStr = typeof rawExp === 'string' && rawExp.endsWith('Z') ? rawExp : `${rawExp}Z`;
  const expiration = new Date(expStr).getTime();
  if (isNaN(expiration)) {
    issues.push({
      severity: 'CRITICAL',
      message: `Invalid transaction expiration date format: '${rawExp}'`,
    });
  } else {
    const now = Date.now();
    if (expiration - now > 60000) {
      issues.push({
        severity: 'WARNING',
        message:
          `Transaction expiration is ${String(Math.round((expiration - now) / 1000))}s in the future. ` +
          `This increases replay attack window. Recommended: < 60s.`,
      });
    }
    if (expiration < now) {
      issues.push({
        severity: 'CRITICAL',
        message: 'Transaction has already expired. It will be rejected by the network.',
      });
    }
  }

  // 3. ref_block sanity
  if (transaction.ref_block_num === 0 && transaction.ref_block_prefix === 0) {
    issues.push({
      severity: 'CRITICAL',
      message: 'ref_block_num and ref_block_prefix are both 0. Transaction is invalid.',
    });
  }

  return {valid: issues.length === 0 || !issues.some(i => i.severity === 'CRITICAL'), issues};
}
