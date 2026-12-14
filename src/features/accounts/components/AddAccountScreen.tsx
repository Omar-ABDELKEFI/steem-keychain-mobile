/**
 * AddAccountScreen
 *
 * Entry point for adding a new Steem account.
 * Displays multiple import methods for the user to choose from.
 * Optimized for dark theme with enhanced text contrast.
 */

import React, {useCallback, useEffect, useMemo, useRef} from 'react';
import {View, StyleSheet, ScrollView} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation, useRoute, NavigationProp, RouteProp} from '@react-navigation/native';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

import {useTheme} from '@/shared/context/theme.context';
import {useNetwork} from '@/shared/context/NetworkContext';
import {useDialog} from '@/shared/context/dialog.context';
import {useAppDispatch} from '@/shared/hooks/redux';
import {MainStackParamList} from '@/navigators/types';
import {Spacing, BorderRadius} from '@/shared/styles/theme';
import {FeatureFlags, isFeatureEnabled} from '@/config/featureFlags.config';
import {importAccountFromPayload, parseAccountImportPayload} from '../utils/accountImport.utils';

// UI Components
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';
import Card from '@/shared/components/Card';
import Icon from '@/shared/components/Icon';
import type {IoniconsName} from '@/shared/styles/theme/icons';

// Import method configuration
interface ImportMethod {
  id: string;
  icon: IoniconsName;
  title: string;
  description: string;
  route: string;
  recommended?: boolean;
  featureFlag?: FeatureFlags;
}

const ALL_IMPORT_METHODS: ImportMethod[] = [
  {
    id: 'privateKey',
    icon: 'key-outline',
    title: 'Private Key',
    description: 'Import one key at a time. Best for managing specific permissions.',
    route: 'AddAccountByKey',
    recommended: true,
    featureFlag: FeatureFlags.ACCOUNT_IMPORT_KEY,
  },
  {
    id: 'masterPassword',
    icon: 'lock-closed-outline',
    title: 'Master Password',
    description: 'Import all keys at once using your account creation password.',
    route: 'AddAccountByMaster',
    featureFlag: FeatureFlags.MASTER_PASSWORD_IMPORT,
  },
  {
    id: 'scanQR',
    icon: 'scan-outline',
    title: 'Scan QR Code',
    description: 'Quickly import from Steem Keychain browser extension.',
    route: 'ScanQR',
    featureFlag: FeatureFlags.QR_CODE_IMPORT,
  },
];

const AddAccountScreen: React.FC = () => {
  useScreenshotProtection();
  const {theme} = useTheme();
  const navigation = useNavigation<NavigationProp<Record<string, unknown>>>();
  const route = useRoute<RouteProp<MainStackParamList, 'AddAccount'>>();
  const {isConnected} = useNetwork();
  const {showConfirm} = useDialog();
  const dispatch = useAppDispatch();
  const importData = route.params?.importData;
  const handledImportRef = useRef<Record<string, unknown> | undefined>(undefined);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!importData || handledImportRef.current === importData) {
      return;
    }
    handledImportRef.current = importData;

    const handleDeepLinkImport = async () => {
      const parsed = parseAccountImportPayload(importData);
      if (!parsed.ok) {
        await showConfirm({
          title: 'Invalid Account Link',
          message:
            parsed.reason === 'no_private_keys'
              ? 'No valid private keys found in this import link.'
              : 'This import link does not contain valid Steem account credentials.',
          variant: 'danger',
          confirmLabel: 'OK',
          showCancel: false,
        });
        return;
      }

      const keyTypes = Object.keys(parsed.payload.keys);
      const shouldImport = await showConfirm({
        title: 'Import Account',
        message: `Import account @${parsed.payload.name} (${keyTypes.join(', ')} key${
          keyTypes.length > 1 ? 's' : ''
        })? Keys will be verified against the Steem blockchain before saving.`,
        variant: 'warning',
        confirmLabel: 'Import',
        cancelLabel: 'Cancel',
      });

      if (!shouldImport || !isMountedRef.current) {
        return;
      }

      await importAccountFromPayload({
        rawPayload: parsed.payload,
        isConnected,
        showConfirm,
        dispatch,
        navigation,
        sourceLabel: 'import link',
        invalidFormatTitle: 'Invalid Account Link',
        invalidFormatMessage: 'This import link does not contain valid Steem account credentials.',
      });
    };

    void handleDeepLinkImport();
  }, [importData, isConnected, showConfirm, dispatch, navigation]);

  // Filter import methods based on feature flags

  const IMPORT_METHODS = useMemo(() => {
    return ALL_IMPORT_METHODS.filter(method => {
      // If no feature flag specified, always show
      if (!method.featureFlag) {
        return true;
      }
      // Otherwise check if the feature is enabled
      return isFeatureEnabled(method.featureFlag);
    });
  }, []);

  // Handle method selection
  const handleMethodPress = useCallback(
    (route: string) => {
      navigation.navigate(route);
    },
    [navigation],
  );

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: theme.background}]}
      edges={['left', 'right']}>
      <Header
        title="Add Account"
        showBack
        onBack={() => {
          if (navigation.canGoBack()) {
            navigation.goBack();
          } else {
            navigation.navigate('Wallet');
          }
        }}
      />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Title Section */}
        <View style={styles.titleSection}>
          <Text variant="h2" style={styles.title}>
            Import Your Account
          </Text>
          <Text variant="bodyLarge" color="secondary" style={styles.subtitle}>
            Choose how you'd like to add your Steem account to Keychain.
          </Text>
        </View>

        {/* Import Methods */}
        <View style={styles.methods}>
          {IMPORT_METHODS.map(method => (
            <Card
              key={method.id}
              variant="outlined"
              padding="none"
              onPress={() => {
                handleMethodPress(method.route);
              }}
              style={styles.methodCard}
              accessibilityLabel={`Import using ${method.title}`}
              accessibilityHint={method.description}>
              <View style={styles.methodContent}>
                {/* Icon Container */}
                <View style={[styles.iconContainer, {backgroundColor: theme.accentMuted}]}>
                  <Icon name={method.icon} customSize={24} customColor={theme.primary} />
                </View>

                {/* Text Content */}
                <View style={styles.textContent}>
                  <View style={styles.titleRow}>
                    <Text variant="label" weight="semiBold" style={styles.methodTitle}>
                      {method.title}
                    </Text>
                    {method.recommended && (
                      <View style={[styles.recommendedBadge, {backgroundColor: theme.accentMuted}]}>
                        <Text
                          variant="captionSmall"
                          weight="semiBold"
                          style={[styles.recommendedText, {color: theme.primary}]}>
                          Recommended
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text variant="body" color="secondary" style={styles.methodDescription}>
                    {method.description}
                  </Text>
                </View>

                {/* Arrow */}
                <Icon name="chevron-forward" customSize={20} customColor={theme.textTertiary} />
              </View>
            </Card>
          ))}
        </View>

        {/* Security Info */}
        <View
          style={[
            styles.securityInfo,
            {backgroundColor: theme.surface, borderColor: theme.borderSubtle},
          ]}>
          <Icon name="shield-checkmark-outline" customSize={22} customColor={theme.primary} />
          <View style={styles.securityTextContainer}>
            <Text variant="label" weight="semiBold" style={styles.securityTitle}>
              Bank-Grade Security
            </Text>
            <Text variant="body" color="secondary" style={styles.securityText}>
              Your keys are encrypted with AES-256 and stored securely on your device. They never
              leave your phone and are never sent to any server.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  titleSection: {
    marginTop: Spacing.xs,
    marginBottom: Spacing.lg,
  },
  title: {
    marginBottom: Spacing.sm,
  },
  subtitle: {
    lineHeight: 24,
  },
  methods: {
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  methodCard: {
    borderRadius: BorderRadius.lg,
  },
  methodContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
  },
  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContent: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: 6,
  },
  methodTitle: {
    // Weight handled by component prop
  },
  recommendedBadge: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 3,
    borderRadius: BorderRadius.sm,
  },
  recommendedText: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  methodDescription: {
    lineHeight: 20,
  },
  securityInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    gap: Spacing.sm,
  },
  securityTextContainer: {
    flex: 1,
  },
  securityTitle: {
    marginBottom: 6,
  },
  securityText: {
    lineHeight: 22,
  },
});

export default AddAccountScreen;
