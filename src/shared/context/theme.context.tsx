/**
 * Theme Context
 *
 * Provides theming support for the app with comprehensive design tokens.
 * Brand Colors: Teal (#00D4AA) → Purple (#8B5CF6) gradient
 */

import React, {createContext, useContext, ReactNode, useCallback} from 'react';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {setPreferences} from '@/features/settings/store/preferences.actions';
import {
  Brand,
  Colors,
  DarkTheme,
  LightTheme,
  ThemeColors,
  Gradients,
  TokenColors,
  Semantic,
} from '@/shared/styles/theme/colors';

export type {ThemeColors};

/**
 * Theme context value interface
 */
interface ThemeContextValue {
  /** Complete theme tokens */
  theme: ThemeColors;
  /** Raw colors for semantic use */
  colors: typeof Colors;
  /** Brand colors */
  brand: typeof Brand;
  /** Gradient presets */
  gradients: typeof Gradients;
  /** Token colors (STEEM, SBD, SP) */
  tokenColors: typeof TokenColors;
  /** Whether dark mode is active */
  isDark: boolean;
  /** Toggle between dark and light theme */
  toggleTheme: () => void;
  /** Set dark mode explicitly */
  setDarkMode: (dark: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

/**
 * Theme provider props
 */
interface ThemeProviderProps {
  children: ReactNode;
}

/**
 * Theme Provider Component
 */
export const ThemeProvider: React.FC<ThemeProviderProps> = ({children}) => {
  const dispatch = useAppDispatch();
  const preferences = useAppSelector(state => state.preferences);

  // Use persisted preference, default to dark mode
  const isDark = preferences?.darkMode ?? true;

  const theme = isDark ? DarkTheme : LightTheme;

  const toggleTheme = useCallback(() => {
    dispatch(setPreferences({darkMode: !isDark}));
  }, [dispatch, isDark]);

  const setDarkMode = useCallback(
    (dark: boolean) => {
      dispatch(setPreferences({darkMode: dark}));
    },
    [dispatch],
  );

  const contextValue = React.useMemo(
    () => ({
      theme: theme as ThemeColors,
      colors: Colors,
      brand: Brand,
      gradients: Gradients,
      tokenColors: TokenColors,
      isDark,
      toggleTheme,
      setDarkMode,
    }),
    [theme, isDark, toggleTheme, setDarkMode],
  );

  return <ThemeContext.Provider value={contextValue}>{children}</ThemeContext.Provider>;
};

/**
 * Hook to use theme context
 */
export const useTheme = (): ThemeContextValue => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

// Export themes for direct use if needed
export {DarkTheme, LightTheme, Colors, Brand, Gradients, TokenColors, Semantic};
