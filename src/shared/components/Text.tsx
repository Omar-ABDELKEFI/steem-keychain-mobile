/**
 * Text Component
 *
 * Typography component with preset variants and theme support.
 * Always use this instead of React Native's Text component.
 */

import React from 'react';
import {
  Text as RNText,
  TextProps as RNTextProps,
  StyleSheet,
  StyleProp,
  TextStyle,
  ViewStyle,
} from 'react-native';

import {useTheme, ThemeColors} from '@/shared/context/theme.context';
import {Typography, FontFamily} from '@/shared/styles/theme';

type TypographyVariant = keyof typeof Typography;

type TextColor =
  | 'primary' // Brand teal
  | 'secondary' // Secondary text
  | 'tertiary' // Muted text
  | 'muted' // Very muted
  | 'inverse' // Inverse (for dark on light backgrounds)
  | 'success' // Success green
  | 'error' // Error red
  | 'warning' // Warning amber
  | 'info' // Info cyan
  | 'purple' // Brand purple
  | 'cyan' // Brand cyan
  | 'textSecondary' // Alias for secondary
  | 'textTertiary'; // Alias for tertiary

interface TextProps extends Omit<RNTextProps, 'style'> {
  /**
   * Typography variant preset
   * @default 'body'
   */
  variant?: TypographyVariant;

  /**
   * Semantic text color or custom color string
   */
  color?: TextColor | (string & {});

  /**
   * Center text alignment
   */
  center?: boolean;

  /**
   * Right text alignment
   */
  right?: boolean;

  /**
   * Use secondary text color (shorthand for color="secondary")
   */
  secondary?: boolean;

  /**
   * Use tertiary (muted) text color (shorthand for color="tertiary")
   */
  tertiary?: boolean;

  /**
   * Use primary brand color (shorthand for color="primary")
   */
  primary?: boolean;

  /**
   * Use success color (shorthand for color="success")
   */
  success?: boolean;

  /**
   * Use error color (shorthand for color="error")
   */
  error?: boolean;

  /**
   * Use warning color (shorthand for color="warning")
   */
  warning?: boolean;

  /**
   * Font weight override
   */
  weight?: 'regular' | 'medium' | 'semiBold' | 'bold';

  /**
   * Style override — accepts both TextStyle and ViewStyle for
   * compatibility with StyleSheet.create() which returns union types.
   */
  style?: StyleProp<TextStyle | ViewStyle>;

  /**
   * Children content
   */
  children: React.ReactNode;
}

// Semantic color mapping
const getSemanticColor = (
  colorKey: TextColor,
  theme: ThemeColors,
  colors: Record<string, string>,
): string => {
  switch (colorKey) {
    case 'primary':
      return theme.primary;
    case 'secondary':
    case 'textSecondary':
      return theme.textSecondary;
    case 'tertiary':
    case 'textTertiary':
      return theme.textTertiary;
    case 'muted':
      return theme.textMuted;
    case 'inverse':
      return theme.textInverse;
    case 'success':
      return colors.success;
    case 'error':
      return colors.error;
    case 'warning':
      return colors.warning;
    case 'info':
      return colors.info;
    case 'purple':
      return theme.purple;
    case 'cyan':
      return theme.cyan;
    default:
      return theme.text;
  }
};

const Text: React.FC<TextProps> = ({
  variant = 'body',
  color,
  center,
  right,
  secondary,
  tertiary,
  primary,
  success,
  error,
  warning,
  weight,
  style,
  children,
  ...props
}) => {
  const {theme, colors} = useTheme();

  // Determine text color
  const getColor = (): string => {
    // Check for semantic color string
    if (color) {
      const semanticColors: TextColor[] = [
        'primary',
        'secondary',
        'tertiary',
        'muted',
        'inverse',
        'success',
        'error',
        'warning',
        'info',
        'purple',
        'cyan',
        'textSecondary',
        'textTertiary',
      ];
      if (semanticColors.includes(color as TextColor)) {
        return getSemanticColor(color as TextColor, theme, colors);
      }
      // Custom color string
      return color;
    }
    // Shorthand props
    if (primary) {
      return theme.primary;
    }
    if (success) {
      return colors.success;
    }
    if (error) {
      return colors.error;
    }
    if (warning) {
      return colors.warning;
    }
    if (tertiary) {
      return theme.textTertiary;
    }
    if (secondary) {
      return theme.textSecondary;
    }
    return theme.text;
  };

  // Font weight override
  const getFontFamily = (): string | undefined => {
    if (!weight) {
      return undefined;
    }
    switch (weight) {
      case 'regular':
        return FontFamily.regular;
      case 'medium':
        return FontFamily.medium;
      case 'semiBold':
        return FontFamily.semiBold;
      case 'bold':
        return FontFamily.bold;
      default:
        return undefined;
    }
  };

  const textStyles = [
    Reflect.get(Typography, variant),
    styles.base,
    {color: getColor()},
    center && styles.center,
    right && styles.right,
    weight && {fontFamily: getFontFamily()},
    style,
  ] as StyleProp<TextStyle>;

  return (
    <RNText style={textStyles} {...props}>
      {children}
    </RNText>
  );
};

const styles = StyleSheet.create({
  base: {
    // Fallback font family
    fontFamily: FontFamily.regularFallback,
  },
  center: {
    textAlign: 'center',
  },
  right: {
    textAlign: 'right',
  },
});

export default React.memo(Text);
