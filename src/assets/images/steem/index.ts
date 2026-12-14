/**
 * Token Icons Index
 *
 * SVG icons for Steem blockchain tokens.
 * These are imported as React components via react-native-svg-transformer.
 */

import SteemLogo from './steem-logo.svg';
import SbdLogo from './sbd-logo.svg';
import SpLogo from './sp-logo.svg';

export {SteemLogo, SbdLogo, SpLogo};

/**
 * Token Icon Map
 * Use this for dynamic token icon rendering by symbol
 */
export const TokenIconMap = {
  STEEM: SteemLogo,
  SBD: SbdLogo,
  SP: SpLogo,
} as const;

export type TokenSymbol = keyof typeof TokenIconMap;
