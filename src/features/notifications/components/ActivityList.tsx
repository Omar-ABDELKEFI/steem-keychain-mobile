/**
 * ActivityList Component
 *
 * Displays social notifications (votes, replies, mentions, follows, resteems).
 * Supports marking all as read via blockchain custom_json.
 *
 * Key Architecture:
 * - These are SOCIAL notifications, NOT financial records
 * - Supports read/unread status
 * - Can be bulk marked as read (persisted on blockchain)
 */

import React, {useState, useEffect, useRef, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {SteemDataService} from '@/services/steem/SteemDataService';
import {
  SdsNotification,
  NotificationType,
  SdsUnreadSummary,
  ACTIVITY_CONFIG,
} from '@/shared/types/sds.interface';
import {broadcastJson} from '@/utils/steemLibs.utils';
import {executeWithKey, hasDecryptedKey} from '@/services/crypto/mk.utils';
import {Logger} from '@/services/logging';

interface ActivityListProps {
  accountName: string;
  postingKey: string | null;
  theme: Record<string, string>;
  onUnreadCountChange?: (count: number) => void;
}

/**
 * Filter tabs for activity types
 */
const FILTER_TABS: {key: NotificationType | 'all'; label: string; icon: string}[] = [
  {key: 'all', label: 'All', icon: 'notifications-outline'},
  {key: 'vote', label: 'Votes', icon: 'heart-outline'},
  {key: 'reply', label: 'Replies', icon: 'chatbubble-outline'},
  {key: 'mention', label: 'Mentions', icon: 'at'},
  {key: 'follow', label: 'Followers', icon: 'people-outline'},
  {key: 'resteem', label: 'Resteems', icon: 'repeat'},
];

const ActivityList: React.FC<ActivityListProps> = ({
  accountName,
  postingKey,
  theme,
  onUnreadCountChange,
}) => {
  const isMountedRef = useRef(true);
  const onUnreadCountChangeRef = useRef(onUnreadCountChange);
  onUnreadCountChangeRef.current = onUnreadCountChange;

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [notifications, setNotifications] = useState<SdsNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAsRead, setMarkingAsRead] = useState(false);
  const [activeFilter, setActiveFilter] = useState<NotificationType | 'all'>('all');
  const [unreadSummary, setUnreadSummary] = useState<SdsUnreadSummary>({
    total: 0,
    follow: 0,
    mention: 0,
    reply: 0,
    resteem: 0,
    vote: 0,
  });

  /**
   * Fetch notifications from SDS API
   */
  const fetchNotifications = useCallback(async () => {
    if (!accountName) {
      return;
    }

    try {
      // Fetch notifications and unread summary in parallel
      const [notifs, summary] = await Promise.all([
        SteemDataService.getNotifications(accountName, 'all', 100),
        SteemDataService.getUnreadSummary(accountName),
      ]);

      if (!isMountedRef.current) {
        return;
      }
      setNotifications(notifs);
      setUnreadSummary(summary);
      onUnreadCountChangeRef.current?.(summary.total);
    } catch (error) {
      Logger.error('[ActivityList] Fetch error', error);
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [accountName]);

  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void fetchNotifications();
  }, [fetchNotifications]);

  /**
   * Mark all notifications as read via blockchain custom_json
   */
  const handleMarkAllAsRead = useCallback(() => {
    const canSignWithPosting =
      hasDecryptedKey(accountName, 'posting') || Boolean(postingKey && postingKey !== 'available');

    if (!canSignWithPosting) {
      Alert.alert(
        'Posting Key Required',
        'Please add your posting key to mark notifications as read.',
      );
      return;
    }

    if (unreadSummary.total === 0) {
      return;
    }

    Alert.alert(
      'Mark All as Read',
      `This will mark ${String(unreadSummary.total)} notifications as read on the blockchain. Continue?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Mark as Read',
          onPress: () => {
            void (async () => {
              setMarkingAsRead(true);
              try {
                const payload = JSON.stringify([
                  'setLastRead',
                  {
                    date: new Date().toISOString(),
                  },
                ]);
                if (hasDecryptedKey(accountName, 'posting')) {
                  await executeWithKey(accountName, 'posting', async key => {
                    await broadcastJson(key, accountName, 'notify', false, payload);
                  });
                } else if (postingKey) {
                  await broadcastJson(postingKey, accountName, 'notify', false, payload);
                }

                // Update local state
                setNotifications(prev => prev.map(n => ({...n, isRead: true})));
                setUnreadSummary({
                  total: 0,
                  follow: 0,
                  mention: 0,
                  reply: 0,
                  resteem: 0,
                  vote: 0,
                });
                onUnreadCountChangeRef.current?.(0);

                Alert.alert('Success', 'All notifications marked as read.');
              } catch (error) {
                Logger.error(
                  '[ActivityList] Mark as read error',
                  error instanceof Error ? error.message : String(error),
                );
                Alert.alert('Error', 'Failed to mark notifications as read. Please try again.');
              } finally {
                setMarkingAsRead(false);
              }
            })();
          },
        },
      ],
    );
  }, [postingKey, accountName, unreadSummary.total]);

  /**
   * Format timestamp to relative time
   */
  const formatTime = (timestamp: number): string => {
    const now = Math.floor(Date.now() / 1000);
    const diff = now - timestamp;

    if (diff < 60) {
      return 'Just now';
    }
    if (diff < 3600) {
      return `${String(Math.floor(diff / 60))}m`;
    }
    if (diff < 86400) {
      return `${String(Math.floor(diff / 3600))}h`;
    }
    if (diff < 604800) {
      return `${String(Math.floor(diff / 86400))}d`;
    }

    const date = new Date(timestamp * 1000);
    return date.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
  };

  /**
   * Get notification message
   */
  const getNotificationMessage = (notification: SdsNotification): string => {
    switch (notification.type) {
      case 'vote':
        return 'voted on your post';
      case 'reply':
        return notification.linkDepth > 1 ? 'replied to your comment' : 'replied to your post';
      case 'mention':
        return 'mentioned you';
      case 'follow':
        return 'started following you';
      case 'resteem':
        return 'resteemed your post';
      default:
        return 'interacted with you';
    }
  };

  /**
   * Handle notification tap
   */
  const handleNotificationPress = useCallback((notification: SdsNotification) => {
    // Navigate to post/profile based on type
    if (notification.type === 'follow') {
      // Navigate to user profile
      // navigation.navigate('Profile', { username: notification.account });
    } else if (notification.author && notification.permlink) {
      // Navigate to post
      // navigation.navigate('Post', {
      //   author: notification.author,
      //   permlink: notification.permlink
      // });
    }
  }, []);

  /**
   * Filter notifications by type
   */
  const filteredNotifications = notifications.filter(n => {
    if (activeFilter === 'all') {
      return true;
    }
    return n.type === activeFilter;
  });

  /**
   * Render notification item
   */
  const renderNotification = useCallback(
    ({item}: {item: SdsNotification}) => {
      const config = ACTIVITY_CONFIG[item.type] || ACTIVITY_CONFIG.vote;

      return (
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[
            styles.notificationItem,
            {
              backgroundColor: theme.card,
              borderLeftColor: config.color,
              opacity: item.isRead ? 0.7 : 1,
            },
          ]}
          activeOpacity={0.7}
          onPress={() => {
            handleNotificationPress(item);
          }}>
          {/* Icon */}
          <View style={[styles.iconContainer, {backgroundColor: `${config.color}15`}]}>
            <Ionicons
              name={config.icon as keyof typeof Ionicons.glyphMap}
              size={20}
              color={config.color}
            />
          </View>

          {/* Content */}
          <View style={styles.contentContainer}>
            <View style={styles.headerRow}>
              <Text style={[styles.accountName, {color: theme.text}]} numberOfLines={1}>
                @{item.account}
              </Text>
              <Text style={[styles.timestamp, {color: theme.textTertiary}]}>
                {formatTime(item.time)}
              </Text>
            </View>

            <Text style={[styles.message, {color: theme.textSecondary}]}>
              {getNotificationMessage(item)}
            </Text>
          </View>

          {/* Unread indicator */}
          {!item.isRead && <View style={[styles.unreadDot, {backgroundColor: theme.primary}]} />}
        </TouchableOpacity>
      );
    },
    [theme, handleNotificationPress],
  );

  /**
   * Render filter tabs
   */
  const renderFilterTabs = () => (
    <View style={[styles.filterContainer, {borderBottomColor: theme.border}]}>
      <FlatList
        initialNumToRender={15}
        windowSize={5}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={true}

        horizontal
        data={FILTER_TABS}
        keyExtractor={item => item.key}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterList}
        renderItem={({item}) => {
          const isActive = activeFilter === item.key;
          const unreadCount =
            item.key === 'all'
              ? unreadSummary.total
              : unreadSummary[item.key as keyof SdsUnreadSummary] || 0;

          return (
            <TouchableOpacity
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityRole="button"
              style={[
                styles.filterTab,
                {
                  backgroundColor: isActive ? `${theme.primary}15` : 'transparent',
                  borderColor: isActive ? theme.primary : theme.border,
                },
              ]}
              onPress={() => {
                setActiveFilter(item.key);
              }}>
              <Ionicons
                name={item.icon as keyof typeof Ionicons.glyphMap}
                size={14}
                color={isActive ? theme.primary : theme.textSecondary}
                style={styles.filterIcon}
              />
              <Text
                style={[
                  styles.filterText,
                  {color: isActive ? theme.primary : theme.textSecondary},
                ]}>
                {item.label}
              </Text>
              {unreadCount > 0 && (
                <View
                  style={[
                    styles.filterBadge,
                    {backgroundColor: isActive ? theme.primary : theme.textTertiary},
                  ]}>
                  <Text style={styles.filterBadgeText}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );

  /**
   * Render header with mark all as read button
   */
  const renderHeader = () => (
    <View style={[styles.header, {borderBottomColor: theme.border}]}>
      <Text style={[styles.sectionTitle, {color: theme.text}]}>Activity</Text>
      {unreadSummary.total > 0 && (
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.markReadButton, {backgroundColor: `${theme.primary}15`}]}
          onPress={handleMarkAllAsRead}
          disabled={markingAsRead}>
          {markingAsRead ? (
            <ActivityIndicator size="small" color={theme.primary} />
          ) : (
            <>
              <Ionicons name="checkmark-done" size={16} color={theme.primary} />
              <Text style={[styles.markReadText, {color: theme.primary}]}>Mark all read</Text>
            </>
          )}
        </TouchableOpacity>
      )}
    </View>
  );

  /**
   * Render empty state
   */
  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={[styles.emptyIconContainer, {backgroundColor: theme.card}]}>
        <Ionicons name="notifications-off-outline" size={48} color={theme.textTertiary} />
      </View>
      <Text style={[styles.emptyTitle, {color: theme.text}]}>No Activity</Text>
      <Text style={[styles.emptyText, {color: theme.textSecondary}]}>
        {activeFilter === 'all'
          ? 'No activity notifications yet'
          : `No ${activeFilter} notifications`}
      </Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loadingText, {color: theme.textSecondary}]}>Loading activity...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {renderHeader()}
      {renderFilterTabs()}
      <FlatList
        data={filteredNotifications}
        initialNumToRender={15}
        windowSize={5}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={true}
        keyExtractor={item => `activity-${String(item.id)}`}
        renderItem={renderNotification}
        contentContainerStyle={
          filteredNotifications.length === 0 ? styles.emptyList : styles.listContent
        }
        ListEmptyComponent={renderEmptyState}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  sectionTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
  markReadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  markReadText: {
    fontFamily: 'Inter-Medium',
    fontSize: 12,
  },
  filterContainer: {
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  filterList: {
    paddingHorizontal: 12,
  },
  filterTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    marginRight: 8,
  },
  filterIcon: {
    marginRight: 4,
  },
  filterText: {
    fontFamily: 'Inter-Medium',
    fontSize: 12,
  },
  filterBadge: {
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  filterBadgeText: {
    color: '#FFFFFF',
    fontFamily: 'Inter-SemiBold',
    fontSize: 10,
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
  listContent: {
    paddingVertical: 8,
  },
  emptyList: {
    flex: 1,
  },
  notificationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginVertical: 4,
    padding: 12,
    borderRadius: 12,
    borderLeftWidth: 3,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentContainer: {
    flex: 1,
    marginLeft: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  accountName: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    flex: 1,
  },
  timestamp: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    marginLeft: 8,
  },
  message: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    marginTop: 2,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 18,
    marginBottom: 8,
  },
  emptyText: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default ActivityList;
