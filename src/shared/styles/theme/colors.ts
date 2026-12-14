/**
 * Color Palette - Steem Keychain Mobile
 *
 * Based on the official Steem Keychain brand identity.
 * Primary gradient: Teal (#00D4AA) → Purple (#8B5CF6)
 */

// =============================================================================
// BRAND COLORS (from logo)
// =============================================================================

export const Brand = {
  // Primary Teal (left side of gradient)
  teal: '#00D4AA',
  tealDark: '#00B894',
  tealLight: '#00F5C4',

  // Secondary Purple (right side of gradient)
  purple: '#8B5CF6',
  purpleDark: '#7C3AED',
  purpleLight: '#A78BFA',

  // Gradient midpoint (Cyan/Blue)
  cyan: '#06B6D4',
  cyanDark: '#0891B2',
  cyanLight: '#22D3EE',
} as const;

// =============================================================================
// TOKEN COLORS (Steem Ecosystem)
// =============================================================================

export const TokenColors = {
  steem: '#00D4AA', // STEEM - Teal (matches brand)
  sbd: '#FFB800', // SBD (Steem Backed Dollars) - Gold
  steemPower: '#8B5CF6', // SP (Steem Power) - Purple (matches brand)
  reputation: '#06B6D4', // Reputation Score - Cyan
} as const;

// =============================================================================
// SEMANTIC COLORS
// =============================================================================

export const Semantic = {
  // Success (uses brand teal)
  success: '#00D4AA',
  successDark: '#00B894',
  successLight: '#00F5C4',
  successBg: 'rgba(0, 212, 170, 0.15)',

  // Warning (Amber - distinct from SBD gold)
  warning: '#F59E0B',
  warningDark: '#D97706',
  warningLight: '#FBBF24',
  warningBg: 'rgba(245, 158, 11, 0.15)',

  // Error
  error: '#EF4444',
  errorDark: '#DC2626',
  errorLight: '#F87171',
  errorBg: 'rgba(239, 68, 68, 0.15)',

  // Info (uses brand cyan)
  info: '#06B6D4',
  infoDark: '#0891B2',
  infoLight: '#22D3EE',
  infoBg: 'rgba(6, 182, 212, 0.15)',
} as const;

export const Colors = {
  // Brand Primary (Teal)
  primary: Brand.teal,
  primaryDark: Brand.tealDark,
  primaryLight: Brand.tealLight,

  // Brand Secondary (Purple)
  secondary: Brand.purple,
  secondaryDark: Brand.purpleDark,
  secondaryLight: Brand.purpleLight,

  // Accent (Cyan)
  accent: Brand.cyan,
  accentDark: Brand.cyanDark,
  accentLight: Brand.cyanLight,

  // Semantic
  success: Semantic.success,
  successDark: Semantic.successDark,
  successLight: Semantic.successLight,

  warning: Semantic.warning,
  warningDark: Semantic.warningDark,
  warningLight: Semantic.warningLight,

  error: Semantic.error,
  errorDark: Semantic.errorDark,
  errorLight: Semantic.errorLight,

  info: Semantic.info,
  infoDark: Semantic.infoDark,
  infoLight: Semantic.infoLight,

  // Token Colors
  steem: TokenColors.steem,
  sbd: TokenColors.sbd,
  steemPower: TokenColors.steemPower,

  // Common
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
} as const;

// =============================================================================
// GRADIENTS
// =============================================================================

export const Gradients = {
  // Primary brand gradient (teal → purple)
  brand: ['#00D4AA', '#06B6D4', '#8B5CF6'],
  brandSimple: ['#00D4AA', '#8B5CF6'],
  brandReverse: ['#8B5CF6', '#00D4AA'],

  // Button gradients
  primary: ['#00D4AA', '#06B6D4'],
  secondary: ['#06B6D4', '#8B5CF6'],

  // Card backgrounds
  darkCard: ['#161B22', '#21262D'],

  // Special
  gold: ['#FFB800', '#FFCC33'],
  success: ['#00D4AA', '#00F5C4'],
} as const;

export const DarkTheme = {
  // Background hierarchy
  background: '#0D1117',
  backgroundSecondary: '#161B22',
  surface: '#21262D',
  surfaceElevated: '#30363D',

  // Card - Slightly brighter for better visibility
  card: '#21262D',
  cardElevated: '#30363D',
  cardHover: '#292F38',

  // Border - Slightly brighter for better visibility
  border: '#484F58',
  borderLight: '#3D444D',
  borderSubtle: '#30363D',
  borderFocus: Brand.teal,

  // Text - Enhanced contrast for better readability
  text: '#F0F6FC',
  textSecondary: '#C9D1D9', // Brighter for better visibility
  textTertiary: '#A0A8B2', // Brighter for better visibility
  textMuted: '#8B939D', // Adjusted for better contrast
  textDisabled: '#6E7681',
  textInverse: '#0D1117',

  // Interactive (uses brand teal)
  primary: Brand.teal,
  primaryPressed: Brand.tealDark,
  primaryHover: Brand.tealLight,
  secondary: '#2D333B',
  secondaryPressed: '#3D444D',
  secondaryHover: '#373E47',

  // Overlay
  overlay: 'rgba(0, 0, 0, 0.75)',
  overlayLight: 'rgba(0, 0, 0, 0.45)',
  overlaySubtle: 'rgba(0, 0, 0, 0.25)',

  // Skeleton
  skeleton: '#1C2128',
  skeletonHighlight: '#2D333B',

  // Tab Bar
  tabBar: '#161B22',
  tabBarBorder: '#2D333B',
  tabActive: Brand.teal,
  tabInactive: '#8B949E',

  // Status Bar
  statusBar: 'light-content' as const,

  // Semantic Colors
  error: Semantic.error,
  errorBg: Semantic.errorBg,
  errorLight: Semantic.errorLight,
  warning: Semantic.warning,
  warningBg: Semantic.warningBg,
  warningLight: Semantic.warningLight,
  success: Semantic.success,
  successBg: Semantic.successBg,
  successLight: Semantic.successLight,
  info: Semantic.info,
  infoBg: Semantic.infoBg,
  infoLight: Semantic.infoLight,

  // Brand Colors
  purple: Brand.purple,
  purpleLight: Brand.purpleLight,
  cyan: Brand.cyan,
  cyanLight: Brand.cyanLight,

  // Interactive states for cards and buttons
  accentSubtle: 'rgba(0, 212, 170, 0.08)',
  accentMuted: 'rgba(0, 212, 170, 0.15)',
  accentStrong: 'rgba(0, 212, 170, 0.25)',
} as const;

export const LightTheme = {
  // Background hierarchy
  background: '#FFFFFF',
  backgroundSecondary: '#F6F8FA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',

  // Card
  card: '#FFFFFF',
  cardElevated: '#FFFFFF',
  cardHover: '#F3F4F6',

  // Border
  border: '#D0D7DE',
  borderLight: '#E1E4E8',
  borderSubtle: '#EAEEF2',
  borderFocus: Brand.teal,

  // Text - Good contrast for light mode
  text: '#1F2328',
  textSecondary: '#57606A',
  textTertiary: '#6E7781',
  textMuted: '#8C959F',
  textDisabled: '#AFB8C1',
  textInverse: '#FFFFFF',

  // Interactive
  primary: Brand.teal,
  primaryPressed: Brand.tealDark,
  primaryHover: Brand.tealLight,
  secondary: '#F6F8FA',
  secondaryPressed: '#E1E4E8',
  secondaryHover: '#EAEEF2',

  // Overlay
  overlay: 'rgba(0, 0, 0, 0.5)',
  overlayLight: 'rgba(0, 0, 0, 0.25)',
  overlaySubtle: 'rgba(0, 0, 0, 0.1)',

  // Skeleton
  skeleton: '#E1E4E8',
  skeletonHighlight: '#F6F8FA',

  // Tab Bar
  tabBar: '#FFFFFF',
  tabBarBorder: '#D0D7DE',
  tabActive: Brand.teal,
  tabInactive: '#57606A',

  // Status Bar
  statusBar: 'dark-content' as const,

  // Semantic Colors
  error: Semantic.error,
  errorBg: Semantic.errorBg,
  errorLight: Semantic.errorLight,
  warning: Semantic.warning,
  warningBg: Semantic.warningBg,
  warningLight: Semantic.warningLight,
  success: Semantic.success,
  successBg: Semantic.successBg,
  successLight: Semantic.successLight,
  info: Semantic.info,
  infoBg: Semantic.infoBg,
  infoLight: Semantic.infoLight,

  // Brand Colors
  purple: Brand.purple,
  purpleLight: Brand.purpleLight,
  cyan: Brand.cyan,
  cyanLight: Brand.cyanLight,

  // Interactive states for cards and buttons
  accentSubtle: 'rgba(0, 212, 170, 0.06)',
  accentMuted: 'rgba(0, 212, 170, 0.12)',
  accentStrong: 'rgba(0, 212, 170, 0.2)',
} as const;

export type ThemeColors = typeof DarkTheme;
