/**
 * AddAccountByKeyScreen
 *
 * Add a Steem account using a single private key.
 * Validates the key against the blockchain and encrypts it
 * before storing in the Redux state.
 */

import React, {useState, useCallback, useMemo, useEffect} from 'react';
import {View, StyleSheet, Keyboard} from 'react-native';
import {useNavigation, NavigationProp} from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';

import {useTheme} from '@/shared/context/theme.context';
import {useDialog} from '@/shared/context/dialog.context';
import {useAppDispatch} from '@/shared/hooks/redux';
import {validateWIF, getMatchingKeyRoles, KeyType} from '@/utils/keyValidation.utils';
import {SteemClient} from '@/services/steem/SteemClient';
import {addAccount} from '@/features/accounts/store/accounts.actions';
import {setActiveAccount} from '@/features/accounts/store/activeAccount.actions';
import {setAuth} from '@/features/auth/store/auth.actions';
import {getMasterKey, updateDecryptedKey} from '@/services/crypto/mk.utils';
import {Spacing, Colors} from '@/shared/styles/theme';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

// UI Components
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';
import Input from '@/shared/components/Input';
import Button from '@/shared/components/Button';
import Card from '@/shared/components/Card';
import Badge from '@/shared/components/Badge';
import Icon from '@/shared/components/Icon';
import KeyboardAwareScreen from '@/shared/components/KeyboardAwareScreen';

// Key type configuration
const KEY_TYPES: {type: KeyType; label: string; description: string; color: string}[] = [
  {
    type: 'posting',
    label: 'Posting',
    description: 'Social actions (vote, comment, follow)',
    color: Colors.info,
  },
  {
    type: 'active',
    label: 'Active',
    description: 'Wallet operations (transfer, power up)',
    color: Colors.warning,
  },
  {
    type: 'memo',
    label: 'Memo',
    description: 'Encrypt/decrypt private memos',
    color: Colors.secondary,
  },
  {
    type: 'owner',
    label: 'Owner',
    description: 'Account recovery (keep offline)',
    color: Colors.error,
  },
];

const AddAccountByKeyScreen: React.FC = () => {
  useScreenshotProtection();
  const {theme} = useTheme();
  const {showConfirm} = useDialog();
  const navigation = useNavigation<NavigationProp<Record<string, unknown>>>();
  const dispatch = useAppDispatch();

  // Form state
  const [username, setUsername] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [detectedKeyType, setDetectedKeyType] = useState<KeyType | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  // Validate form
  const isFormValid = useMemo(() => {
    return username.trim().length > 0 && privateKey.trim().length > 0;
  }, [username, privateKey]);

  // Handle username change
  const handleUsernameChange = useCallback((text: string) => {
    // Remove @ symbol and non-alphanumeric characters except . and -
    const cleaned = text
      .replace('@', '')
      .toLowerCase()
      .replace(/[^a-z0-9.-]/g, '');
    setUsername(cleaned);
    setError(null);
    setDetectedKeyType(null);
  }, []);

  // Handle key change
  const handleKeyChange = useCallback((text: string) => {
    const trimmed = text.trim();
    setPrivateKey(trimmed);
    setError(null);
    setDetectedKeyType(null);

    // Basic WIF validation feedback
    if (trimmed && !validateWIF(trimmed)) {
      setError('Invalid key format. Private keys start with 5 and are 51 characters.');
    }
  }, []);

  // Handle QR scan
  const handleScanQR = useCallback(() => {
    navigation.navigate('ScanQR', {
      onScan: (data: string) => {
        handleKeyChange(data);
      },
    });
  }, [navigation, handleKeyChange]);

  // Add account
  const handleAddAccount = useCallback(async () => {
    // Validate inputs
    if (!username.trim()) {
      setError('Please enter a username.');
      return;
    }

    if (!privateKey.trim()) {
      setError('Please enter a private key.');
      return;
    }

    if (!validateWIF(privateKey)) {
      setError('Invalid key format. Private keys start with 5 and are 51 characters long.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Fetch account from blockchain
      const account = await SteemClient.getInstance().getAccount(username.toLowerCase());

      if (!account) {
        setError(`Account @${username} was not found on Steem. Please verify the username.`);
        setIsLoading(false);
        return;
      }

      // Detect matching key roles by matching public keys
      const matchingRoles = getMatchingKeyRoles(privateKey, account);

      if (matchingRoles.length === 0) {
        setError(
          `This key doesn't match any authority on @${username}. Please verify the key is correct.`,
        );
        setIsLoading(false);
        return;
      }

      const primaryRole = matchingRoles[0];
      setDetectedKeyType(primaryRole);

      // Get master key for encryption
      const mk = getMasterKey();
      if (!mk) {
        setError('Session expired. Please restart the app and try again.');
        setIsLoading(false);
        return;
      }

      // Add account with all matching roles for this key
      const keysObj: Partial<Record<KeyType, string>> = {};
      for (const role of matchingRoles) {
        // eslint-disable-next-line security/detect-object-injection -- role is strictly typed KeyType, not user input
        keysObj[role] = privateKey;
      }

      const accountData = {
        name: account.name,
        keys: keysObj,
      };

      dispatch(addAccount(accountData, mk));

      // Update decrypted keys cache BEFORE setting active account
      // so keys are available immediately when the active account is set
      for (const role of matchingRoles) {
        updateDecryptedKey(account.name, role, privateKey);
      }

      void dispatch(setActiveAccount(account.name));
      dispatch(setAuth({isUnlocked: true, hasAccounts: true}));

      // Clear sensitive data
      setPrivateKey('');
      setUsername('');
      void Clipboard.setStringAsync('');

      // Show success message
      const confirmed = await showConfirm({
        title: 'Success!',
        message: `@${account.name} has been added successfully!\n\nKey type: ${primaryRole.toUpperCase()}\n\nYou can now use all features that require the ${primaryRole} key.`,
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
      const errorMessage = (err as Error)?.message || 'Unknown error';
      if (errorMessage.includes('network') || errorMessage.includes('fetch')) {
        setError('Network error. Please check your internet connection and try again.');
      } else {
        setError('Failed to verify account. Please try again later.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [username, privateKey, dispatch, showConfirm, navigation]);

  return (
    <KeyboardAwareScreen
      backgroundColor={theme.background}
      includeTop={false}
      includeBottom={true}
      header={<Header title="Add Account" showBack />}
      footer={
        !isKeyboardVisible ? (
          <Button
            title={isLoading ? 'Verifying...' : 'Add Account'}
            onPress={() => {
              void handleAddAccount();
            }}
            loading={isLoading}
            disabled={!isFormValid || isLoading}
            fullWidth
            leftIcon={isLoading ? undefined : 'add-circle-outline'}
          />
        ) : null
      }>
      {/* Title Section */}
      <View style={styles.titleSection}>
        <Text variant="h2" style={styles.title}>
          Import with Private Key
        </Text>
        <Text variant="bodyLarge" color="secondary" style={styles.subtitle}>
          Enter your Steem username and one of your private keys to get started.
        </Text>
      </View>

      {/* Form */}
      <View style={styles.form}>
        {/* Username Input */}
        <Input
          label="Username"
          placeholder="username"
          value={username}
          onChangeText={handleUsernameChange}
          leftIcon="person-outline"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          helper="Enter your Steem username without the @ symbol"
          returnKeyType="next"
        />

        {/* Private Key Input */}
        <Input
          label="Private Key"
          placeholder="5..."
          value={privateKey}
          onChangeText={handleKeyChange}
          leftIcon="key-outline"
          rightIcon="scan-outline"
          onRightIconPress={handleScanQR}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          helper={!error ? 'Your private key will be encrypted and stored securely' : undefined}
          error={error || undefined}
          returnKeyType="done"
          onSubmitEditing={() => {
            void handleAddAccount();
          }}
        />

        {/* Detected Key Type Badge */}
        {detectedKeyType && (
          <View style={styles.detectedKeyContainer}>
            <Badge label={`${detectedKeyType.toUpperCase()} Key Detected`} variant="success" />
          </View>
        )}
        {/* Spacer to allow scrolling above keyboard */}
        <View style={{height: Spacing.sm}} />
      </View>

      {/* Key Types Info Card */}
      <Card variant="outlined" style={styles.infoCard}>
        <View style={styles.infoHeader}>
          <Icon name="information-circle-outline" customSize={20} customColor={theme.primary} />
          <Text variant="label" style={styles.infoTitle}>
            Key Types Explained
          </Text>
        </View>
        <View style={styles.keyTypesList}>
          {KEY_TYPES.map(keyType => (
            <View key={keyType.type} style={styles.keyTypeItem}>
              <View style={[styles.keyTypeDot, {backgroundColor: keyType.color}]} />
              <View style={styles.keyTypeContent}>
                <Text variant="label" style={styles.keyTypeLabel}>
                  {keyType.label}
                </Text>
                <Text variant="caption" color="secondary">
                  {keyType.description}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Card>

      {/* Security Note */}
      <View style={styles.securityNote}>
        <Icon name="shield-checkmark-outline" customSize={16} customColor={theme.primary} />
        <Text variant="caption" color="secondary" style={styles.securityText}>
          Your keys are encrypted with your master password and stored securely on your device. They
          never leave your phone.
        </Text>
      </View>
    </KeyboardAwareScreen>
  );
};

const styles = StyleSheet.create({
  titleSection: {
    marginBottom: Spacing.sm,
  },
  title: {
    marginBottom: Spacing.xs,
  },
  subtitle: {
    lineHeight: 22,
  },
  form: {
    marginBottom: Spacing.sm,
  },
  detectedKeyContainer: {
    alignItems: 'flex-start',
  },
  infoCard: {
    marginBottom: Spacing.sm,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  infoTitle: {
    marginLeft: Spacing.xs,
  },
  keyTypesList: {
    gap: Spacing.sm,
  },
  keyTypeItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  keyTypeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 5,
    marginRight: Spacing.sm,
  },
  keyTypeContent: {
    flex: 1,
  },
  keyTypeLabel: {
    marginBottom: 3,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  securityText: {
    flex: 1,
    lineHeight: 20,
  },
});

export default AddAccountByKeyScreen;
