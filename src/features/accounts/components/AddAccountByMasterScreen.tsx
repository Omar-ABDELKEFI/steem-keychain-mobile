/**
 * Add Account By Master Password Screen
 *
 * Add account using master password to derive all keys.
 * Optimized for mobile UX - inputs visible above the fold.
 */

import React, {useState, useCallback, useEffect} from 'react';
import {View, StyleSheet, Keyboard, TouchableOpacity} from 'react-native';
import {useNavigation, NavigationProp} from '@react-navigation/native';
import {useTheme} from '@/shared/context/theme.context';
import {useDialog} from '@/shared/context/dialog.context';
import {useAppDispatch} from '@/shared/hooks/redux';
import {addAccount} from '@/features/accounts/store/accounts.actions';
import {setActiveAccount} from '@/features/accounts/store/activeAccount.actions';
import {setAuth} from '@/features/auth/store/auth.actions';
import {getMasterKey, updateDecryptedKey} from '@/services/crypto/mk.utils';
import validateKey, {validateWIF} from '@/utils/keyValidation.utils';
import {Spacing, BorderRadius, Colors} from '@/shared/styles/theme';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

// UI Components
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';
import Input from '@/shared/components/Input';
import Button from '@/shared/components/Button';
import Icon from '@/shared/components/Icon';
import KeyboardAwareScreen from '@/shared/components/KeyboardAwareScreen';

const AddAccountByMasterScreen: React.FC = () => {
  useScreenshotProtection();
  const {theme} = useTheme();
  const {showConfirm} = useDialog();
  const navigation = useNavigation<NavigationProp<Record<string, unknown>>>();
  const dispatch = useAppDispatch();

  // Form state
  const [username, setUsername] = useState('');
  const [masterPassword, setMasterPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showKeyInfo, setShowKeyInfo] = useState(false);

  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardVisible(true);
    });
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  // Handle username change
  const handleUsernameChange = useCallback((text: string) => {
    const cleaned = text
      .replace('@', '')
      .toLowerCase()
      .replace(/[^a-z0-9.-]/g, '');
    setUsername(cleaned);
    setError(null);
  }, []);

  // Handle password change
  const handlePasswordChange = useCallback((text: string) => {
    setMasterPassword(text);
    setError(null);
  }, []);

  // Add account handler
  const handleAddAccount = async () => {
    if (!username.trim()) {
      setError('Please enter a username.');
      return;
    }

    if (!masterPassword.trim()) {
      setError('Please enter your master password.');
      return;
    }

    if (validateWIF(masterPassword.trim())) {
      setError(
        'You entered a private WIF key instead of a Master Password. Please use "Import with Private Key" or enter your Master Password.',
      );
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const validatedKeys = await validateKey(username.toLowerCase(), masterPassword);

      if (!validatedKeys || Object.keys(validatedKeys).length === 0) {
        setError('Invalid password. The master password does not match this account.');
        setIsLoading(false);
        return;
      }

      const mk = getMasterKey();
      if (!mk) {
        setError('Session expired. Please restart the app and try again.');
        setIsLoading(false);
        return;
      }

      const privateKeys: Record<string, string> = {};
      if (validatedKeys.posting) {
        privateKeys.posting = validatedKeys.posting;
      }
      if (validatedKeys.active) {
        privateKeys.active = validatedKeys.active;
      }
      if (validatedKeys.memo) {
        privateKeys.memo = validatedKeys.memo;
      }
      if (validatedKeys.owner) {
        privateKeys.owner = validatedKeys.owner;
      }

      const accountData = {
        name: username.toLowerCase(),
        keys: privateKeys,
      };

      dispatch(addAccount(accountData, mk));

      (['posting', 'active', 'memo', 'owner'] as const).forEach(keyType => {
        if (Reflect.get(privateKeys, keyType)) {
          updateDecryptedKey(username.toLowerCase(), keyType, Reflect.get(privateKeys, keyType));
        }
      });
      void dispatch(setActiveAccount(username.toLowerCase()));
      void dispatch(setAuth({isUnlocked: true, hasAccounts: true}));

      setMasterPassword('');
      setUsername('');

      const keyCount = Object.keys(privateKeys).length;
      const keyTypes = Object.keys(privateKeys)
        .map(k => k.toUpperCase())
        .join(', ');

      const confirmed = await showConfirm({
        title: 'Success!',
        message: `@${username.toLowerCase()} has been added successfully!\n\nImported keys: ${keyTypes}\n\nYou can now use all ${String(keyCount)} key(s) for transactions.`,
        variant: 'success',
        confirmLabel: 'Get Started',
        showCancel: false,
      });
      if (confirmed) {
        try {
          navigation.navigate('Wallet');
        } catch {
          // RootNavigator handles transition when onboarding from AuthStack
        }
      }
    } catch (err: unknown) {
      Logger.error('Error adding account', err);
      setError((err as Error).message || 'Failed to add account. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  // Key info for display
  const keyInfo = [
    {icon: 'chatbubble-outline', label: 'Posting', desc: 'Vote, comment, follow'},
    {icon: 'wallet-outline', label: 'Active', desc: 'Transfers, power ups'},
    {icon: 'lock-closed-outline', label: 'Memo', desc: 'Private messages'},
    {icon: 'shield-outline', label: 'Owner', desc: 'Change keys, recover account'},
  ];

  return (
    <KeyboardAwareScreen
      backgroundColor={theme.background}
      includeTop={false}
      includeBottom={true}
      header={
        <Header
          title="Master Password"
          onBack={() => {
            navigation.goBack();
          }}
        />
      }
      footer={
        !isKeyboardVisible ? (
          <Button
            title={isLoading ? 'Importing...' : 'Import Account'}
            onPress={() => {
              void handleAddAccount();
            }}
            disabled={!username.trim() || !masterPassword.trim() || isLoading}
            loading={isLoading}
            leftIcon="download-outline"
          />
        ) : null
      }
      contentContainerStyle={styles.scrollContent}>
      {/* Hero Icon */}
      <View style={styles.heroSection}>
        <View style={[styles.heroIconContainer, {backgroundColor: `${theme.primary}15`}]}>
          <Icon name="key" size="xl" color="primary" />
        </View>
      </View>

      {/* Header */}
      <View style={styles.headerSection}>
        <Text variant="h3" style={styles.title}>
          Import with Master Password
        </Text>
        <Text variant="bodySmall" color="secondary">
          All keys will be derived automatically
        </Text>
      </View>

      {/* Form */}
      <View style={styles.form}>
        <Input
          label="Username"
          placeholder="Enter your username"
          value={username}
          onChangeText={handleUsernameChange}
          autoCapitalize="none"
          autoCorrect={false}
          leftIcon="at"
          returnKeyType="next"
        />

        <Input
          label="Master Password"
          placeholder="Enter your master password"
          value={masterPassword}
          onChangeText={handlePasswordChange}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          rightIcon={showPassword ? 'eye-off-outline' : 'eye-outline'}
          onRightIconPress={() => {
            setShowPassword(!showPassword);
          }}
          returnKeyType="done"
          onSubmitEditing={() => {
            void handleAddAccount();
          }}
        />

        {/* Error Display */}
        {error && (
          <View
            style={[
              styles.alertCard,
              {borderColor: Colors.error, backgroundColor: `${Colors.error}10`},
            ]}>
            <Icon name="alert-circle-outline" size="sm" color="error" />
            <Text variant="bodySmall" style={{color: Colors.error, flex: 1}}>
              {error}
            </Text>
          </View>
        )}
      </View>

      {/* Collapsible Key Info */}
      <TouchableOpacity
        hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
        accessibilityRole="button"
        style={[
          styles.infoToggle,
          {backgroundColor: theme.surface, borderColor: theme.borderSubtle},
        ]}
        onPress={() => {
          setShowKeyInfo(!showKeyInfo);
        }}
        activeOpacity={0.7}>
        <View style={styles.infoToggleLeft}>
          <Icon name="help-circle-outline" size="sm" color="primary" />
          <Text variant="label" color="secondary">
            What gets imported?
          </Text>
        </View>
        <Icon name={showKeyInfo ? 'chevron-up' : 'chevron-down'} size="sm" color="tertiary" />
      </TouchableOpacity>

      {showKeyInfo && (
        <View
          style={[
            styles.keyInfoCard,
            {backgroundColor: theme.surface, borderColor: theme.borderSubtle},
          ]}>
          {keyInfo.map(item => (
            <View key={item.label} style={styles.keyInfoRow}>
              <View style={[styles.keyIconBadge, {backgroundColor: `${theme.primary}15`}]}>
                <Icon name={item.icon as never} size="xs" color="primary" />
              </View>
              <View style={styles.keyInfoText}>
                <Text variant="bodySmall" weight="semiBold">
                  {item.label}
                </Text>
                <Text variant="caption" color="tertiary">
                  {item.desc}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Security Notice */}
      <View
        style={[
          styles.securityNotice,
          {backgroundColor: `${theme.primary}08`, borderColor: `${theme.primary}30`},
        ]}>
        <Icon name="shield-checkmark" size="sm" customColor={theme.primary} />
        <Text variant="caption" color="secondary" style={styles.securityText}>
          Your master password is never stored. Keys are encrypted locally.
        </Text>
      </View>
    </KeyboardAwareScreen>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  heroIconContainer: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    marginBottom: 2,
    textAlign: 'center',
  },
  form: {
    marginBottom: Spacing.sm,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm,
    gap: Spacing.xs,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  infoToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.xs,
  },
  infoToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  keyInfoCard: {
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  keyInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  keyIconBadge: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyInfoText: {
    flex: 1,
  },
  securityNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    gap: Spacing.xs,
  },
  securityText: {
    flex: 1,
  },
});

export default AddAccountByMasterScreen;
