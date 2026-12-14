import {useEffect} from 'react';
import {Platform} from 'react-native';
import {Logger} from '@/services/logging';
import * as ScreenCapture from 'expo-screen-capture';

let activeProtectionCount = 0;

export const resetScreenshotProtectionCountForTests = (): void => {
  activeProtectionCount = 0;
};

export const useScreenshotProtection = (enabled = true) => {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    activeProtectionCount += 1;

    const setupProtection = async () => {
      if (Platform.OS === 'android' && activeProtectionCount === 1) {
        try {
          await ScreenCapture.preventScreenCaptureAsync();
        } catch (e: unknown) {
          Logger.warn('[Security] Could not prevent screen capture:', {
            error: e instanceof Error ? e.message : 'Unknown error',
          });
        }
      }
    };

    const releaseProtection = async () => {
      activeProtectionCount = Math.max(0, activeProtectionCount - 1);
      if (Platform.OS === 'android' && activeProtectionCount === 0) {
        try {
          await ScreenCapture.allowScreenCaptureAsync();
        } catch (e: unknown) {
          Logger.warn('[Security] Could not allow screen capture:', {
            error: e instanceof Error ? e.message : 'Unknown error',
          });
        }
      }
    };

    void setupProtection();

    return () => {
      void releaseProtection();
    };
  }, [enabled]);
};
