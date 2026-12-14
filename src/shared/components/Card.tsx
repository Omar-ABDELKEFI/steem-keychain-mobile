/**
 * Card Component
 *
 * Elevated container with optional press handler.
 * Used for grouping related content.
 * Optimized for dark theme with subtle borders and better contrast.
 */

import React from 'react';
import {View, TouchableOpacity, StyleSheet, ViewStyle} from 'react-native';

import {useTheme} from '@/shared/context/theme.context';
import {Spacing, BorderRadius, Shadows} from '@/shared/styles/theme';

type CardVariant = 'elevated' | 'outlined' | 'filled' | 'subtle' | 'interactive';

interface CardProps {
  /**
   * Card content
   */
  children: React.ReactNode;

  /**
   * Press handler (makes card pressable)
   */
  onPress?: () => void;

  /**
   * Card variant
   * - elevated: Shadow with solid background
   * - outlined: Border with card background
   * - filled: Subtle surface background
   * - subtle: Very subtle background
   * - interactive: Highlighted when pressable
   * @default 'elevated'
   */
  variant?: CardVariant;

  /**
   * Padding inside card
   * @default 'md'
   */
  padding?: 'none' | 'sm' | 'md' | 'lg';

  /**
   * Custom style
   */
  style?: ViewStyle;

  /**
   * Accessibility label
   */
  accessibilityLabel?: string;

  /**
   * Accessibility hint
   */
  accessibilityHint?: string;
}

const Card: React.FC<CardProps> = ({
  children,
  onPress,
  variant,
  padding,
  style,
  accessibilityLabel,
  accessibilityHint,
}) => {
  const {theme} = useTheme();

  // Get padding value
  const paddingValue = React.useMemo((): number => {
    switch (padding) {
      case 'none':
        return 0;
      case 'sm':
        return Spacing.sm;
      case 'lg':
        return Spacing.lg;
      case 'md':
      default:
        return Spacing.md;
    }
  }, [padding]);

  // Get variant styles
  const variantStyles = React.useMemo((): ViewStyle => {
    switch (variant) {
      case 'outlined':
        return {
          backgroundColor: theme.card,
          borderWidth: 1,
          borderColor: theme.border,
        };
      case 'filled':
        return {
          backgroundColor: theme.surface,
        };
      case 'subtle':
        return {
          backgroundColor: theme.backgroundSecondary,
        };
      case 'interactive':
        return {
          backgroundColor: theme.card,
          borderWidth: 1,
          borderColor: onPress ? theme.border : theme.borderSubtle,
        };
      case 'elevated':
      default:
        return {
          backgroundColor: theme.card,
          ...Shadows.card,
        };
    }
  }, [
    variant,
    theme.card,
    theme.border,
    theme.surface,
    theme.backgroundSecondary,
    theme.borderSubtle,
    onPress,
  ]);

  const cardStyles = [styles.container, variantStyles, {padding: paddingValue}, style];

  if (onPress) {
    return (
      <TouchableOpacity
        hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
        style={cardStyles}
        onPress={onPress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}>
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View style={cardStyles} accessibilityLabel={accessibilityLabel}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
  },
});

export default React.memo(Card);
