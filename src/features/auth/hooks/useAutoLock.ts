/**
 * useAutoLock Hook
 *
 * Monitors AppState changes and locks the wallet after
 * the configured auto-lock timeout when the app goes to background.
 * Uses the master key in-memory flag to determine lock state.
 */

import {useEffect, useRef, useCallback} from 'react';
import {AppState, AppStateStatus} from 'react-native';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {setAuth} from '@/features/auth/store/auth.actions';
import {hasMk, lockWallet as lockWalletSession} from '@/services/crypto/mk.utils';

/**
 * Auto-lock the wallet when the app is backgrounded beyond the timeout.
 * Should be mounted once at the app root level (SteemApp).
 */
const useAutoLock = (): void => {
  const dispatch = useAppDispatch();
  const preferences = useAppSelector(state => state.preferences);
  const auth = useAppSelector(state => state.auth);

  // Track when the app went to background
  const backgroundTimestamp = useRef<number | null>(null);
  const appState = useRef<AppStateStatus>(AppState.currentState);

  // Get auto-lock time in milliseconds (preference is in minutes)
  const getAutoLockMs = useCallback((): number => {
    const minutes = preferences?.autoLockTime ?? 5;
    if (minutes <= 0) {
      return 0;
    } // 0 means disabled
    return minutes * 60 * 1000;
  }, [preferences?.autoLockTime]);

  const lockWallet = useCallback(() => {
    if (hasMk()) {
      lockWalletSession();
      dispatch(setAuth({isUnlocked: false}));
    }
  }, [dispatch]);

  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      const autoLockMs = getAutoLockMs();

      // App going to background/inactive
      if (
        appState.current === 'active' &&
        (nextAppState === 'background' || nextAppState === 'inactive')
      ) {
        backgroundTimestamp.current = Date.now();
      }

      // App coming back to foreground
      if (
        (appState.current === 'background' || appState.current === 'inactive') &&
        nextAppState === 'active'
      ) {
        if (auth?.isUnlocked && autoLockMs > 0 && backgroundTimestamp.current !== null) {
          const elapsed = Date.now() - backgroundTimestamp.current;
          if (elapsed >= autoLockMs) {
            lockWallet();
          }
        }
        backgroundTimestamp.current = null;
      }

      appState.current = nextAppState;
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, [auth?.isUnlocked, getAutoLockMs, lockWallet]);
};

export default useAutoLock;
