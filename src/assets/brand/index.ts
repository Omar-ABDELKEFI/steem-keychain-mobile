/**
 * Brand Assets Index
 *
 * Centralized exports for all Steem Keychain brand logos.
 * Use these for headers, splash screens, marketing, and branding.
 */

// Full logos (horizontal layout with icon + text + tagline)
import LogoFullDark from './logo-full-dark.png';
export {LogoFullDark};
import LogoFullLight from './logo-full-light.png';
export {LogoFullLight};

// Compact logo (icon + text only, no tagline)
import LogoCompact from './logo-compact.png';
export {LogoCompact};

// Stacked logo (vertical layout for splash screens)
import LogoStacked from './logo-stacked.png';
export {LogoStacked};

// Wordmark only (text "KEYCHAIN" without icon)
import LogoWordmark from './logo-wordmark.png';
export {LogoWordmark};

// Monogram icon (circular key icon for avatars/placeholders)
import MonogramIcon from './monogram-icon.png';
export {MonogramIcon};

/**
 * Brand Assets Object
 * Use this for dynamic access by key name
 */
export const BrandAssets = {
  logoFullDark: LogoFullDark,
  logoFullLight: LogoFullLight,
  logoCompact: LogoCompact,
  logoStacked: LogoStacked,
  logoWordmark: LogoWordmark,
  monogramIcon: MonogramIcon,
} as const;

export type BrandAssetKey = keyof typeof BrandAssets;
