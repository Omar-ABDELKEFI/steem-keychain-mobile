/**
 * Input Component
 *
 * Text input with label, error message, and icon support.
 * Includes password toggle and accessibility.
 */

import React, {useState, useCallback} from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  TextInputProps,
  ViewStyle,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';

import {useTheme} from '@/shared/context/theme.context';
import {
  Spacing,
  BorderRadius,
  InputHeight,
  FontFamily,
  IconSize,
  Colors,
  FontSize,
} from '@/shared/styles/theme';
import type {IoniconsName} from '@/shared/styles/theme/icons';
import Text from './Text';

interface InputProps extends Omit<TextInputProps, 'style'> {
  /**
   * Input label
   */
  label?: string;

  /**
   * Error message
   */
  error?: string;

  /**
   * Helper text (shown when no error)
   */
  helper?: string;

  /**
   * Left icon name
   */
  leftIcon?: IoniconsName;

  /**
   * Right icon name
   */
  rightIcon?: IoniconsName;

  /**
   * Right icon press handler
   */
  onRightIconPress?: () => void;

  /**
   * Input size
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg';

  /**
   * Container style
   */
  containerStyle?: ViewStyle;

  /**
   * Show character count
   */
  showCount?: boolean;

  /**
   * Required field indicator
   */
  required?: boolean;
}

const Input = React.forwardRef<TextInput, InputProps>(
  (
    {
      label,
      error,
      helper,
      leftIcon,
      rightIcon,
      onRightIconPress,
      size,
      containerStyle,
      showCount,
      required,
      secureTextEntry,
      maxLength,
      value,
      ...props
    },
    ref,
  ) => {
    const {theme} = useTheme();
    const [isFocused, setIsFocused] = useState(false);
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);

    const handleFocus = useCallback(() => {
      setIsFocused(true);
    }, []);
    const handleBlur = useCallback(() => {
      setIsFocused(false);
    }, []);

    const togglePasswordVisibility = useCallback(() => {
      setIsPasswordVisible(prev => !prev);
    }, []);

    // Determine if this is a password input
    const isPassword = Boolean(secureTextEntry);
    const actualSecureEntry = isPassword && !isPasswordVisible;

    // Get size-based height
    const getHeight = (): number => {
      switch (size) {
        case 'sm':
          return InputHeight.sm;
        case 'lg':
          return InputHeight.lg;
        default:
          return InputHeight.md;
      }
    };

    // Determine border color
    const getBorderColor = (): string => {
      if (error) {
        return Colors.error;
      }
      if (isFocused) {
        return theme.borderFocus;
      }
      return theme.border;
    };

    const inputContainerStyles = [
      styles.inputContainer,
      {
        height: getHeight(),
        borderColor: getBorderColor(),
        backgroundColor: theme.surface,
      },
      isFocused && styles.inputFocused,
      error && styles.inputError,
    ];

    return (
      <View style={[styles.container, containerStyle]}>
        {/* Label */}
        {label && (
          <View style={styles.labelContainer}>
            <Text variant="label" style={styles.label}>
              {label}
              {required && <Text error> *</Text>}
            </Text>
          </View>
        )}

        {/* Input Container */}
        <View style={inputContainerStyles}>
          {/* Left Icon */}
          {leftIcon && (
            <Ionicons
              name={leftIcon}
              size={IconSize.sm}
              color={isFocused ? theme.primary : theme.textTertiary}
              style={styles.leftIcon}
            />
          )}

          {/* Text Input */}
          <TextInput
            ref={ref}
            style={[
              styles.input,
              {color: theme.text},
              leftIcon && styles.inputWithLeftIcon,
              (rightIcon || isPassword) && styles.inputWithRightIcon,
            ]}
            placeholderTextColor={theme.textMuted}
            onFocus={handleFocus}
            onBlur={handleBlur}
            secureTextEntry={actualSecureEntry}
            maxLength={maxLength}
            value={value}
            selectionColor={theme.primary}
            cursorColor={theme.primary}
            {...props}
          />

          {/* Password Toggle / Right Icon */}
          {(isPassword || rightIcon) && (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={isPassword ? togglePasswordVisibility : onRightIconPress}
              style={styles.rightIconButton}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityLabel={
                isPassword ? (isPasswordVisible ? 'Hide password' : 'Show password') : undefined
              }>
              <Ionicons
                name={
                  isPassword ? (isPasswordVisible ? 'eye-off-outline' : 'eye-outline') : rightIcon
                }
                size={IconSize.sm}
                color={theme.textTertiary}
              />
            </TouchableOpacity>
          )}
        </View>

        {/* Error / Helper / Count - Only render if content exists */}
        {(error || helper || (showCount && maxLength)) && (
          <View style={styles.bottomRow}>
            {error ? (
              <Text variant="bodySmall" error style={styles.message}>
                {error}
              </Text>
            ) : helper ? (
              <Text variant="bodySmall" color="secondary" style={styles.message}>
                {helper}
              </Text>
            ) : (
              <View />
            )}

            {showCount && maxLength && (
              <Text variant="bodySmall" color="tertiary">
                {value?.length || 0}/{maxLength}
              </Text>
            )}
          </View>
        )}
      </View>
    );
  },
);

Input.displayName = 'Input';

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.xs,
  },
  labelContainer: {
    marginBottom: 2,
  },
  label: {
    marginLeft: 0,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
  },
  inputFocused: {
    borderWidth: 2,
  },
  inputError: {
    borderWidth: 2,
  },
  leftIcon: {
    marginRight: Spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: FontSize.sm,
    fontFamily: FontFamily.regularFallback,
    padding: 0,
    paddingVertical: 0,
    margin: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  inputWithLeftIcon: {
    marginLeft: Spacing.xxs,
  },
  inputWithRightIcon: {
    marginRight: Spacing.xxs,
  },
  rightIconButton: {
    padding: Spacing.xs,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  message: {
    marginLeft: Spacing.xxs,
  },
});

export default React.memo(Input);
