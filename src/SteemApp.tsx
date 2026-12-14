/**
 * Steem Keychain Mobile - Main App Component
 *
 * Root component for Steem blockchain functionality.
 * Runs local device integrity checks before mounting navigation and wallet providers.
 */

import React, {useRef, useState, useEffect, useCallback} from 'react';
import {ActivityIndicator, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {NavigationContainer, NavigationContainerRef} from '@react-navigation/native';
import {KeyboardProvider} from 'react-native-keyboard-controller';
import {ThemeProvider, useTheme} from '@/shared/context/theme.context';
import ErrorBoundary from '@/shared/components/errors/ErrorBoundary';
import {NetworkProvider} from '@/shared/context/NetworkContext';
import {DialogProvider} from '@/shared/context/dialog.context';
import RootNavigator, {RootStackParamList} from '@/navigators/RootNavigator';
import {setNavigator} from '@/utils/navigation.utils';
import setupLinking, {clearLinkingListeners} from '@/utils/linking.utils';
import {isDeviceCompromised} from '@/utils/security.utils';
import Bridge from '@/shared/components/bridge';
import {OfflineBanner} from '@/shared/components/OfflineBanner';
import useAutoLock from '@/features/auth/hooks/useAutoLock';
import * as SplashScreen from 'expo-splash-screen';
import {Logger} from '@/services/logging';

// Keep the splash screen visible while initial checks complete
void SplashScreen.preventAutoHideAsync();

export interface SecurityWarningProps {
  onRetry: () => void;
}

export const SecurityWarningScreen: React.FC<SecurityWarningProps> = ({onRetry}) => {
  const {theme} = useTheme();

  return (
    <View style={[styles.container, {backgroundColor: theme.background}]} accessibilityRole="alert">
      <Ionicons name="shield-outline" size={56} color={theme.error} style={styles.icon} />
      <Text style={[styles.title, {color: theme.error}]}>Device Security Check Failed</Text>
      <Text style={[styles.message, {color: theme.textSecondary}]}>
        Steem Keychain detected that this device may be rooted, jailbroken, tampered with, or
        running an active debugger/hooking framework. For the protection of your private keys,
        access is blocked on compromised environments.
      </Text>
      <TouchableOpacity
        onPress={onRetry}
        style={[styles.button, {backgroundColor: theme.primary}]}
        accessibilityRole="button"
        accessibilityLabel="Re-run device security check">
        <Text style={styles.buttonText}>Retry Security Check</Text>
      </TouchableOpacity>
    </View>
  );
};

const ErrorFallback: React.FC<{error: Error; resetError: () => void}> = ({error, resetError}) => {
  const {theme} = useTheme();

  return (
    <View style={[styles.container, {backgroundColor: theme.background}]}>
      <Text style={[styles.title, {color: theme.error}]}>Something went wrong</Text>
      <Text style={[styles.message, {color: theme.textSecondary}]}>{error.message}</Text>
      <TouchableOpacity
        onPress={resetError}
        style={[styles.button, {backgroundColor: theme.primary}]}
        accessibilityRole="button"
        accessibilityLabel="Retry and restart the application">
        <Text style={styles.buttonText}>Restart App</Text>
      </TouchableOpacity>
    </View>
  );
};

export const evaluateDeviceIntegrity = async (isDev: boolean = __DEV__): Promise<boolean> => {
  if (isDev) {
    return false;
  }

  try {
    return await isDeviceCompromised();
  } catch (error: unknown) {
    Logger.error('[SteemApp] Device integrity check failed', error);
    return true;
  }
};

/**
 * Main Steem App Component
 * Uses native splash screen for best performance
 */
const SteemAppContent: React.FC = () => {
  const {theme} = useTheme();
  const navigationRef = useRef<NavigationContainerRef<RootStackParamList>>(null);

  const [isCompromised, setIsCompromised] = useState(false);
  const [isChecking, setIsChecking] = useState(!__DEV__);

  // Auto-lock wallet when app is backgrounded beyond timeout
  useAutoLock();

  const handleError = useCallback((error: Error, stackTrace: string) => {
    Logger.error('ErrorBoundary', 'Unhandled error caught', {
      error: error.message,
      stack: stackTrace,
    });
  }, []);

  const runIntegrityCheck = useCallback(async () => {
    if (__DEV__) {
      setIsCompromised(false);
      setIsChecking(false);
      return;
    }

    setIsChecking(true);
    try {
      const compromised = await evaluateDeviceIntegrity(false);
      setIsCompromised(compromised);
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    void runIntegrityCheck();
  }, [runIntegrityCheck]);

  // Initialize deep linking
  useEffect(() => {
    void setupLinking();
    return () => {
      clearLinkingListeners();
    };
  }, []);

  // Hide splash screen once startup check completes when showing security UI
  useEffect(() => {
    if (!isChecking && isCompromised) {
      void SplashScreen.hideAsync();
    }
  }, [isChecking, isCompromised]);

  // Hide splash screen when navigation is ready
  const onReady = useCallback(() => {
    Logger.info('[SteemApp] Navigation ready - hiding splash');
    void SplashScreen.hideAsync();
  }, []);

  if (isChecking) {
    return (
      <View style={[styles.container, {backgroundColor: theme.background}]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (isCompromised) {
    return <SecurityWarningScreen onRetry={() => void runIntegrityCheck()} />;
  }

  return (
    <NetworkProvider>
      <ErrorBoundary FallbackComponent={ErrorFallback} onError={handleError}>
        <DialogProvider>
          <NavigationContainer
            ref={nav => {
              if (nav) {
                navigationRef.current =
                  nav as unknown as NavigationContainerRef<RootStackParamList>;
                setNavigator(nav);
              }
            }}
            onReady={onReady}>
            <RootNavigator />
          </NavigationContainer>
          <Bridge />
          <OfflineBanner />
        </DialogProvider>
      </ErrorBoundary>
    </NetworkProvider>
  );
};

const SteemApp: React.FC = () => {
  return (
    <KeyboardProvider statusBarTranslucent={false}>
      <ThemeProvider>
        <SteemAppContent />
      </ThemeProvider>
    </KeyboardProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  icon: {
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  button: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 8,
    minWidth: 48,
    minHeight: 48,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default SteemApp;
