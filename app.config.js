/**
 * Expo App Configuration
 *
 * This file extends app.json and allows dynamic configuration.
 * Environment variables prefixed with EXPO_PUBLIC_ are available in the app.
 *
 * @see https://docs.expo.dev/versions/latest/config/app/
 */

// Determine environment
const ENV = process.env.APP_ENV || process.env.NODE_ENV || 'development';

// Environment-specific configuration
const envConfig = {
  development: {
    notificationServerUrl: 'http://localhost:3000',
  },
  staging: {
    notificationServerUrl: '',
  },
  production: {
    notificationServerUrl: '',
  },
};

// Get config for current environment
const currentEnvConfig = envConfig[ENV] || envConfig.development;
const rawNotificationServerUrl =
  process.env.EXPO_PUBLIC_NOTIFICATION_SERVER_URL || currentEnvConfig.notificationServerUrl;
// Fail closed against LAN/dev HTTP endpoints bleeding from local .env files into production builds
const safeNotificationServerUrl =
  ENV === 'production' &&
  rawNotificationServerUrl &&
  !rawNotificationServerUrl.startsWith('https://')
    ? ''
    : rawNotificationServerUrl;

module.exports = ({config}) => {
  return {
    ...config,
    // Add extra configuration available via Constants.expoConfig.extra
    extra: {
      ...config.extra,
      // Environment
      appEnv: ENV,
      // Notification server URL
      notificationServerUrl: safeNotificationServerUrl,
      // Optional EAS projectId supplied by maintainer/fork environment
      ...(process.env.EXPO_PUBLIC_EAS_PROJECT_ID
        ? {
            eas: {
              ...(config.extra && config.extra.eas ? config.extra.eas : {}),
              projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID,
            },
          }
        : {}),
    },
  };
};
