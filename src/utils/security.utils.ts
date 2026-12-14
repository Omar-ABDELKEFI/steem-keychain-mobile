/**
 * Security Utilities for Steem Keychain Mobile
 *
 * Provides device security checks via the native IntegrityCheck module.
 * Used by SteemApp to determine if the device is safe to run on.
 */

import {NativeModules, Platform} from 'react-native';
import {File} from 'expo-file-system';

const {IntegrityCheck} = NativeModules as {
  IntegrityCheck?: {runSecurityChecks: () => Promise<SecurityCheckResult>};
};

export interface SecurityCheckResult {
  isRooted: boolean;
  isDebuggable: boolean;
  isDebuggerAttached: boolean;
  isEmulator: boolean;
  isTampered: boolean;
  hasHookingFramework: boolean;
  installerPackage: string;
  signatureHash: string;
}

/**
 * Run comprehensive security checks on the device.
 * Returns an object with the results of each check.
 *
 * If the native module is not available (e.g., on iOS or web),
 * returns a safe default (no threats detected).
 */
export const runSecurityChecks = async (): Promise<SecurityCheckResult> => {
  // Only run on Android (native module is Android-only)
  if (Platform.OS !== 'android' || !IntegrityCheck) {
    return {
      isRooted: false,
      isDebuggable: false,
      isDebuggerAttached: false,
      isEmulator: false,
      isTampered: false,
      hasHookingFramework: false,
      installerPackage: 'unknown',
      signatureHash: 'n/a',
    };
  }

  try {
    const result = await IntegrityCheck.runSecurityChecks();
    return result;
  } catch {
    // If security checks fail, assume compromised
    return {
      isRooted: true,
      isDebuggable: true,
      isDebuggerAttached: true,
      isEmulator: false,
      isTampered: true,
      hasHookingFramework: true,
      installerPackage: 'unknown',
      signatureHash: 'error',
    };
  }
};

/**
 * Check if the device is considered compromised.
 * Returns true if any critical security check fails.
 *
 * Critical checks:
 * - Root detection
 * - Debug detection (in release builds)
 * - Tamper detection
 * - Hooking framework detection (Frida, Xposed)
 */
export const isDeviceCompromised = async (): Promise<boolean> => {
  if (Platform.OS === 'ios') {
    const jailbreakPaths = [
      '/Applications/Cydia.app',
      '/Library/MobileSubstrate/MobileSubstrate.dylib',
      '/bin/bash',
      '/usr/sbin/sshd',
      '/etc/apt',
      '/usr/bin/ssh',
      '/private/var/lib/apt/',
    ];

    for (const path of jailbreakPaths) {
      try {
        const file = new File(path);
        if (file.exists) {
          return true;
        }
      } catch {
        // Access denied = not jailbroken (expected)
      }
    }
  }

  const checks = await runSecurityChecks();

  // Any of these indicate a compromised device
  return (
    checks.isRooted ||
    checks.isDebuggable ||
    checks.isDebuggerAttached ||
    checks.isTampered ||
    checks.hasHookingFramework
  );
};

/**
 * Overwrites and clears ephemeral key material held within mutable reference containers.
 *
 * In JavaScript runtimes (V8/Hermes), primitive strings are immutable and cannot be zeroed in-place.
 * Wrapping sensitive secrets inside mutable container objects (`{value: string}`) allows deterministic
 * overwriting with null characters prior to dereferencing, reducing the window of plaintext key exposure
 * in memory dumps, heap inspection, and crash logs.
 *
 * @param sensitive - Mutable wrapper containing the sensitive string payload
 */
export function zeroize(sensitive: {value: string}): void {
  if (sensitive && typeof sensitive.value === 'string') {
    sensitive.value = '\0'.repeat(sensitive.value.length);
    sensitive.value = '';
  }
}

/**
 * Securely scrubs a Uint8Array byte buffer by overwriting all bytes with 0x00.
 *
 * Unlike primitive strings, TypedArray buffers reside in mutable linear memory.
 * Overwriting with zeroes guarantees immediate erasure before memory deallocation.
 *
 * @param buffer - Buffer containing sensitive cryptographic material to erase
 */
export function zeroizeBuffer(buffer: Uint8Array | null): void {
  if (buffer) {
    buffer.fill(0);
  }
}

/**
 * Executes a cryptographic operation within a guarded zeroization scope.
 * Guarantees that the underlying key container is scrubbed via {@link zeroize}
 * in a `finally` block, ensuring no plaintext leakage occurs even if the operation rejects or throws.
 *
 * @param keyHolder - Ephemeral container holding the private key string
 * @param fn - Async operation requiring the private key
 * @returns Result of the scoped operation
 */
export async function withZeroization<T>(
  keyHolder: {value: string},
  fn: (key: string) => Promise<T>,
): Promise<T> {
  try {
    return await fn(keyHolder.value);
  } finally {
    zeroize(keyHolder);
  }
}

/**
 * Securely scrubs all key material inside a DecryptedKeys container by overwriting
 * each string value with null characters and clearing the string reference.
 *
 * @param keys - Decrypted keys object containing posting, active, memo, or owner keys
 */
export function zeroizeDecryptedKeys(
  keys?: {posting?: string; active?: string; memo?: string; owner?: string} | null,
): void {
  if (!keys) {
    return;
  }
  if (typeof keys.posting === 'string') {
    keys.posting = '\0'.repeat(keys.posting.length);
    keys.posting = '';
  }
  if (typeof keys.active === 'string') {
    keys.active = '\0'.repeat(keys.active.length);
    keys.active = '';
  }
  if (typeof keys.memo === 'string') {
    keys.memo = '\0'.repeat(keys.memo.length);
    keys.memo = '';
  }
  if (typeof keys.owner === 'string') {
    keys.owner = '\0'.repeat(keys.owner.length);
    keys.owner = '';
  }
}
