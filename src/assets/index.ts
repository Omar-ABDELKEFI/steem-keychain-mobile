/**
 * Assets Index
 *
 * Main entry point for all Steem Keychain Mobile assets.
 * Import from 'src/assets' for easy access.
 */

// Re-export all image assets
export * from './images';

// Re-export brand assets directly for convenience
export {
  LogoFullDark,
  LogoFullLight,
  LogoCompact,
  LogoStacked,
  LogoWordmark,
  MonogramIcon,
  BrandAssets,
  type BrandAssetKey,
} from './brand';
