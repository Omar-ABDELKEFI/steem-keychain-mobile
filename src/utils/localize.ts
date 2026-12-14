/**
 * Steem Keychain Mobile - Localization Utilities
 *
 * i18n setup for multi-language support.
 */

import {I18n} from 'i18n-js';
import {getLocales} from 'expo-localization';
import en from '@/locales/en.json';

// Create i18n instance
const i18n = new I18n({
  en,
});

// Get device locale
const deviceLocales = getLocales();
const deviceLocale = deviceLocales?.[0]?.languageCode || 'en';

// Set default locale
i18n.defaultLocale = 'en';
i18n.locale = deviceLocale;
i18n.enableFallback = true;

/**
 * Translates a key to the current locale.
 *
 * @param key - Translation key (dot notation supported)
 * @param options - Interpolation options
 * @returns Translated string
 */
export const translate = (key: string, options?: object): string => {
  return i18n.t(key, options);
};

/**
 * Sets the current locale.
 *
 * @param locale - Locale code (e.g., 'en', 'es', 'fr')
 */
export const setLocale = (locale: string): void => {
  i18n.locale = locale;
};

/**
 * Gets the current locale.
 *
 * @returns Current locale code
 */
export const getLocale = (): string => {
  return i18n.locale;
};

/**
 * Gets available locales.
 *
 * @returns Array of available locale codes
 */
export const getAvailableLocales = (): string[] => {
  return Object.keys(i18n.translations);
};

export default i18n;
