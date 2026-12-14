/**
 * Spacing System
 *
 * Consistent spacing scale based on 4px grid.
 * Use these values for margins, paddings, and gaps.
 */

export const Spacing = {
  // Base unit: 4px
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
} as const;

// Border Radius
export const BorderRadius = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  full: 9999,
} as const;

// Icon Sizes
export const IconSize = {
  xs: 16,
  sm: 20,
  md: 24,
  lg: 32,
  xl: 40,
  xxl: 48,
} as const;

// Avatar Sizes
export const AvatarSize = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 56,
  xl: 72,
  xxl: 96,
} as const;

// Button Heights
export const ButtonHeight = {
  sm: 36,
  md: 48,
  lg: 56,
} as const;

// Input Heights
export const InputHeight = {
  sm: 40,
  md: 48,
  lg: 56,
} as const;

// Common Layout Values
export const Layout = {
  screenPaddingHorizontal: Spacing.md,
  screenPaddingVertical: Spacing.lg,
  cardPadding: Spacing.md,
  sectionGap: Spacing.lg,
  itemGap: Spacing.sm,
  headerHeight: 56,
  tabBarHeight: 80,
  bottomSheetRadius: BorderRadius.xl,
} as const;
