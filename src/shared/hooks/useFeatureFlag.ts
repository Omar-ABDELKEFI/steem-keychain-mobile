/**
 * useFeatureFlag Hook
 *
 * React hook for checking feature flag status in components.
 * Provides a clean API for conditional rendering based on feature flags.
 */

import {useMemo} from 'react';
import {
  FeatureFlags,
  CURRENT_RELEASE,
  TOTAL_RELEASES,
  isFeatureEnabled,
  getEnabledFeatures,
  getReleaseInfo,
  featureMetadata,
} from '@/config/featureFlags.config';

interface UseFeatureFlagResult {
  /** Check if a single feature is enabled */
  isEnabled: boolean;
  /** Current release number (1-48) */
  currentRelease: number;
  /** Total number of releases */
  totalReleases: number;
  /** Feature metadata (name, description, phase) */
  metadata: {
    name: string;
    description: string;
    phase: string;
    riskLevel: 'low' | 'medium' | 'high' | 'critical';
  } | null;
}

interface UseMultipleFeatureFlagsResult {
  /** Check if all specified features are enabled */
  allEnabled: boolean;
  /** Check if any of the specified features are enabled */
  anyEnabled: boolean;
  /** Object with each feature's status */
  flags: Record<string, boolean>;
  /** Current release number (1-48) */
  currentRelease: number;
}

/**
 * Hook for checking a single feature flag
 *
 * @example
 * ```tsx
 * const {isEnabled} = useFeatureFlag(FeatureFlags.TRANSFER_STEEM);
 *
 * if (!isEnabled) {
 *   return <ComingSoonBanner feature="Transfers" />;
 * }
 * ```
 */
export const useFeatureFlag = (feature: FeatureFlags): UseFeatureFlagResult => {
  return useMemo(() => {
    const meta = Reflect.get(featureMetadata, feature);
    return {
      isEnabled: isFeatureEnabled(feature),
      currentRelease: CURRENT_RELEASE,
      totalReleases: TOTAL_RELEASES,
      metadata: meta
        ? {
            name: meta.name,
            description: meta.description,
            phase: meta.phase,
            riskLevel: meta.riskLevel,
          }
        : null,
    };
  }, [feature]);
};

/**
 * Hook for checking multiple feature flags at once
 *
 * @example
 * ```tsx
 * const {allEnabled, anyEnabled, flags} = useMultipleFeatureFlags([
 *   FeatureFlags.TRANSFER_STEEM,
 *   FeatureFlags.TRANSFER_SBD,
 * ]);
 *
 * if (!allEnabled) {
 *   // Show partial state or coming soon
 * }
 * ```
 */
export const useMultipleFeatureFlags = (
  features: FeatureFlags[],
): UseMultipleFeatureFlagsResult => {
  return useMemo(() => {
    const flags: Record<string, boolean> = {};
    let allEnabled = true;
    let anyEnabled = false;

    features.forEach(feature => {
      const enabled = isFeatureEnabled(feature);
      Reflect.set(flags, feature, enabled);
      if (!enabled) {
        allEnabled = false;
      }
      if (enabled) {
        anyEnabled = true;
      }
    });

    return {
      allEnabled,
      anyEnabled,
      flags,
      currentRelease: CURRENT_RELEASE,
    };
  }, [features]);
};

/**
 * Hook to get all enabled feature flags
 * Useful for debug screens or admin panels
 */
export const useAllFeatureFlags = () => {
  return useMemo(() => getEnabledFeatures(), []);
};

/**
 * Hook to get current release information
 */
export const useCurrentRelease = () => {
  return useMemo(() => {
    const info = getReleaseInfo();
    return {
      release: info.currentRelease,
      totalReleases: info.totalReleases,
      releaseCycleDays: info.releaseCycleDays,
      progress: info.progress,
      nextRelease: info.nextRelease,
      enabledFeatures: info.enabledFeatures,
    };
  }, []);
};

export default useFeatureFlag;
