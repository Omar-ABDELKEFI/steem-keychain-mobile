/**
 * usePushNotifications Hook
 *
 * React hook for managing push notifications in Steem Keychain Mobile
 */

import {useEffect, useState, useCallback} from 'react';
import {useSelector} from 'react-redux';
import {AppState, AppStateStatus} from 'react-native';
import {PushNotificationService} from '@/services/notifications/PushNotificationService';
import {
  NotificationPreferences,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from '@/shared/types/notification.interface';
import {RootState} from '@/store/types';
import {Logger} from '@/services/logging/Logger';

interface UsePushNotificationsReturn {
  isRegistered: boolean;
  isLoading: boolean;
  preferences: NotificationPreferences;
  badgeCount: number;
  register: () => Promise<boolean>;
  unregister: () => Promise<void>;
  updatePreferences: (prefs: Partial<NotificationPreferences>) => Promise<boolean>;
  clearBadge: () => Promise<void>;
  refreshBadge: () => Promise<void>;
}

export const usePushNotifications = (): UsePushNotificationsReturn => {
  const activeAccount = useSelector((state: RootState) => state.activeAccount?.name);
  const hasAnyAccounts = useSelector(
    (state: RootState) => Array.isArray(state.accounts) && state.accounts.length > 0,
  );

  const [isRegistered, setIsRegistered] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [preferences, setPreferences] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFERENCES,
  );
  const [badgeCount, setBadgeCount] = useState(0);

  /**
   * Clear badge count
   */
  const clearBadge = useCallback(async (): Promise<void> => {
    await PushNotificationService.setBadgeCount(0);
    setBadgeCount(0);
  }, []);

  /**
   * Refresh badge count
   */
  const refreshBadge = useCallback(async (): Promise<void> => {
    const count = await PushNotificationService.getBadgeCount();
    setBadgeCount(count);
  }, []);

  /**
   * Handle app state change (foreground/background)
   */
  const handleAppStateChange = useCallback(
    (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        // App came to foreground - refresh badge
        void refreshBadge();
      }
    },
    [refreshBadge],
  );

  /**
   * Initialize push notifications
   */
  const initializePush = useCallback(async () => {
    if (!activeAccount) {
      return;
    }

    setIsLoading(true);

    try {
      // Setup Android channel
      await PushNotificationService.setupAndroidChannel();

      // Initialize with account
      const registered = await PushNotificationService.initialize(activeAccount);
      setIsRegistered(registered);

      if (registered) {
        // Load preferences
        const prefs = await PushNotificationService.getPreferences();
        setPreferences(prefs);

        // Get badge count
        await refreshBadge();
      }
    } catch (error) {
      Logger.error('[usePushNotifications] Init failed', error);
    } finally {
      setIsLoading(false);
    }
  }, [activeAccount, refreshBadge]);

  /**
   * Initialize when account changes
   */
  useEffect(() => {
    if (activeAccount) {
      void initializePush();
    } else if (!hasAnyAccounts) {
      // Only unregister when all accounts have been removed (not on temporary wallet lock)
      void PushNotificationService.unregister();
      setIsRegistered(false);
    }

    return () => {
      // Cleanup on unmount
    };
  }, [activeAccount, hasAnyAccounts, initializePush]);

  /**
   * Handle app state changes
   */
  useEffect(() => {
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, [handleAppStateChange]);

  /**
   * Register for push notifications
   */
  const register = useCallback(async (): Promise<boolean> => {
    if (!activeAccount) {
      return false;
    }

    setIsLoading(true);

    try {
      const registered = await PushNotificationService.initialize(activeAccount);
      setIsRegistered(registered);

      if (registered) {
        const prefs = await PushNotificationService.getPreferences();
        setPreferences(prefs);
      }

      return registered;
    } catch (error) {
      Logger.error('[usePushNotifications] Register failed', error);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [activeAccount]);

  /**
   * Unregister from push notifications
   */
  const unregister = useCallback(async (): Promise<void> => {
    setIsLoading(true);

    try {
      await PushNotificationService.unregister();
      setIsRegistered(false);
      setPreferences(DEFAULT_NOTIFICATION_PREFERENCES);
      setBadgeCount(0);
    } catch (error) {
      Logger.error('[usePushNotifications] Unregister failed', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Update notification preferences
   */
  const updatePreferences = useCallback(
    async (newPrefs: Partial<NotificationPreferences>): Promise<boolean> => {
      try {
        const success = await PushNotificationService.updatePreferences(newPrefs);

        if (success) {
          const updatedPrefs = await PushNotificationService.getPreferences();
          setPreferences(updatedPrefs);
        }

        return success;
      } catch (error) {
        Logger.error('[usePushNotifications] Update prefs failed', error);
        return false;
      }
    },
    [],
  );

  return {
    isRegistered,
    isLoading,
    preferences,
    badgeCount,
    register,
    unregister,
    updatePreferences,
    clearBadge,
    refreshBadge,
  };
};
