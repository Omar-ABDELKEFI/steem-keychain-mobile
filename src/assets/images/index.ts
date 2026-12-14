/**
 * Images Index
 *
 * Centralized exports for all image assets in Steem Keychain Mobile.
 * Import from this file for easy access to all assets.
 */

// Brand Assets
export * from '../brand';
export {BrandAssets, type BrandAssetKey} from '../brand';

// Token Icons (SVG)
export * from './steem';
export {TokenIconMap, type TokenSymbol} from './steem';

// Empty State Illustrations
export * from './empty-states';
export {EmptyStateMap, type EmptyStateType} from './empty-states';

// App Icons (used by Expo config)
import AppIcon from './icon.png';
export {AppIcon};
import SplashImage from './splash.png';
export {SplashImage};
import AdaptiveIcon from './adaptive-icon.png';
export {AdaptiveIcon};
import Favicon from './favicon.png';
export {Favicon};
