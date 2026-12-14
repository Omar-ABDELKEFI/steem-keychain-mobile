/**
 * Divider Component
 *
 * Horizontal or vertical line separator.
 */

import React from 'react';
import {View, StyleSheet, ViewStyle} from 'react-native';

import {useTheme} from '@/shared/context/theme.context';
import {Spacing} from '@/shared/styles/theme';

interface DividerProps {
  /**
   * Orientation
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical';

  /**
   * Spacing above and below (horizontal) or left and right (vertical)
   * @default 'md'
   */
  spacing?: 'none' | 'sm' | 'md' | 'lg';

  /**
   * Custom style
   */
  style?: ViewStyle;
}

const Divider: React.FC<DividerProps> = ({orientation, spacing, style}) => {
  const {theme} = useTheme();

  const getSpacing = (): number => {
    switch (spacing) {
      case 'none':
        return 0;
      case 'sm':
        return Spacing.sm;
      case 'md':
        return Spacing.md;
      case 'lg':
        return Spacing.lg;
      default:
        return Spacing.md;
    }
  };

  const spacingValue = getSpacing();
  const isHorizontal = orientation === 'horizontal';

  const dividerStyles: ViewStyle = {
    backgroundColor: theme.border,
    ...(isHorizontal
      ? {
          height: StyleSheet.hairlineWidth,
          width: '100%',
          marginVertical: spacingValue,
        }
      : {
          width: StyleSheet.hairlineWidth,
          height: '100%',
          marginHorizontal: spacingValue,
        }),
  };

  return <View style={[dividerStyles, style]} />;
};

export default Divider;
