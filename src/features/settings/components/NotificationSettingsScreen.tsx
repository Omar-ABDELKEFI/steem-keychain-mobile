/**
 * NotificationSettingsScreen
 *
 * Screen for managing notification preferences.
 * Allows users to enable/disable different types of blockchain activity alerts.
 */

import React, {useState, useCallback} from 'react';
import {View, Text, StyleSheet, ScrollView, Switch, ActivityIndicator, Alert} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import Header from '@/shared/components/Header';
import {usePushNotifications} from '@/shared/hooks/usePushNotifications';

interface NotificationItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  title: string;
  description: string;
  value: boolean;
  onToggle: (value: boolean) => void;
  disabled?: boolean;
  theme: ReturnType<typeof useTheme>['theme'];
}

const NotificationItem: React.FC<NotificationItemProps> = ({
  icon,
  iconColor,
  title,
  description,
  value,
  onToggle,
  disabled,
  theme,
}) => (
  <View style={[styles.settingRow, {backgroundColor: theme.card}]}>
    <View style={styles.settingInfo}>
      <View style={[styles.iconContainer, {backgroundColor: `${iconColor}20`}]}>
        <Ionicons name={icon} size={20} color={iconColor} />
      </View>
      <View style={styles.settingText}>
        <Text style={[styles.settingLabel, {color: theme.text}]}>{title}</Text>
        <Text style={[styles.settingDescription, {color: theme.textSecondary}]}>{description}</Text>
      </View>
    </View>
    <Switch
      value={value}
      onValueChange={onToggle}
      trackColor={{false: theme.border, true: theme.primary}}
      thumbColor="#FFFFFF"
      disabled={disabled}
    />
  </View>
);

const NotificationSettingsScreen: React.FC = () => {
  const {theme} = useTheme();
  const {isRegistered, isLoading, preferences, updatePreferences, register, unregister} =
    usePushNotifications();

  const [saving, setSaving] = useState(false);

  /**
   * Handle preference toggle
   */
  const handleToggle = useCallback(
    async (key: keyof typeof preferences, value: boolean) => {
      setSaving(true);
      try {
        const ok = await updatePreferences({[key]: value});
        if (!ok) {
          Alert.alert('Error', 'Failed to update notification preference.');
        }
      } finally {
        setSaving(false);
      }
    },
    [updatePreferences],
  );

  /**
   * Handle main enable toggle
   */
  const handleEnableToggle = useCallback(async () => {
    setSaving(true);
    try {
      if (preferences.enabled && isRegistered) {
        await unregister();
      } else {
        const ok = await register();
        if (!ok) {
          Alert.alert(
            'Notifications Unavailable',
            'Unable to register push notifications on this device or environment.',
          );
        }
      }
    } finally {
      setSaving(false);
    }
  }, [preferences.enabled, isRegistered, register, unregister]);

  if (isLoading) {
    return (
      <SafeAreaView
        edges={['bottom']}
        style={[styles.container, {backgroundColor: theme.background}]}>
        <Header title="Notifications" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, {color: theme.textSecondary}]}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isEnabled = isRegistered && preferences.enabled;

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.container, {backgroundColor: theme.background}]}>
      <Header title="Notifications" />

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        {/* Main Toggle Section */}
        <View style={styles.section}>
          <View style={[styles.mainToggleCard, {backgroundColor: theme.card}]}>
            <View style={styles.mainToggleContent}>
              <View style={[styles.mainIconContainer, {backgroundColor: `${theme.primary}20`}]}>
                <Ionicons
                  name={isEnabled ? 'notifications' : 'notifications-outline'}
                  size={28}
                  color={theme.primary}
                />
              </View>
              <View style={styles.mainToggleText}>
                <Text style={[styles.mainToggleTitle, {color: theme.text}]}>
                  Enable Notifications
                </Text>
                <Text style={[styles.mainToggleDescription, {color: theme.textSecondary}]}>
                  Get alerts even when the app is closed
                </Text>
              </View>
            </View>
            <Switch
              value={isEnabled}
              onValueChange={handleEnableToggle}
              trackColor={{false: theme.border, true: theme.primary}}
              thumbColor="#FFFFFF"
              disabled={saving}
            />
          </View>
        </View>

        {isEnabled ? (
          <>
            {/* Activity Alerts Section */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>
                ACTIVITY ALERTS
              </Text>

              <NotificationItem
                icon="wallet-outline"
                iconColor="#00D4AA"
                title="Transfers"
                description="Receive STEEM or SBD payments"
                value={preferences.transfers}
                onToggle={value => {
                  void handleToggle('transfers', value);
                }}
                disabled={saving}
                theme={theme}
              />

              <NotificationItem
                icon="heart-outline"
                iconColor="#EF4444"
                title="Votes"
                description="Upvotes on your posts and comments"
                value={preferences.votes}
                onToggle={value => {
                  void handleToggle('votes', value);
                }}
                disabled={saving}
                theme={theme}
              />

              <NotificationItem
                icon="chatbubble-outline"
                iconColor="#3B82F6"
                title="Replies"
                description="Comments on your posts"
                value={preferences.replies}
                onToggle={value => {
                  void handleToggle('replies', value);
                }}
                disabled={saving}
                theme={theme}
              />

              <NotificationItem
                icon="at-outline"
                iconColor="#F59E0B"
                title="Mentions"
                description="When someone tags you"
                value={preferences.mentions}
                onToggle={value => {
                  void handleToggle('mentions', value);
                }}
                disabled={saving}
                theme={theme}
              />

              <NotificationItem
                icon="person-add-outline"
                iconColor="#8B5CF6"
                title="New Followers"
                description="When someone follows you"
                value={preferences.follows}
                onToggle={value => {
                  void handleToggle('follows', value);
                }}
                disabled={saving}
                theme={theme}
              />

              <NotificationItem
                icon="repeat-outline"
                iconColor="#06B6D4"
                title="Resteems"
                description="When your content is shared"
                value={preferences.resteems}
                onToggle={value => {
                  void handleToggle('resteems', value);
                }}
                disabled={saving}
                theme={theme}
              />
            </View>

            {/* Info Card */}
            <View style={[styles.infoCard, {backgroundColor: theme.card}]}>
              <Ionicons name="shield-checkmark-outline" size={20} color={theme.textSecondary} />
              <Text style={[styles.infoText, {color: theme.textSecondary}]}>
                Your device is registered securely. Notifications are processed by Steem Keychain
                servers and delivered through Apple's notification service.
              </Text>
            </View>
          </>
        ) : (
          /* Disabled State */
          <View style={styles.disabledContainer}>
            <View style={[styles.disabledIconContainer, {backgroundColor: theme.card}]}>
              <Ionicons name="notifications-off-outline" size={48} color={theme.textTertiary} />
            </View>
            <Text style={[styles.disabledTitle, {color: theme.text}]}>Notifications Disabled</Text>
            <Text style={[styles.disabledText, {color: theme.textSecondary}]}>
              Enable notifications to receive alerts for transfers, votes, replies, and more even
              when the app is closed.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    marginTop: 12,
  },

  content: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  mainToggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    padding: 16,
  },
  mainToggleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 16,
  },
  mainIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mainToggleText: {
    marginLeft: 12,
    flex: 1,
  },
  mainToggleTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
  mainToggleDescription: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    marginTop: 2,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingText: {
    marginLeft: 12,
    flex: 1,
  },
  settingLabel: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
  },
  settingDescription: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  infoCard: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 16,
    margin: 16,
    marginTop: 8,
  },
  infoText: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginLeft: 12,
    flex: 1,
    lineHeight: 18,
  },
  disabledContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingTop: 64,
  },
  disabledIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  disabledTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 20,
    marginBottom: 8,
  },
  disabledText: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  devDescription: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  devButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  devButtonSpacing: {
    marginTop: 10,
  },
  devButtonText: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    marginLeft: 8,
  },
});

export default NotificationSettingsScreen;
