/**
 * Badge Component
 *
 * Small label for status, counts, or categories.
 */

import React from 'react';
import {View, StyleSheet, ViewStyle} from 'react-native';

import {useTheme} from '@/shared/context/theme.context';
import {Spacing, BorderRadius, Colors} from '@/shared/styles/theme';
import Text from './Text';

type BadgeVariant = 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' | 'outline';
type BadgeSize = 'sm' | 'md';

interface BadgeProps {
  /**
   * Badge text/label
   */
  label: string;

  /**
   * Badge variant
   * @default 'primary'
   */
  variant?: BadgeVariant;

  /**
   * Badge size
   * @default 'md'
   */
  size?: BadgeSize;

  /**
   * Custom style
   */
  style?: ViewStyle;
}

const Badge: React.FC<BadgeProps> = ({label, variant, size, style}) => {
  const {theme} = useTheme();

  // Get variant colors
  const variantStyles = React.useMemo(() => {
    switch (variant) {
      case 'primary':
        return {bg: Colors.primary, text: Colors.white};
      case 'secondary':
        return {bg: theme.surface, text: theme.text};
      case 'success':
        return {bg: Colors.successLight, text: Colors.successDark};
      case 'warning':
        return {bg: Colors.warningLight, text: Colors.warningDark};
      case 'error':
        return {bg: Colors.errorLight, text: Colors.errorDark};
      case 'info':
        return {bg: Colors.infoLight, text: Colors.infoDark};
      case 'outline':
        return {bg: 'transparent', text: theme.text, border: theme.border};
      default:
        return {bg: Colors.primary, text: Colors.white};
    }
  }, [variant, theme.surface, theme.text, theme.border]);

  // Get size styles
  const sizeStyles = React.useMemo(() => {
    switch (size) {
      case 'sm':
        return {
          paddingHorizontal: Spacing.xs,
          paddingVertical: Spacing.xxs,
          fontSize: 10 as const,
        };
      case 'md':
      default:
        return {
          paddingHorizontal: Spacing.sm,
          paddingVertical: Spacing.xxs,
          fontSize: 12 as const,
        };
    }
  }, [size]);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: variantStyles.bg,
          paddingHorizontal: sizeStyles.paddingHorizontal,
          paddingVertical: sizeStyles.paddingVertical,
        },
        variantStyles.border && {borderWidth: 1, borderColor: variantStyles.border},
        style,
      ]}>
      <Text
        variant="labelSmall"
        style={{
          color: variantStyles.text,
          fontSize: sizeStyles.fontSize,
        }}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    borderRadius: BorderRadius.full,
  },
});

export default React.memo(Badge);
