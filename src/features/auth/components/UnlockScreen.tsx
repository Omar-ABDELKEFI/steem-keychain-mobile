/**
 * Unlock Screen
 *
 * PIN/biometric unlock for returning users.
 * Uses silent pre-decryption pattern (industry standard).
 * No loading text shown - just smooth logo pulse animation.
 */

import {LogoStacked} from '@/assets/brand';
import IconWB from 'src/assets/images/iconWB.png';
import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  Vibration,
  Platform,
  Animated,
  Easing,
  Image,
  Keyboard,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';
import {Logger} from '@/services/logging';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import {useAppDispatch, useAppSelector} from '@/shared/hooks/redux';
import {
  verifyMasterKey,
  setMasterKey,
  getMasterKey,
  getMkFromSecureStore,
  saveMkToSecureStore,
  updateDecryptedKey,
} from '@/services/crypto/mk.utils';
import {isBiometricAvailable as checkBiometricAvailability} from '@/services/crypto/biometric.utils';
import {decryptStringAsync} from '@/services/crypto/encrypt.utils';
import {migrateAccountsToV3} from '@/features/accounts/store/accounts.actions';
import {setAuth} from '@/features/auth/store/auth.actions';
import {Colors, Semantic} from '@/shared/styles/theme';
import KeyboardAwareScreen from '@/shared/components/KeyboardAwareScreen';
import {FeatureFlags, isFeatureEnabled} from '@/config/featureFlags.config';
import {SecurityConfig} from '@/config/steem.config';
import {KeychainStorageKeyEnum} from '@/shared/constants/keychainStorageKey.enum';

const UnlockScreen: React.FC = () => {
  useScreenshotProtection();
  const {theme} = useTheme();
  const dispatch = useAppDispatch();
  const preferences = useAppSelector(state => state.preferences);
  const accounts = useAppSelector(state => state.accounts);
  const lastAccount = useAppSelector(state => state.lastAccount);

  const [password, setPassword] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [lockoutTime, setLockoutTime] = useState(0);
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const lockoutDurationSec = Math.floor(SecurityConfig.LOCKOUT_DURATION / 1000);
  const maxAttempts = SecurityConfig.MAX_PIN_ATTEMPTS;

  const restoreLockoutState = async (): Promise<boolean> => {
    try {
      const [storedAttempts, storedLockUntil] = await Promise.all([
        AsyncStorage.getItem(KeychainStorageKeyEnum.UNLOCK_FAIL_COUNT),
        AsyncStorage.getItem(KeychainStorageKeyEnum.UNLOCK_LOCK_UNTIL),
      ]);

      if (storedAttempts) {
        const parsedAttempts = Number.parseInt(storedAttempts, 10);
        if (!Number.isNaN(parsedAttempts) && parsedAttempts >= 0) {
          setAttempts(parsedAttempts);
        } else {
          await AsyncStorage.removeItem(KeychainStorageKeyEnum.UNLOCK_FAIL_COUNT);
        }
      }

      if (storedLockUntil) {
        const lockUntil = Number.parseInt(storedLockUntil, 10);
        const remaining = Number.isNaN(lockUntil) ? 0 : Math.ceil((lockUntil - Date.now()) / 1000);
        if (remaining > 0) {
          setIsLocked(true);
          setLockoutTime(remaining);
          return true;
        }
        await Promise.all([
          AsyncStorage.removeItem(KeychainStorageKeyEnum.UNLOCK_FAIL_COUNT),
          AsyncStorage.removeItem(KeychainStorageKeyEnum.UNLOCK_LOCK_UNTIL),
        ]);
        setAttempts(0);
      }
    } catch (error) {
      Logger.error('Failed to restore lockout state', error);
    }
    return false;
  };

  // Smooth rotation animation for unlock indicator
  const rotateAnim = useRef(new Animated.Value(0)).current;

  const startRotateAnimation = () => {
    rotateAnim.setValue(0);
    Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 1000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ).start();
  };

  const stopRotateAnimation = () => {
    rotateAnim.stopAnimation();
    rotateAnim.setValue(0);
  };

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  /**
   * Wait for UI to fully render before doing heavy work.
   * Uses multiple frames + setTimeout to ensure React has committed and painted.
   * Critical for smooth animations on slow devices.
   */
  const waitForUIRender = (): Promise<void> => {
    return new Promise(resolve => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTimeout(resolve, 50);
        });
      });
    });
  };

  /**
   * Background key warmup + legacy V3 migration after UI transition completes.
   * Stops cleanly if the user locks the wallet mid-flight.
   */
  const warmSessionKeysAsync = async (mk: string): Promise<void> => {
    type KeyType = 'posting' | 'active' | 'memo' | 'owner';
    const accountList = Array.isArray(accounts) ? accounts : [];
    const activeName = lastAccount?.name || preferences?.defaultAccount;
    const orderedAccounts = [...accountList].sort((a, b) => {
      if (a?.name === activeName) {
        return -1;
      }
      if (b?.name === activeName) {
        return 1;
      }
      return 0;
    });
    const keyTypes: KeyType[] = ['posting', 'active', 'memo', 'owner'];

    for (const account of orderedAccounts) {
      if (getMasterKey() !== mk) {
        return;
      }
      if (account?.name && account?.keys) {
        for (const keyType of keyTypes) {
          if (getMasterKey() !== mk) {
            return;
          }
          const encryptedKey = Reflect.get(account.keys, keyType);
          if (encryptedKey) {
            try {
              const decrypted = await decryptStringAsync(encryptedKey, mk);
              if (decrypted && getMasterKey() === mk) {
                updateDecryptedKey(account.name, keyType, decrypted);
              }
            } catch (error) {
              Logger.warn(`Failed to warm ${account.name}.${keyType}`, {
                error: error instanceof Error ? error.message : String(error),
              });
            }
          }
        }
      }
    }

    if (getMasterKey() === mk) {
      dispatch(migrateAccountsToV3(mk));
    }
  };

  const completeUnlock = (mk: string): void => {
    setMasterKey(mk);
    dispatch(setAuth({isUnlocked: true, hasAccounts: true}));
    requestAnimationFrame(() => {
      setTimeout(() => {
        void warmSessionKeysAsync(mk);
      }, 150);
    });
  };

  const isBiometricFeatureEnabled = isFeatureEnabled(FeatureFlags.BIOMETRIC_UNLOCK);

  useEffect(() => {
    if (lockoutTime > 0) {
      const timer = setInterval(() => {
        setLockoutTime(prev => {
          if (prev <= 1) {
            setIsLocked(false);
            setAttempts(0);
            void AsyncStorage.multiRemove([
              KeychainStorageKeyEnum.UNLOCK_FAIL_COUNT,
              KeychainStorageKeyEnum.UNLOCK_LOCK_UNTIL,
            ]);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => {
        clearInterval(timer);
      };
    }
  }, [lockoutTime]);

  const initUnlockFlow = async () => {
    const lockedOnMount = await restoreLockoutState();
    if (!isBiometricFeatureEnabled) {
      return;
    }

    try {
      const available = await checkBiometricAvailability();
      const canUseBiometric = available && (preferences?.useBiometric ?? true);
      setIsBiometricAvailable(canUseBiometric);

      if (canUseBiometric && !lockedOnMount) {
        void handleBiometricAuth(true, lockedOnMount);
      }
    } catch (error) {
      Logger.error('Biometric check error:', error);
    }
  };

  const initUnlockFlowRef = useRef(initUnlockFlow);
  initUnlockFlowRef.current = initUnlockFlow;

  useEffect(() => {
    void initUnlockFlowRef.current();
  }, [isBiometricFeatureEnabled]);

  const handleBiometricAuth = async (_isAutoPrompt = false, forceLocked = false) => {
    if (isLocked || forceLocked || isUnlocking) {
      return;
    }

    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Steem Keychain',
        fallbackLabel: 'Use Password',
        disableDeviceFallback: true,
      });

      if (result.success) {
        setIsUnlocking(true);
        startRotateAnimation();

        await waitForUIRender();

        try {
          const storedMk = await getMkFromSecureStore();
          if (storedMk) {
            setAttempts(0);
            await AsyncStorage.multiRemove([
              KeychainStorageKeyEnum.UNLOCK_FAIL_COUNT,
              KeychainStorageKeyEnum.UNLOCK_LOCK_UNTIL,
            ]);
            completeUnlock(storedMk);
          } else {
            stopRotateAnimation();
            setIsUnlocking(false);
            Alert.alert(
              'Biometric Setup Required',
              'Please enter your password to enable biometric unlock.',
            );
          }
        } catch (error) {
          stopRotateAnimation();
          setIsUnlocking(false);
          Logger.error('Unlock error:', error);
        }
      }
    } catch (error) {
      Logger.error('Biometric auth error:', error);
    }
  };

  const handleUnlock = async () => {
    Keyboard.dismiss();
    if (isLocked || isUnlocking) {
      return;
    }

    if (!password.trim()) {
      Alert.alert('Error', 'Please enter your password.');
      return;
    }

    const candidatePassword = password;
    setIsUnlocking(true);
    startRotateAnimation();

    await waitForUIRender();

    try {
      const isValid = await verifyMasterKey(candidatePassword);

      if (isValid) {
        setAttempts(0);
        setPassword('');
        await AsyncStorage.multiRemove([
          KeychainStorageKeyEnum.UNLOCK_FAIL_COUNT,
          KeychainStorageKeyEnum.UNLOCK_LOCK_UNTIL,
        ]);

        if (preferences?.useBiometric) {
          void (async () => {
            try {
              if (await checkBiometricAvailability()) {
                await saveMkToSecureStore(candidatePassword);
              }
            } catch (biometricSaveError) {
              Logger.warn('Failed to update biometric SecureStore entry', {
                error:
                  biometricSaveError instanceof Error
                    ? biometricSaveError.message
                    : String(biometricSaveError),
              });
            }
          })();
        }

        completeUnlock(candidatePassword);
      } else {
        stopRotateAnimation();
        setIsUnlocking(false);

        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        setPassword('');

        if (Platform.OS === 'ios' || Platform.OS === 'android') {
          Vibration.vibrate(200);
        }

        void AsyncStorage.setItem(KeychainStorageKeyEnum.UNLOCK_FAIL_COUNT, String(newAttempts));

        if (newAttempts >= maxAttempts) {
          setIsLocked(true);
          setLockoutTime(lockoutDurationSec);

          const lockUntil = Date.now() + SecurityConfig.LOCKOUT_DURATION;
          void AsyncStorage.setItem(KeychainStorageKeyEnum.UNLOCK_LOCK_UNTIL, String(lockUntil));

          const mins = Math.floor(lockoutDurationSec / 60);
          Alert.alert('Too Many Attempts', `Account locked for ${String(mins)} minutes.`);
        } else {
          Alert.alert(
            'Incorrect Password',
            `${String(maxAttempts - newAttempts)} attempts remaining.`,
          );
        }
      }
    } catch (error) {
      stopRotateAnimation();
      setIsUnlocking(false);
      Logger.error('Unlock error:', error);
      Alert.alert('Error', 'Failed to unlock. Please try again.');
    }
  };

  const formatLockoutTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${String(mins)}m ${String(secs)}s` : `${String(secs)}s`;
  };

  return (
    <KeyboardAwareScreen backgroundColor={theme.background} contentContainerStyle={styles.content}>
      {isUnlocking ? (
        <View style={styles.unlockingOverlay}>
          <View style={styles.unlockingContent}>
            <View style={styles.logoWrapper}>
              <Animated.View
                style={[
                  styles.spinnerRing,
                  {
                    borderColor: theme.primary,
                    transform: [{rotate: spin}],
                  },
                ]}
              />
              <View style={styles.logoContainer}>
                <Image source={IconWB} style={styles.logoImage} resizeMode="contain" />
              </View>
            </View>
            <Text style={[styles.unlockingText, {color: theme.textSecondary}]}>Unlocking...</Text>
          </View>
        </View>
      ) : (
        <>
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Image source={LogoStacked} style={styles.stackedLogo} resizeMode="contain" />
            </View>
            <Text style={[styles.title, {color: theme.text}]}>Welcome Back</Text>
            <Text style={[styles.subtitle, {color: theme.textSecondary}]}>
              Enter your password to unlock
            </Text>
          </View>

          <View style={styles.form}>
            {isLocked ? (
              <View style={[styles.lockoutBanner, {backgroundColor: Semantic.errorBg}]}>
                <View style={styles.lockoutContent}>
                  <Ionicons name="lock-closed" size={18} color={Colors.error} />
                  <Text style={[styles.lockoutText, {color: Colors.error}]}>
                    Locked for {formatLockoutTime(lockoutTime)}
                  </Text>
                </View>
              </View>
            ) : (
              <>
                <TextInput
                  ref={inputRef}
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.surface,
                      color: theme.text,
                      borderColor: attempts > 0 ? Colors.error : theme.border,
                    },
                  ]}
                  placeholder="Enter password"
                  placeholderTextColor={theme.textSecondary}
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    void handleUnlock();
                  }}
                  editable={!isLocked}
                />

                {attempts > 0 && (
                  <Text style={[styles.attemptsText, {color: Colors.error}]}>
                    {maxAttempts - attempts} attempts remaining
                  </Text>
                )}
              </>
            )}
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityRole="button"
              style={[
                styles.unlockButton,
                {backgroundColor: isLocked ? theme.border : theme.primary},
              ]}
              onPress={() => {
                void handleUnlock();
              }}
              disabled={isLocked}>
              <Text style={styles.unlockButtonText}>Unlock</Text>
            </TouchableOpacity>

            {isBiometricAvailable && isBiometricFeatureEnabled && !isLocked && (
              <TouchableOpacity
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                accessibilityRole="button"
                style={[styles.biometricButton, {borderColor: theme.primary}]}
                onPress={() => {
                  void handleBiometricAuth(false);
                }}>
                <Ionicons
                  name={Platform.OS === 'ios' ? 'scan-outline' : 'finger-print-outline'}
                  size={20}
                  color={theme.primary}
                />
                <Text style={[styles.biometricButtonText, {color: theme.primary}]}>
                  {Platform.OS === 'ios' ? 'Use Face ID' : 'Use Fingerprint'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.footer}>
            <TouchableOpacity
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityRole="button"
              onPress={() => {
                Alert.alert(
                  'Password Recovery',
                  'Your accounts are encrypted with your password. Without it, they cannot be recovered.\n\n' +
                    'If you remember your Steem private keys, you can:\n' +
                    '1. Clear/reinstall the app\n' +
                    '2. Create a new password\n' +
                    '3. Re-import your accounts using your private keys\n\n' +
                    'Your blockchain funds are safe on the Steem network and are not affected.',
                );
              }}>
              <Text style={[styles.forgotText, {color: theme.textSecondary}]}>
                Forgot Password?
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </KeyboardAwareScreen>
  );
};

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  unlockingOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unlockingContent: {
    alignItems: 'center',
  },
  unlockingText: {
    fontSize: 18,
    fontWeight: '500',
    fontFamily: 'Inter-Medium',
    marginTop: 24,
    letterSpacing: 0.2,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logoWrapper: {
    width: 120,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
  },
  spinnerRing: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 3,
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  logoContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoImage: {
    width: 80,
    height: 80,
  },
  stackedLogo: {
    width: 320,
    height: 110,
    marginBottom: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
    marginBottom: 12,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    opacity: 0.7,
  },
  form: {
    marginBottom: 24,
  },
  input: {
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
  },
  attemptsText: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  lockoutBanner: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  lockoutContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lockoutText: {
    fontSize: 16,
    fontWeight: '600',
  },
  actions: {
    gap: 12,
  },
  unlockButton: {
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unlockButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    letterSpacing: 0.3,
  },
  biometricButton: {
    height: 56,
    borderRadius: 12,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  biometricButtonText: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  footer: {
    marginTop: 16,
    paddingVertical: 24,
    alignItems: 'center',
  },
  forgotText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
  },
});

export default UnlockScreen;
