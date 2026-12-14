/**
 * Responsive Utilities
 *
 * Utilities for making images and UI elements scale properly across all screen sizes.
 * Uses screen dimensions to calculate responsive sizes.
 */

import {Dimensions, PixelRatio} from 'react-native';

// Get screen dimensions
const {width: SCREEN_WIDTH, height: SCREEN_HEIGHT} = Dimensions.get('window');

// Base dimensions (iPhone 14 Pro as reference - 393 x 852)
const BASE_WIDTH = 393;
const BASE_HEIGHT = 852;

// Scale factors
const widthScale = SCREEN_WIDTH / BASE_WIDTH;
const heightScale = SCREEN_HEIGHT / BASE_HEIGHT;

/**
 * Scale a value based on screen width
 * Use for horizontal dimensions (width, horizontal padding/margin)
 */
export const scaleWidth = (size: number): number => {
  return Math.round(size * widthScale);
};

/**
 * Scale a value based on screen height
 * Use for vertical dimensions (height, vertical padding/margin)
 */
export const scaleHeight = (size: number): number => {
  return Math.round(size * heightScale);
};

/**
 * Scale a value uniformly (uses the smaller scale factor)
 * Use for elements that should maintain aspect ratio (icons, logos)
 */
export const scale = (size: number): number => {
  const scale = Math.min(widthScale, heightScale);
  return Math.round(size * scale);
};

/**
 * Moderate scale - less aggressive scaling for text and small elements
 * factor: 0 = no scaling, 1 = full scaling
 */
export const moderateScale = (size: number, factor = 0.5): number => {
  return Math.round(size + (scale(size) - size) * factor);
};

/**
 * Get responsive font size
 * Ensures fonts don't scale too aggressively on larger devices
 */
export const fontScale = (size: number): number => {
  const scale = Math.min(widthScale, 1.3); // Cap scaling at 130%
  return Math.round(PixelRatio.roundToNearestPixel(size * scale));
};

/**
 * Responsive Image Dimensions
 * Returns width and height that scale with screen size while maintaining aspect ratio
 */
export interface ResponsiveImageSize {
  width: number;
  height: number;
}

/**
 * Get responsive image size based on percentage of screen width
 * @param widthPercent - Percentage of screen width (0-100)
 * @param aspectRatio - Width/Height ratio (e.g., 16/9, 1, 2)
 */
export const getResponsiveImageSize = (
  widthPercent: number,
  aspectRatio = 1,
): ResponsiveImageSize => {
  const width = Math.round((SCREEN_WIDTH * widthPercent) / 100);
  const height = Math.round(width / aspectRatio);
  return {width, height};
};

/**
 * Get responsive size for logo images
 * Calculates optimal logo size based on screen dimensions
 */
export const getLogoSize = (
  type: 'stacked' | 'compact' | 'full' | 'monogram',
): ResponsiveImageSize => {
  switch (type) {
    case 'stacked': {
      // Stacked logo (square-ish, for intro screens)
      // Takes 50% of screen width, maintains aspect ratio ~1:1.2
      const stackedWidth = Math.min(scaleWidth(200), SCREEN_WIDTH * 0.5);
      return {
        width: stackedWidth,
        height: stackedWidth * 1.2,
      };
    }
    case 'compact': {
      // Compact logo (horizontal, for headers/drawer)
      // Takes 45% of screen width, maintains aspect ratio ~3.6:1
      const compactWidth = Math.min(scaleWidth(180), SCREEN_WIDTH * 0.45);
      return {
        width: compactWidth,
        height: compactWidth / 3.6,
      };
    }
    case 'full': {
      // Full logo (horizontal with tagline)
      // Takes 70% of screen width, maintains aspect ratio ~4:1
      const fullWidth = Math.min(scaleWidth(280), SCREEN_WIDTH * 0.7);
      return {
        width: fullWidth,
        height: fullWidth / 4,
      };
    }
    case 'monogram': {
      // Monogram icon (square, for small icons/avatars)
      const monogramSize = scale(40);
      return {
        width: monogramSize,
        height: monogramSize,
      };
    }
    default:
      return {width: 100, height: 100};
  }
};

/**
 * Common responsive image sizes
 */
export const ImageSizes = {
  // Icons
  iconSmall: scale(24),
  iconMedium: scale(32),
  iconLarge: scale(48),
  iconXLarge: scale(64),

  // Avatars
  avatarSmall: scale(32),
  avatarMedium: scale(48),
  avatarLarge: scale(64),
  avatarXLarge: scale(96),

  // Tab icons
  tabIcon: scale(40),

  // Logos
  logoCompactWidth: scaleWidth(180),
  logoCompactHeight: scaleHeight(50),
  logoStackedWidth: scaleWidth(200),
  logoStackedHeight: scaleHeight(240),

  // Screen dimensions
  screenWidth: SCREEN_WIDTH,
  screenHeight: SCREEN_HEIGHT,
};

/**
 * Check if device is a tablet
 */
export const isTablet = (): boolean => {
  const pixelDensity = PixelRatio.get();
  const adjustedWidth = SCREEN_WIDTH * pixelDensity;
  const adjustedHeight = SCREEN_HEIGHT * pixelDensity;
  const diagonal = Math.sqrt(Math.pow(adjustedWidth, 2) + Math.pow(adjustedHeight, 2));
  // Tablets typically have a diagonal > 1100 in adjusted pixels
  return diagonal >= 1100 && Math.min(SCREEN_WIDTH, SCREEN_HEIGHT) >= 600;
};

/**
 * Check if device is a small phone (iPhone SE, etc.)
 */
export const isSmallDevice = (): boolean => {
  return SCREEN_HEIGHT < 700;
};

/**
 * Check if device is a large phone (iPhone Pro Max, etc.)
 */
export const isLargeDevice = (): boolean => {
  return SCREEN_HEIGHT > 900;
};

export default {
  scaleWidth,
  scaleHeight,
  scale,
  moderateScale,
  fontScale,
  getResponsiveImageSize,
  getLogoSize,
  ImageSizes,
  isTablet,
  isSmallDevice,
  isLargeDevice,
  SCREEN_WIDTH,
  SCREEN_HEIGHT,
};
