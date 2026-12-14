/**
 * Typography System
 *
 * Uses Inter font family for a modern, clean look.
 * Consistent sizing and line heights across the app.
 * Optimized for readability and accessibility.
 */

import {TextStyle} from 'react-native';

// Font families
export const FontFamily = {
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  semiBold: 'Inter-SemiBold',
  bold: 'Inter-Bold',
  // Fallbacks
  regularFallback: 'System',
  monoSpace: 'Courier',
} as const;

// Font sizes - Optimized for readability
export const FontSize = {
  xxs: 11, // Slightly increased from 10 for better readability
  xs: 13, // Slightly increased from 12 for better readability
  sm: 15, // Slightly increased from 14 for better readability
  md: 17, // Slightly increased from 16 for better readability
  lg: 19, // Slightly increased from 18 for better readability
  xl: 21, // Slightly increased from 20 for better readability
  xxl: 26, // Slightly increased from 24 for better readability
  xxxl: 34, // Slightly increased from 32 for better readability
  display: 42, // Slightly increased from 40 for better readability
} as const;

// Line heights - Improved for better text spacing
export const LineHeight = {
  tight: 1.25, // Slightly increased from 1.2
  normal: 1.5, // Increased from 1.4 for better readability
  relaxed: 1.65, // Slightly increased from 1.6
} as const;

// Letter spacing
export const LetterSpacing = {
  tighter: -0.75,
  tight: -0.25,
  normal: 0,
  wide: 0.25,
  wider: 0.5,
  widest: 1,
} as const;

// Typography presets - Optimized for readability
export const Typography = {
  // Display
  displayLarge: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.display,
    lineHeight: FontSize.display * LineHeight.tight,
    letterSpacing: LetterSpacing.tighter,
  } as TextStyle,

  displayMedium: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xxxl,
    lineHeight: FontSize.xxxl * LineHeight.tight,
    letterSpacing: LetterSpacing.tight,
  } as TextStyle,

  // Headings
  h1: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xxxl,
    lineHeight: FontSize.xxxl * LineHeight.tight,
    letterSpacing: LetterSpacing.tight,
  } as TextStyle,

  h2: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xxl,
    lineHeight: FontSize.xxl * LineHeight.tight,
    letterSpacing: LetterSpacing.tight,
  } as TextStyle,

  h3: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xl,
    lineHeight: FontSize.xl * LineHeight.normal,
  } as TextStyle,

  h4: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.lg,
    lineHeight: FontSize.lg * LineHeight.normal,
  } as TextStyle,

  // Body - Optimized for reading
  bodyLarge: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.md,
    lineHeight: FontSize.md * LineHeight.relaxed,
    letterSpacing: LetterSpacing.normal,
  } as TextStyle,

  body: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    lineHeight: FontSize.sm * LineHeight.relaxed,
    letterSpacing: LetterSpacing.normal,
  } as TextStyle,

  bodySmall: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    lineHeight: FontSize.xs * LineHeight.relaxed,
    letterSpacing: LetterSpacing.normal,
  } as TextStyle,

  // Labels
  label: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    lineHeight: FontSize.sm * LineHeight.normal,
    letterSpacing: LetterSpacing.wide,
  } as TextStyle,

  labelSmall: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    lineHeight: FontSize.xs * LineHeight.normal,
    letterSpacing: LetterSpacing.wide,
  } as TextStyle,

  // Button
  button: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.md,
    lineHeight: FontSize.md * LineHeight.normal,
    letterSpacing: LetterSpacing.wide,
  } as TextStyle,

  buttonSmall: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.sm,
    lineHeight: FontSize.sm * LineHeight.normal,
    letterSpacing: LetterSpacing.wide,
  } as TextStyle,

  // Caption - Improved for better readability
  caption: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    lineHeight: FontSize.xs * LineHeight.relaxed,
    letterSpacing: LetterSpacing.normal,
  } as TextStyle,

  captionSmall: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xxs,
    lineHeight: FontSize.xxs * LineHeight.relaxed,
    letterSpacing: LetterSpacing.normal,
  } as TextStyle,

  // Code/Mono
  code: {
    fontFamily: FontFamily.monoSpace,
    fontSize: FontSize.sm,
    lineHeight: FontSize.sm * LineHeight.relaxed,
  } as TextStyle,

  // Numbers (for balances, amounts)
  number: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xxl,
    lineHeight: FontSize.xxl * LineHeight.tight,
    letterSpacing: LetterSpacing.tight,
  } as TextStyle,

  numberSmall: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.md,
    lineHeight: FontSize.md * LineHeight.normal,
  } as TextStyle,
} as const;
