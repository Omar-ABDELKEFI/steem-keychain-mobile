/**
 * FeatureGate Component
 *
 * Conditionally renders children based on feature flag status.
 * Shows a fallback (e.g., Coming Soon) when feature is disabled.
 */

import React from 'react';
import {View, Text, StyleSheet, StyleProp, ViewStyle} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import {
  FeatureFlags,
  isFeatureEnabled,
  CURRENT_RELEASE,
  featureMetadata,
} from '@/config/featureFlags.config';

interface FeatureGateProps {
  /** Feature flag to check */
  feature: FeatureFlags;
  /** Content to render when feature is enabled */
  children: React.ReactNode;
  /** Custom fallback when feature is disabled (optional) */
  fallback?: React.ReactNode;
  /** Hide completely when disabled (no fallback shown) */
  hideWhenDisabled?: boolean;
  /** Feature name to display in the default fallback */
  featureName?: string;
}

/**
 * FeatureGate - Wrap components to enable/disable based on feature flags
 *
 * @example
 * ```tsx
 * // Show coming soon banner when disabled
 * <FeatureGate feature={FeatureFlags.TRANSFER_STEEM} featureName="Send Tokens">
 *   <TransferScreen />
 * </FeatureGate>
 *
 * // Completely hide when disabled
 * <FeatureGate feature={FeatureFlags.BROWSER_SCREEN} hideWhenDisabled>
 *   <BrowserTab />
 * </FeatureGate>
 *
 * // Custom fallback
 * <FeatureGate feature={FeatureFlags.NOTIFICATIONS_SCREEN} fallback={<DisabledBadge />}>
 *   <NotificationBell count={5} />
 * </FeatureGate>
 * ```
 */
const FeatureGate: React.FC<FeatureGateProps> = ({
  feature,
  children,
  fallback,
  hideWhenDisabled,
  featureName,
}) => {
  const {theme} = useTheme();
  const isEnabled = isFeatureEnabled(feature);

  if (isEnabled) {
    return <>{children}</>;
  }

  // Hide completely if requested
  if (hideWhenDisabled) {
    return null;
  }

  // Custom fallback provided
  if (fallback) {
    return <>{fallback}</>;
  }

  // Default "Coming Soon" fallback
  const metadata = Reflect.get(featureMetadata, feature);
  const featureRelease = metadata?.release ?? 'Future';
  const phaseName = metadata ? `Phase ${metadata.phase}` : 'Future';

  return (
    <View style={[styles.container, {backgroundColor: theme.card, borderColor: theme.border}]}>
      <View style={[styles.iconContainer, {backgroundColor: theme.accentMuted}]}>
        <Ionicons name="time-outline" size={32} color={theme.primary} />
      </View>
      <Text style={[styles.title, {color: theme.text}]}>
        {featureName || metadata?.name || feature.replace(/_/g, ' ')}
      </Text>
      {__DEV__ ? (
        <>
          <Text style={[styles.subtitle, {color: theme.textSecondary}]}>
            Coming in Release {featureRelease} ({phaseName})
          </Text>
          <Text style={[styles.description, {color: theme.textTertiary}]}>
            This feature is currently disabled for testing.
            {'\n'}You are on Release {CURRENT_RELEASE}.
          </Text>
        </>
      ) : (
        <Text style={[styles.description, {color: theme.textTertiary}]}>
          This feature is not available in the current version.
        </Text>
      )}
    </View>
  );
};

/**
 * FeatureButton - A button that's disabled when feature is off
 */
interface FeatureButtonProps {
  feature: FeatureFlags;
  children: React.ReactNode;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

export const FeatureButton: React.FC<FeatureButtonProps> = ({
  feature,
  children,
  onPress,
  style,
}) => {
  const {theme} = useTheme();
  const isEnabled = isFeatureEnabled(feature);

  if (!isEnabled) {
    return (
      <View style={[style, styles.disabledButton, {backgroundColor: theme.border}]}>
        <View style={styles.disabledContent}>
          {children}
          <View style={styles.lockIcon}>
            <Ionicons name="lock-closed" size={12} color={theme.textSecondary} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={style} onTouchEnd={onPress}>
      {children}
    </View>
  );
};

/**
 * useFeatureGate - Hook version for programmatic checks
 */
export const useFeatureGate = (feature: FeatureFlags) => {
  return {
    isEnabled: isFeatureEnabled(feature),
    gate: <T,>(enabledValue: T, disabledValue: T): T =>
      isFeatureEnabled(feature) ? enabledValue : disabledValue,
  };
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    margin: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 4,
    textTransform: 'capitalize',
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    marginBottom: 12,
  },
  description: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    textAlign: 'center',
    lineHeight: 18,
  },
  disabledButton: {
    opacity: 0.5,
    borderRadius: 12,
  },
  disabledContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lockIcon: {
    marginLeft: 4,
  },
});

export default FeatureGate;
