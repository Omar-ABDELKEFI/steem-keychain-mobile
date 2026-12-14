/**
 * Theme Index
 *
 * Export all theme-related constants and utilities.
 * Brand: Teal (#00D4AA) → Purple (#8B5CF6) gradient
 */

export * from './colors';
export * from './typography';
export * from './spacing';
export * from './shadows';
export * from './icons';

// Re-export commonly used items
export {Colors, DarkTheme, LightTheme, Brand, Gradients, TokenColors, Semantic} from './colors';
export {Typography, FontFamily, FontSize} from './typography';
export {Spacing, BorderRadius, IconSize, Layout, ButtonHeight, InputHeight} from './spacing';
export {Shadows} from './shadows';
export {Icons} from './icons';
