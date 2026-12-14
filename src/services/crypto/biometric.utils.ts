/**
 * Biometric Capability Utilities
 *
 * Checks device biometric hardware support and enrollment status
 * before attempting hardware-backed keychain/keystore operations.
 */

import * as LocalAuthentication from 'expo-local-authentication';

export type BiometricCapability = 'available' | 'no_hardware' | 'not_enrolled';

/**
 * Determines whether the device supports biometric hardware and has
 * at least one enrolled biometric credential.
 */
export const getBiometricCapability = async (): Promise<BiometricCapability> => {
  try {
    const compatible = await LocalAuthentication.hasHardwareAsync();
    if (!compatible) {
      return 'no_hardware';
    }
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    return enrolled ? 'available' : 'not_enrolled';
  } catch {
    return 'no_hardware';
  }
};

/**
 * Returns true only when biometric hardware is present and credentials are enrolled.
 */
export const isBiometricAvailable = async (): Promise<boolean> => {
  const capability = await getBiometricCapability();
  return capability === 'available';
};
