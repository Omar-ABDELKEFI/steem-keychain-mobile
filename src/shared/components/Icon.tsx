/**
 * Icon Component
 *
 * Wrapper for Ionicons with theme support.
 * Provides consistent sizing and colors.
 */

import React from 'react';
import {TouchableOpacity, StyleSheet, ViewStyle} from 'react-native';
import {Ionicons} from '@expo/vector-icons';

import {useTheme} from '@/shared/context/theme.context';
import {IconSize, Spacing, Colors} from '@/shared/styles/theme';
import type {IoniconsName} from '@/shared/styles/theme/icons';

type IconSizeType = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
type IconColorType =
  'primary' | 'secondary' | 'tertiary' | 'success' | 'error' | 'warning' | 'white';

interface IconProps {
  /**
   * Icon name from Ionicons
   */
  name: IoniconsName;

  /**
   * Icon size preset
   * @default 'md'
   */
  size?: IconSizeType;

  /**
   * Custom size in pixels (overrides size preset)
   */
  customSize?: number;

  /**
   * Color preset
   * @default 'primary'
   */
  color?: IconColorType;

  /**
   * Custom color (overrides color preset)
   */
  customColor?: string;

  /**
   * Press handler (makes icon a button)
   */
  onPress?: () => void;

  /**
   * Background style for pressable icon
   */
  background?: 'circle' | 'rounded' | 'none';

  /**
   * Container style
   */
  style?: ViewStyle;

  /**
   * Accessibility label
   */
  accessibilityLabel?: string;
}

const Icon: React.FC<IconProps> = ({
  name,
  size = 'md',
  customSize,
  color = 'primary',
  customColor,
  onPress,
  background = 'none',
  style,
  accessibilityLabel,
}) => {
  const {theme} = useTheme();

  // Get size value
  const getSize = (): number => {
    if (customSize) {
      return customSize;
    }
    return Reflect.get(IconSize, size);
  };

  // Get color value
  const getColor = (): string => {
    if (customColor) {
      return customColor;
    }
    switch (color) {
      case 'primary':
        return theme.text;
      case 'secondary':
        return theme.textSecondary;
      case 'tertiary':
        return theme.textTertiary;
      case 'success':
        return Colors.success;
      case 'error':
        return Colors.error;
      case 'warning':
        return Colors.warning;
      case 'white':
        return Colors.white;
      default:
        return theme.text;
    }
  };

  // Get background styles
  const getBackgroundStyles = (): ViewStyle => {
    if (background === 'none') {
      return {};
    }

    const iconSize = getSize();
    const containerSize = iconSize + Spacing.md;

    return {
      width: containerSize,
      height: containerSize,
      backgroundColor: theme.surface,
      borderRadius: background === 'circle' ? containerSize / 2 : Spacing.sm,
    };
  };

  const iconElement = <Ionicons name={name} size={getSize()} color={getColor()} />;

  if (onPress) {
    return (
      <TouchableOpacity
        style={[styles.pressable, getBackgroundStyles(), style]}
        onPress={onPress}
        activeOpacity={0.7}
        hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}>
        {iconElement}
      </TouchableOpacity>
    );
  }

  return iconElement;
};

const styles = StyleSheet.create({
  pressable: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default Icon;
