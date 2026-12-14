/**
 * Signup Screen
 *
 * Create master password for first-time setup.
 * Uses KeyboardAvoidingView + ScrollView for proper keyboard handling.
 */

import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Keyboard,
} from 'react-native';
import {NavigationProp, ParamListBase, useNavigation} from '@react-navigation/native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme, ThemeColors} from '@/shared/context/theme.context';
import Header from '@/shared/components/Header';
import {useAppDispatch, useAppSelector} from '@/shared/hooks/redux';
import {
  clearMk,
  removeMasterKeyHash,
  removeMkFromSecureStore,
  saveMasterKeyHash,
  saveMkToSecureStore,
  setMasterKey,
} from '@/services/crypto/mk.utils';
import {isBiometricAvailable} from '@/services/crypto/biometric.utils';
import {setAuth} from '@/features/auth/store/auth.actions';
import {setPreferences} from '@/features/settings/store/preferences.actions';
import {ConfirmDialog} from '@/shared/components';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

const SignupScreen: React.FC = () => {
  useScreenshotProtection();
  const {theme} = useTheme();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const dispatch = useAppDispatch();
  const scrollViewRef = useRef<ScrollView>(null);

  const confirmPasswordRef = useRef<TextInput>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);

  const accounts = useAppSelector(state => state.accounts);
  const hasAccounts = (accounts?.length ?? 0) > 0;

  useEffect(() => {
    if (hasAccounts) {
      Logger.warn('SignupScreen accessed via deep link while accounts exist. Redirecting.');
      navigation.navigate('Unlock');
    }
  }, [hasAccounts, navigation]);

  // Scroll form into view when input is focused, but keep space above Password label
  const handleInputFocus = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({y: 200, animated: true});
    }, 100);
  };

  const validatePassword = (): boolean => {
    if (password.trim().length < 8) {
      Alert.alert('Weak Password', 'Password must be at least 8 characters long.');
      return false;
    }
    if (password.localeCompare(confirmPassword) !== 0) {
      Alert.alert('Password Mismatch', 'Passwords do not match.');
      return false;
    }
    return true;
  };

  const handleCreatePassword = async () => {
    Keyboard.dismiss();
    if (!validatePassword()) {
      return;
    }

    const candidatePassword = password;
    setIsLoading(true);
    try {
      setMasterKey(candidatePassword);
      await saveMasterKeyHash(candidatePassword);

      try {
        const available = await isBiometricAvailable();
        if (available) {
          await saveMkToSecureStore(candidatePassword);
          dispatch(setPreferences({useBiometric: true}));
        } else {
          dispatch(setPreferences({useBiometric: false}));
        }
      } catch (biometricError) {
        dispatch(setPreferences({useBiometric: false}));
        Logger.warn('Skipped biometric SecureStore setup during signup', {
          error: biometricError instanceof Error ? biometricError.message : String(biometricError),
        });
      }

      dispatch(setAuth({isUnlocked: true, hasAccounts: false}));
      setPassword('');
      setConfirmPassword('');
      setShowSuccessDialog(true);
    } catch (error) {
      Logger.error('Error creating password', error);
      clearMk();
      try {
        await removeMasterKeyHash();
      } catch (rollbackError) {
        Logger.warn('Failed to roll back MK hash after signup failure', {
          error: rollbackError instanceof Error ? rollbackError.message : String(rollbackError),
        });
      }
      try {
        await removeMkFromSecureStore();
      } catch (rollbackError) {
        Logger.warn('Failed to roll back SecureStore MK after signup failure', {
          error: rollbackError instanceof Error ? rollbackError.message : String(rollbackError),
        });
      }
      Alert.alert('Error', 'Failed to create password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (hasAccounts) {
    return null; // Prevent rendering anything before redirect
  }

  return (
    <View style={[styles.container, {backgroundColor: theme.background}]}>
      <Header showBack />
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
        <ScrollView
          ref={scrollViewRef}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* Content */}
          <View style={styles.content}>
            <Text style={[styles.title, {color: theme.text}]}>Create Your Password</Text>
            <Text style={[styles.subtitle, {color: theme.textSecondary}]}>
              This password encrypts your keys. Make sure to remember it - there's no way to recover
              it.
            </Text>

            {/* Form */}
            <View style={styles.form}>
              <Text style={[styles.label, {color: theme.text}]}>Password</Text>
              <View style={styles.inputContainer}>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.surface,
                      color: theme.text,
                      borderColor: theme.border,
                    },
                  ]}
                  placeholder="Enter password"
                  placeholderTextColor={theme.textMuted}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={handleInputFocus}
                  autoCapitalize="none"
                  autoCorrect={false}
                  selectionColor={theme.primary}
                  returnKeyType="next"

                  onSubmitEditing={() => {
                    confirmPasswordRef.current?.focus();
                  }}
                />
                <TouchableOpacity
                  hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                  accessibilityRole="button"
                  style={styles.eyeButton}
                  onPress={() => {
                    setShowPassword(!showPassword);
                  }}>
                  <Ionicons
                    name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={20}
                    color={theme.textTertiary}
                  />
                </TouchableOpacity>
              </View>

              <Text style={[styles.label, {color: theme.text}]}>Confirm Password</Text>
              <TextInput
                ref={confirmPasswordRef}
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.surface,
                    color: theme.text,
                    borderColor: theme.border,
                  },
                ]}
                placeholder="Confirm password"
                placeholderTextColor={theme.textMuted}
                secureTextEntry={!showPassword}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                onFocus={handleInputFocus}
                autoCapitalize="none"
                autoCorrect={false}
                selectionColor={theme.primary}
                returnKeyType="done"
                onSubmitEditing={() => {
                  void handleCreatePassword();
                }}
              />

              {/* Requirements */}
              <View style={styles.requirements}>
                <RequirementItem
                  met={password.trim().length >= 8}
                  text="At least 8 characters"
                  theme={theme}
                />
                <RequirementItem
                  met={password === confirmPassword && password.length > 0}
                  text="Passwords match"
                  theme={theme}
                />
              </View>
            </View>

            {/* Button */}
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                accessibilityRole="button"
                style={[
                  styles.button,
                  {
                    backgroundColor:
                      password.trim().length >= 8 && password === confirmPassword
                        ? theme.primary
                        : theme.border,
                  },
                ]}
                onPress={() => {
                  void handleCreatePassword();
                }}
                disabled={isLoading || password.trim().length < 8 || password !== confirmPassword}>
                <Text style={styles.buttonText}>
                  {isLoading ? 'Creating...' : 'Create Password'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={showSuccessDialog}
        title="Password Created"
        message="Your master password has been created successfully. Now let's add your Steem account."
        variant="success"
        confirmLabel="Continue"
        showCancel={false}
        onConfirm={() => {
          setShowSuccessDialog(false);
          navigation.navigate('AddAccount');
        }}
        onCancel={() => {
          setShowSuccessDialog(false);
        }}
      />
    </View>
  );
};

interface RequirementItemProps {
  met: boolean;
  text: string;
  theme: ThemeColors;
}

const RequirementItem: React.FC<RequirementItemProps> = ({met, text, theme}) => (
  <View style={styles.requirementItem}>
    <Ionicons
      name={met ? 'checkmark-circle' : 'ellipse-outline'}
      size={18}
      color={met ? theme.success : theme.textMuted}
      style={styles.requirementIcon}
    />
    <Text style={{color: met ? theme.text : theme.textSecondary, fontSize: 15}}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },

  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 30,
    fontWeight: 'bold',
    marginBottom: 10,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 17,
    lineHeight: 26,
    marginBottom: 36,
  },
  form: {
    gap: 18,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 6,
  },
  inputContainer: {
    position: 'relative',
  },
  input: {
    height: 56,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    fontSize: 17,
  },
  eyeButton: {
    position: 'absolute',
    right: 18,
    top: 18,
  },
  requirements: {
    marginTop: 18,
    gap: 12,
  },
  requirementItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  requirementIcon: {
    marginRight: 8,
  },
  buttonContainer: {
    marginTop: 32,
    paddingBottom: 24,
  },
  button: {
    height: 56,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 0.25,
  },
});

export default SignupScreen;
