/**
 * NotificationsScreen
 *
 * Unified notification center with clear separation between:
 * 1. ACTIVITY (Social): Votes, replies, mentions, follows, resteems
 *    - Supports read/unread status
 *    - Can be bulk marked as read
 *
 * 2. TRANSACTIONS (Wallet): Transfers, power ops, delegations, savings
 *    - Financial ledger - permanent records
 *    - NO read/unread concept - never "dismissed"
 */

import React, {useState, useCallback} from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import {SafeAreaView} from 'react-native-safe-area-context';
import Header from '@/shared/components/Header';
import {useAppSelector} from '@/shared/hooks/redux';
import {hasDecryptedKey} from '@/services/crypto/mk.utils';
import ActivityList from '@/features/notifications/components/ActivityList';
import TransactionHistory from '@/features/wallet/components/TransactionHistory';

type TabType = 'activity' | 'transactions';

const NotificationsScreen: React.FC = () => {
  const {theme} = useTheme();
  const navigation =
    useNavigation<import('@react-navigation/native').NavigationProp<Record<string, unknown>>>();
  const activeAccount = useAppSelector(state => state.activeAccount);
  const accounts = useAppSelector(state => state.accounts);

  const [activeTab, setActiveTab] = useState<TabType>('activity');
  const [unreadCount, setUnreadCount] = useState(0);

  const handleTabChange = useCallback((tab: TabType) => {
    setActiveTab(tab);
  }, []);

  const handleUnreadCountChange = useCallback((count: number) => {
    setUnreadCount(count);
  }, []);

  const accountName = activeAccount?.name;
  const hasPostingKey = Boolean(
    accountName &&
    (hasDecryptedKey(accountName, 'posting') ||
      accounts?.some(acc => acc.name === accountName && Boolean(acc.keys?.posting))),
  );
  const postingKey = hasPostingKey ? 'available' : null;

  // No account state
  if (!accountName) {
    return (
      <View style={[styles.container, {backgroundColor: theme.background}]}>
        <Header title="Notifications" />
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconContainer, {backgroundColor: theme.card}]}>
            <Ionicons name="person-outline" size={48} color={theme.textTertiary} />
          </View>
          <Text style={[styles.emptyTitle, {color: theme.text}]}>No Account</Text>
          <Text style={[styles.emptyText, {color: theme.textSecondary}]}>
            Add an account to view notifications
          </Text>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.container, {backgroundColor: theme.background}]}>
      <Header
        title="Notifications"
        rightIcon="settings-outline"
        onRightPress={() => {
          navigation.navigate('NotificationSettings');
        }}
      />

      {/* Tab Bar - No animation, indicator under active tab */}
      <View style={[styles.tabBar, {borderBottomColor: theme.border}]}>
        {/* Activity Tab */}
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={styles.tab}
          onPress={() => {
            handleTabChange('activity');
          }}>
          <View style={styles.tabContent}>
            <Ionicons
              name="notifications-outline"
              size={18}
              color={activeTab === 'activity' ? theme.primary : theme.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                {color: activeTab === 'activity' ? theme.primary : theme.textSecondary},
              ]}>
              Activity
            </Text>
            {unreadCount > 0 && (
              <View style={[styles.badge, {backgroundColor: theme.primary}]}>
                <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
              </View>
            )}
          </View>
          {/* Static indicator - only show when active */}
          {activeTab === 'activity' && (
            <View style={[styles.tabIndicator, {backgroundColor: theme.primary}]} />
          )}
        </TouchableOpacity>

        {/* Transactions Tab */}
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={styles.tab}
          onPress={() => {
            handleTabChange('transactions');
          }}>
          <View style={styles.tabContent}>
            <Ionicons
              name="wallet-outline"
              size={18}
              color={activeTab === 'transactions' ? theme.primary : theme.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                {color: activeTab === 'transactions' ? theme.primary : theme.textSecondary},
              ]}>
              Transactions
            </Text>
          </View>
          {/* Static indicator - only show when active */}
          {activeTab === 'transactions' && (
            <View style={[styles.tabIndicator, {backgroundColor: theme.primary}]} />
          )}
        </TouchableOpacity>
      </View>

      {/* Tab Info Banner */}
      <View style={[styles.infoBanner, {backgroundColor: theme.card}]}>
        <Ionicons
          name={
            activeTab === 'activity' ? 'information-circle-outline' : 'shield-checkmark-outline'
          }
          size={16}
          color={theme.textSecondary}
        />
        <Text style={[styles.infoText, {color: theme.textSecondary}]}>
          {activeTab === 'activity'
            ? 'Social notifications can be marked as read'
            : 'Financial records are permanent'}
        </Text>
      </View>

      {/* Content */}
      <View style={styles.content}>
        {activeTab === 'activity' ? (
          <ActivityList
            accountName={accountName}
            postingKey={postingKey}
            theme={theme}
            onUnreadCountChange={handleUnreadCountChange}
          />
        ) : (
          <TransactionHistory accountName={accountName} theme={theme} />
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tab: {
    flex: 1,
    paddingTop: 14,
    paddingBottom: 10,
    alignItems: 'center',
  },
  tabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabText: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    marginLeft: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontFamily: 'Inter-SemiBold',
    fontSize: 10,
  },
  tabIndicator: {
    height: 3,
    borderRadius: 1.5,
    marginTop: 10,
    width: '60%',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  infoText: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
  },
  content: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 20,
    marginBottom: 8,
  },
  emptyText: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
});

export default NotificationsScreen;
