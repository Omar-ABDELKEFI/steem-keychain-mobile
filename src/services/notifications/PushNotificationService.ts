/**
 * PushNotificationService
 *
 * Handles Expo push notification registration and communication
 * with the Steem Keychain Notification Server
 */

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import {Platform} from 'react-native';
import {Logger} from '@/services/logging';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  NotificationPreferences,
  DEFAULT_NOTIFICATION_PREFERENCES,
  RegistrationResponse,
} from '@/shared/types/notification.interface';
import {navigate} from '@/utils/navigation.utils';

/**
 * Backend URL Configuration
 *
 * In Expo/React Native, use EXPO_PUBLIC_ prefix for environment variables.
 * These are replaced at build time.
 *
 * Development: Set in .env.development
 * Production: Set in .env.production or EAS secrets
 *
 * For local development with physical device, set your server URL:
 * EXPO_PUBLIC_NOTIFICATION_SERVER_URL=https://notifications.example.com
 */
const getBackendUrl = (): string => {
  // 1. Check Expo public env variable (recommended)
  const expoEnvUrl = process.env.EXPO_PUBLIC_NOTIFICATION_SERVER_URL;
  if (expoEnvUrl) {
    return expoEnvUrl;
  }

  // 2. Check Constants from app.json/app.config.js
  const configUrl = Constants.expoConfig?.extra?.notificationServerUrl as string | undefined;
  if (configUrl) {
    return configUrl;
  }

  // 3. Default fallback
  if (__DEV__) {
    // Development - localhost for simulator, or your IP for physical device
    return Platform.select({
      android: 'http://10.0.2.2:3000', // Android emulator localhost
      ios: 'http://localhost:3000', // iOS simulator localhost
      default: 'http://localhost:3000',
    });
  }

  // Production fallback: require explicit EXPO_PUBLIC_NOTIFICATION_SERVER_URL
  return '';
};

const BACKEND_URL = getBackendUrl();

const STORAGE_KEYS = {
  PUSH_TOKEN: 'keychain_push_token',
  REGISTERED_ACCOUNT: 'keychain_registered_account',
  PREFERENCES: 'keychain_notification_preferences',
};

class PushNotificationServiceClass {
  private expoPushToken: string | null = null;
  private registeredAccount: string | null = null;
  private notificationListener: Notifications.EventSubscription | null = null;
  private responseListener: Notifications.EventSubscription | null = null;

  /**
   * Initialize push notifications for an account
   */
  async initialize(accountName: string): Promise<boolean> {
    try {
      // 1. Setup notification handler
      this.setupNotificationHandler();

      // 2. Get or create Expo push token
      this.expoPushToken = await this.getExpoPushToken();

      if (!this.expoPushToken) {
        Logger.info('[Push] No push token available');
        Logger.debug('[Push] Development Build Required', {
          instructions: [
            'Push notifications require a development/production build.',
            'They do NOT work in Expo Go.',
            'Build with: eas build --profile development --platform ios',
          ],
        });
        return false;
      }

      // 3. Register with backend
      const registered = await this.registerWithBackend(accountName);

      if (registered) {
        this.registeredAccount = accountName;
        await AsyncStorage.setItem(STORAGE_KEYS.REGISTERED_ACCOUNT, accountName);
      }

      // 4. Setup notification listeners
      this.setupListeners();

      return registered;
    } catch (error: unknown) {
      Logger.error('[Push] Initialization failed', error);
      return false;
    }
  }

  /**
   * Setup notification handler (how notifications display when app is foregrounded)
   */
  private setupNotificationHandler(): void {
    Notifications.setNotificationHandler({
      handleNotification: () =>
        Promise.resolve({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
    });
  }

  /**
   * Get Expo push token
   */
  private async getExpoPushToken(): Promise<string | null> {
    // Check for physical device
    if (!Device.isDevice) {
      Logger.info('[Push] Must use physical device for push notifications');
      return null;
    }

    // Check for existing token
    const existingToken = await AsyncStorage.getItem(STORAGE_KEYS.PUSH_TOKEN);
    if (existingToken) {
      Logger.debug('[Push] Using cached token');
      return existingToken;
    }

    // Request permission
    const {status: existingStatus} = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if ((existingStatus as string) !== 'granted') {
      const {status} = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if ((finalStatus as string) !== 'granted') {
      Logger.info('[Push] Permission denied');
      return null;
    }

    // Get token
    try {
      const projectId = (Constants.expoConfig as {extra?: {eas?: {projectId?: string}}})?.extra?.eas
        ?.projectId;
      if (!projectId) {
        Logger.info('[Push] No EAS projectId configured; skipping Expo push token registration');
        return null;
      }

      const tokenData = await Notifications.getExpoPushTokenAsync({
        projectId,
      });

      const token = tokenData.data;
      Logger.debug('[Push] Got token', {token});

      // Cache token
      await AsyncStorage.setItem(STORAGE_KEYS.PUSH_TOKEN, token);

      return token;
    } catch (error: unknown) {
      Logger.error('[Push] Failed to get push token', error);

      // Provide helpful error messages
      if (Platform.OS === 'ios') {
        Logger.info('[Push] iOS Push Notification Setup Required', {
          instructions: [
            '1. This app must be built with EAS Build (not Expo Go)',
            '2. Run: eas build --profile development --platform ios',
            '3. Install the development build on your device',
            '4. Ensure aps-environment entitlement is set in app.json',
            '5. Configure push notification keys in Apple Developer account',
          ],
        });
      } else if (Platform.OS === 'android') {
        Logger.info('[Push] Android Push Notification Setup Required', {
          instructions: [
            '1. Set EXPO_PUBLIC_EAS_PROJECT_ID in your build environment',
            '2. Configure FCM credentials in EAS Build (eas credentials) or provide google-services.json locally',
          ],
        });
      }

      return null;
    }
  }

  /**
   * Setup Android notification channel
   */
  async setupAndroidChannel(): Promise<void> {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('steem-keychain-notifications', {
        name: 'Steem Keychain',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#00D4AA',
        sound: 'default',
        enableVibrate: true,
        showBadge: true,
      });
    }
  }

  /**
   * Register device with backend
   */
  private async registerWithBackend(accountName: string): Promise<boolean> {
    if (!this.expoPushToken || !BACKEND_URL) {
      if (!BACKEND_URL) {
        Logger.warn('[Push] Notification server URL not configured; skipping backend registration');
      }
      return false;
    }

    try {
      const response = await fetch(`${BACKEND_URL}/api/register`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          accountName,
          expoPushToken: this.expoPushToken,
          platform: Platform.OS,
        }),
      });

      if (!response.ok) {
        Logger.warn('[Push] Registration request failed', {status: response.status});
        return false;
      }

      const data = (await response.json()) as RegistrationResponse;

      if (data.success) {
        Logger.info('[Push] Registered with backend', {accountName});

        // Save preferences
        if (data.data?.preferences) {
          await AsyncStorage.setItem(
            STORAGE_KEYS.PREFERENCES,
            JSON.stringify(data.data.preferences),
          );
        }

        return true;
      } else {
        if (__DEV__) {
          Logger.error('[Push] Registration failed', new Error(data.error || 'Unknown error'));
        }
        return false;
      }
    } catch (error: unknown) {
      Logger.error('[Push] Failed to register with backend', error);
      return false;
    }
  }

  /**
   * Setup notification listeners
   */
  private setupListeners(): void {
    // Clean up existing listeners
    this.removeListeners();

    // Listen for notifications when app is foregrounded
    this.notificationListener = Notifications.addNotificationReceivedListener(notification => {
      Logger.debug('[Push] Notification received', {
        notificationId: notification.request.identifier,
      });
      this.handleNotificationReceived(notification);
    });

    // Listen for notification taps
    this.responseListener = Notifications.addNotificationResponseReceivedListener(response => {
      Logger.debug('[Push] Notification tapped', {
        notificationId: response.notification.request.identifier,
      });
      this.handleNotificationTap(response);
    });
  }

  /**
   * Handle notification received while app is open
   */
  private handleNotificationReceived(notification: Notifications.Notification): void {
    const data = notification.request.content.data;
    Logger.debug('[Push] Data', {data: data});

    // Could dispatch to Redux store here
    // store.dispatch(addNotification(data));
  }

  /**
   * Handle notification tap
   */
  private handleNotificationTap(response: Notifications.NotificationResponse): void {
    const data = response.notification.request.content.data;
    const type = data?.type as string;

    // Navigate based on notification type
    switch (type) {
      case 'transfer_in':
      case 'transfer_out':
        navigate('Main', {screen: 'MainStack', params: {screen: 'Wallet'}});
        break;

      case 'vote':
      case 'reply':
      case 'mention':
      case 'follow':
      default:
        navigate('Main', {screen: 'MainStack', params: {screen: 'Notifications'}});
        break;
    }
  }

  /**
   * Unregister from push notifications
   */
  async unregister(): Promise<void> {
    if (!this.registeredAccount) {
      const savedAccount = await AsyncStorage.getItem(STORAGE_KEYS.REGISTERED_ACCOUNT);
      if (savedAccount) {
        this.registeredAccount = savedAccount;
      }
    }

    if (this.registeredAccount && BACKEND_URL) {
      try {
        await fetch(`${BACKEND_URL}/api/unregister`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({accountName: this.registeredAccount}),
        });
        Logger.info('[Push] Unregistered from backend');
      } catch (error: unknown) {
        Logger.error('[Push] Failed to unregister', error);
      }
    }

    // Clear local data
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.PUSH_TOKEN,
      STORAGE_KEYS.REGISTERED_ACCOUNT,
      STORAGE_KEYS.PREFERENCES,
    ]);

    this.removeListeners();
    this.expoPushToken = null;
    this.registeredAccount = null;
  }

  /**
   * Update notification preferences
   */
  async updatePreferences(preferences: Partial<NotificationPreferences>): Promise<boolean> {
    if (!this.registeredAccount || !BACKEND_URL) {
      if (__DEV__) {
        Logger.error(
          '[Push] Cannot update preferences',
          new Error(
            !BACKEND_URL ? 'Notification server URL not configured' : 'No account registered',
          ),
        );
      }
      return false;
    }

    try {
      const response = await fetch(`${BACKEND_URL}/api/preferences/${this.registeredAccount}`, {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(preferences),
      });

      if (!response.ok) {
        Logger.warn('[Push] Update preferences failed', {status: response.status});
        return false;
      }

      const data = (await response.json()) as RegistrationResponse;

      if (data.success) {
        const currentPrefs = await this.getPreferences();
        const mergedPrefs: NotificationPreferences = {
          ...currentPrefs,
          ...preferences,
          ...(data.data?.preferences ? data.data.preferences : {}),
        };
        await AsyncStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify(mergedPrefs));
        Logger.info('[Push] Preferences updated');
        return true;
      }

      return false;
    } catch (error: unknown) {
      Logger.error('[Push] Failed to update preferences', error);
      return false;
    }
  }

  /**
   * Get current preferences
   */
  async getPreferences(): Promise<NotificationPreferences> {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEYS.PREFERENCES);
      if (saved) {
        return JSON.parse(saved) as NotificationPreferences;
      }
    } catch (error: unknown) {
      Logger.error('[Push] Failed to get preferences', error);
    }

    return DEFAULT_NOTIFICATION_PREFERENCES;
  }

  /**
   * Remove notification listeners
   */
  private removeListeners(): void {
    if (this.notificationListener) {
      this.notificationListener.remove();
      this.notificationListener = null;
    }

    if (this.responseListener) {
      this.responseListener.remove();
      this.responseListener = null;
    }
  }

  /**
   * Get badge count
   */
  async getBadgeCount(): Promise<number> {
    return await Notifications.getBadgeCountAsync();
  }

  /**
   * Set badge count
   */
  async setBadgeCount(count: number): Promise<void> {
    await Notifications.setBadgeCountAsync(count);
  }

  /**
   * Clear all notifications
   */
  async clearAll(): Promise<void> {
    await Notifications.dismissAllNotificationsAsync();
    await this.setBadgeCount(0);
  }

  /**
   * Check if registered
   */
  isRegistered(): boolean {
    return this.expoPushToken !== null && this.registeredAccount !== null;
  }

  /**
   * Get registered account
   */
  getRegisteredAccount(): string | null {
    return this.registeredAccount;
  }

  /**
   * Get the backend URL (for debugging)
   */
  getBackendUrl(): string {
    return BACKEND_URL;
  }

  /**
   * Send test notification (development only)
   */
  async sendTestNotification(): Promise<{success: boolean; message: string}> {
    if (!BACKEND_URL) {
      return {success: false, message: 'Notification server URL not configured'};
    }
    if (!this.registeredAccount) {
      return {success: false, message: 'No account registered'};
    }

    try {
      const response = await fetch(
        `${BACKEND_URL}/api/test-notification/${this.registeredAccount}`,
        {method: 'POST'},
      );

      const data = (await response.json()) as {success: boolean; error?: string};
      return {
        success: data.success,
        message: data.success ? 'Test notification sent!' : data.error || 'Unknown error',
      };
    } catch (error: unknown) {
      return {success: false, message: `Network error: ${(error as Error).message}`};
    }
  }

  /**
   * Send test wallet notification (development only)
   * Simulates receiving a transfer
   */
  async sendTestWalletNotification(options?: {
    from?: string;
    amount?: number;
    unit?: 'STEEM' | 'SBD';
    memo?: string;
  }): Promise<{success: boolean; message: string}> {
    if (!BACKEND_URL) {
      return {success: false, message: 'Notification server URL not configured'};
    }
    if (!this.registeredAccount) {
      return {success: false, message: 'No account registered'};
    }

    try {
      const response = await fetch(`${BACKEND_URL}/api/test-wallet/${this.registeredAccount}`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(options || {}),
      });

      const data = (await response.json()) as {success: boolean; error?: string};
      return {
        success: data.success,
        message: data.success
          ? `Wallet notification sent! (${String(options?.amount || 10)} ${options?.unit || 'STEEM'})`
          : data.error || 'Unknown error',
      };
    } catch (error: unknown) {
      return {success: false, message: `Network error: ${(error as Error).message}`};
    }
  }

  /**
   * Send test activity notification (development only)
   * Simulates social interactions like votes, replies, etc.
   */
  async sendTestActivityNotification(options?: {
    type?: 'vote' | 'reply' | 'mention' | 'follow' | 'resteem';
    actor?: string;
  }): Promise<{success: boolean; message: string}> {
    if (!BACKEND_URL) {
      return {success: false, message: 'Notification server URL not configured'};
    }
    if (!this.registeredAccount) {
      return {success: false, message: 'No account registered'};
    }

    try {
      const response = await fetch(`${BACKEND_URL}/api/test-activity/${this.registeredAccount}`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(options || {}),
      });

      const data = (await response.json()) as {success: boolean; error?: string};
      return {
        success: data.success,
        message: data.success
          ? `Activity notification sent! (${options?.type || 'vote'})`
          : data.error || 'Unknown error',
      };
    } catch (error: unknown) {
      return {success: false, message: `Network error: ${(error as Error).message}`};
    }
  }

  /**
   * Send test notification with REAL blockchain data (development only)
   * Fetches the actual last notification of the specified type from the blockchain
   *
   * @param type - Type of notification to test: 'vote', 'reply', 'mention', 'follow', 'resteem', 'transfer'
   */
  async sendTestRealNotification(
    type: 'vote' | 'reply' | 'mention' | 'follow' | 'resteem' | 'transfer',
  ): Promise<{success: boolean; message: string; details?: unknown}> {
    if (!BACKEND_URL) {
      return {success: false, message: 'Notification server URL not configured'};
    }
    if (!this.registeredAccount) {
      return {success: false, message: 'No account registered'};
    }

    try {
      const response = await fetch(
        `${BACKEND_URL}/api/test-real/${type}/${this.registeredAccount}`,
        {method: 'POST'},
      );

      const data = (await response.json()) as {
        success: boolean;
        error?: string;
        data?: {message: string; details?: unknown};
      };

      if (data.success) {
        return {
          success: true,
          message: `Last ${type} notification sent!`,
          details: data.data?.details,
        };
      } else {
        return {
          success: false,
          message: data.error || 'Failed to send notification',
        };
      }
    } catch (error: unknown) {
      return {success: false, message: `Network error: ${(error as Error).message}`};
    }
  }
}

export const PushNotificationService = new PushNotificationServiceClass();
