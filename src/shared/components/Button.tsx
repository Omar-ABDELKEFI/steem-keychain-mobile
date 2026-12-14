/**
 * Button Component
 *
 * Primary action button with multiple variants.
 * Includes loading state, icons, and accessibility support.
 */

import React from 'react';
import {TouchableOpacity, StyleSheet, ActivityIndicator, View, ViewStyle} from 'react-native';
import {Ionicons} from '@expo/vector-icons';

import {useTheme} from '@/shared/context/theme.context';
import {
  Spacing,
  BorderRadius,
  ButtonHeight,
  Shadows,
  Typography,
  Colors,
  IconSize,
} from '@/shared/styles/theme';
import type {IoniconsName} from '@/shared/styles/theme/icons';
import Text from './Text';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  /**
   * Button text
   */
  title: string;

  /**
   * Press handler
   */
  onPress: () => void;

  /**
   * Button variant
   * @default 'primary'
   */
  variant?: ButtonVariant;

  /**
   * Button size
   * @default 'md'
   */
  size?: ButtonSize;

  /**
   * Left icon name (Ionicons)
   */
  leftIcon?: IoniconsName;

  /**
   * Right icon name (Ionicons)
   */
  rightIcon?: IoniconsName;

  /**
   * Loading state
   */
  loading?: boolean;

  /**
   * Disabled state
   */
  disabled?: boolean;

  /**
   * Full width button
   */
  fullWidth?: boolean;

  /**
   * Custom container style
   */
  style?: ViewStyle;

  /**
   * Accessibility label
   */
  accessibilityLabel?: string;
}

const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  leftIcon,
  rightIcon,
  loading,
  disabled,
  fullWidth,
  style,
  accessibilityLabel,
}) => {
  const {theme} = useTheme();
  const isDisabled = disabled || loading;

  // Get variant styles
  const variantStyles = React.useMemo(() => {
    switch (variant) {
      case 'primary':
        return {
          container: {
            backgroundColor: isDisabled ? theme.textDisabled : Colors.primary,
            ...Shadows.primaryShadow,
          },
          text: {color: Colors.white},
          iconColor: Colors.white,
        };
      case 'secondary':
        return {
          container: {
            backgroundColor: isDisabled ? theme.border : theme.secondary,
          },
          text: {color: isDisabled ? theme.textDisabled : theme.text},
          iconColor: isDisabled ? theme.textDisabled : theme.text,
        };
      case 'outline':
        return {
          container: {
            backgroundColor: 'transparent',
            borderWidth: 1.5,
            borderColor: isDisabled ? theme.textDisabled : Colors.primary,
          },
          text: {color: isDisabled ? theme.textDisabled : Colors.primary},
          iconColor: isDisabled ? theme.textDisabled : Colors.primary,
        };
      case 'ghost':
        return {
          container: {
            backgroundColor: 'transparent',
          },
          text: {color: isDisabled ? theme.textDisabled : Colors.primary},
          iconColor: isDisabled ? theme.textDisabled : Colors.primary,
        };
      case 'danger':
        return {
          container: {
            backgroundColor: isDisabled ? theme.textDisabled : Colors.error,
          },
          text: {color: Colors.white},
          iconColor: Colors.white,
        };
      default:
        return {
          container: {backgroundColor: Colors.primary},
          text: {color: Colors.white},
          iconColor: Colors.white,
        };
    }
  }, [variant, isDisabled, theme.textDisabled, theme.secondary, theme.text, theme.border]);

  // Get size styles
  const sizeStyles = React.useMemo(() => {
    switch (size) {
      case 'sm':
        return {
          container: {
            height: ButtonHeight.sm,
            paddingHorizontal: Spacing.md,
          },
          text: Typography.buttonSmall,
          iconSize: IconSize.sm,
        };
      case 'lg':
        return {
          container: {
            height: ButtonHeight.lg,
            paddingHorizontal: Spacing.xl,
          },
          text: Typography.button,
          iconSize: IconSize.md,
        };
      case 'md':
      default:
        return {
          container: {
            height: ButtonHeight.md,
            paddingHorizontal: Spacing.lg,
          },
          text: Typography.button,
          iconSize: IconSize.md,
        };
    }
  }, [size]);

  return (
    <TouchableOpacity
      hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
      style={[
        styles.container,
        sizeStyles.container,
        variantStyles.container,
        fullWidth && styles.fullWidth,
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{disabled: Boolean(isDisabled), busy: Boolean(loading)}}>
      {loading ? (
        <ActivityIndicator size="small" color={variantStyles.iconColor} />
      ) : (
        <View style={styles.content}>
          {leftIcon && (
            <Ionicons
              name={leftIcon}
              size={sizeStyles.iconSize}
              color={variantStyles.iconColor}
              style={styles.leftIcon}
            />
          )}
          <Text
            variant={size === 'sm' ? 'buttonSmall' : 'button'}
            style={[variantStyles.text, sizeStyles.text]}>
            {title}
          </Text>
          {rightIcon && (
            <Ionicons
              name={rightIcon}
              size={sizeStyles.iconSize}
              color={variantStyles.iconColor}
              style={styles.rightIcon}
            />
          )}
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.md,
  },
  fullWidth: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leftIcon: {
    marginRight: Spacing.xs,
  },
  rightIcon: {
    marginLeft: Spacing.xs,
  },
});

export default React.memo(Button);
