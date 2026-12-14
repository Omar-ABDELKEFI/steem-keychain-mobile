/**
 * ReleaseBanner Component
 *
 * Shows current beta release status for testers.
 * Displays release number, phase, and progress.
 */

import React from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import {
  CURRENT_RELEASE,
  TOTAL_RELEASES,
  getReleaseInfo,
  getPhaseForRelease,
} from '@/config/featureFlags.config';

interface ReleaseBannerProps {
  /** Show compact version */
  compact?: boolean;
  /** Show dismiss button */
  dismissable?: boolean;
  /** Called when dismissed */
  onDismiss?: () => void;
}

const ReleaseBanner: React.FC<ReleaseBannerProps> = ({compact, dismissable, onDismiss}) => {
  const {theme} = useTheme();
  const releaseInfo = getReleaseInfo();
  const phaseName = getPhaseForRelease(CURRENT_RELEASE);
  const progress = (CURRENT_RELEASE / TOTAL_RELEASES) * 100;

  // Internal phased-release telemetry must never be shown to production users
  if (!__DEV__) {
    return null;
  }

  if (compact) {
    return (
      <View style={[styles.compactContainer, {backgroundColor: theme.primary + '15'}]}>
        <Ionicons name="flask-outline" size={14} color={theme.primary} />
        <Text style={[styles.compactText, {color: theme.primary}]}>
          Beta R{CURRENT_RELEASE}/{TOTAL_RELEASES}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, {backgroundColor: theme.card, borderColor: theme.border}]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconContainer, {backgroundColor: theme.primary + '20'}]}>
            <Ionicons name="flask" size={20} color={theme.primary} />
          </View>
          <View>
            <Text style={[styles.title, {color: theme.text}]}>Beta Release {CURRENT_RELEASE}</Text>
            <Text style={[styles.phase, {color: theme.textSecondary}]}>{phaseName}</Text>
          </View>
        </View>
        {dismissable && onDismiss && (
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            onPress={onDismiss}
            style={styles.dismissButton}>
            <Ionicons name="close" size={20} color={theme.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={[styles.progressBar, {backgroundColor: theme.border}]}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: theme.primary,
                width: `${String(progress)}%` as unknown as import('react-native').DimensionValue,
              },
            ]}
          />
        </View>
        <Text style={[styles.progressText, {color: theme.textSecondary}]}>
          {CURRENT_RELEASE} of {TOTAL_RELEASES} releases ({Math.round(progress)}%)
        </Text>
      </View>

      {/* Features enabled count */}
      <View style={[styles.statsRow, {borderTopColor: theme.border}]}>
        <View style={styles.stat}>
          <Ionicons name="checkmark-circle" size={16} color={theme.success} />
          <Text style={[styles.statText, {color: theme.text}]}>
            {releaseInfo.enabledFeatures.length} features enabled
          </Text>
        </View>
        <View style={styles.stat}>
          <Ionicons name="time-outline" size={16} color={theme.textSecondary} />
          <Text style={[styles.statText, {color: theme.textSecondary}]}>
            Day {(CURRENT_RELEASE - 1) * 4 + 1}-{CURRENT_RELEASE * 4}
          </Text>
        </View>
      </View>

      {/* Override indicators */}
      {releaseInfo.hasOverrides && (
        <View style={[styles.overrideRow, {borderTopColor: theme.border}]}>
          {releaseInfo.forceEnabled.length > 0 && (
            <View style={styles.stat}>
              <Ionicons name="add-circle" size={16} color={theme.success} />
              <Text style={[styles.statText, {color: theme.success}]}>
                +{releaseInfo.forceEnabled.length} force enabled
              </Text>
            </View>
          )}
          {releaseInfo.forceDisabled.length > 0 && (
            <View style={styles.stat}>
              <Ionicons name="remove-circle" size={16} color={theme.error} />
              <Text style={[styles.statText, {color: theme.error}]}>
                -{releaseInfo.forceDisabled.length} force disabled
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Warnings */}
      {releaseInfo.overrideWarnings.length > 0 && (
        <View style={[styles.warningsRow, {backgroundColor: theme.warning + '15'}]}>
          {releaseInfo.overrideWarnings.map(warning => (
            <Text key={warning} style={[styles.warningText, {color: theme.warning}]}>
              {warning}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  phase: {
    fontSize: 13,
    marginTop: 2,
  },
  dismissButton: {
    padding: 4,
  },
  progressContainer: {
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  progressBar: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    marginTop: 6,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statText: {
    fontSize: 13,
  },
  overrideRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  warningsRow: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  warningText: {
    fontSize: 11,
    marginBottom: 4,
  },
  // Compact styles
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  compactText: {
    fontSize: 12,
    fontWeight: '600',
  },
});

export default ReleaseBanner;
