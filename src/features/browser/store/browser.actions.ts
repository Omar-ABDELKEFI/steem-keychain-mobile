/**
 * Browser Actions
 *
 * Action creators for browser state management.
 */

import {Page, Tab} from '@/shared/types/actions.interfaces';
import {
  ADD_TO_BROWSER_HISTORY,
  REMOVE_FROM_HISTORY,
  CLEAR_BROWSER_HISTORY,
  ADD_BROWSER_TAB,
  CLOSE_BROWSER_TAB,
  UPDATE_BROWSER_TAB,
  SET_ACTIVE_BROWSER_TAB,
  SET_BROWSER_FOCUS,
  ADD_FAVORITE,
  REMOVE_FAVORITE,
  SET_FAVORITES,
  SET_SHOW_MANAGEMENT,
} from '@/features/browser/store/browser.reducer';

/**
 * Add a page to browser history
 */
export const addToHistory = (page: Page) => ({
  type: ADD_TO_BROWSER_HISTORY,
  payload: {history: page},
});

/**
 * Remove a single page from browser history
 */
export const removeFromHistory = (url: string) => ({
  type: REMOVE_FROM_HISTORY,
  payload: {url},
});

/**
 * Clear all browser history
 */
export const clearHistory = () => ({
  type: CLEAR_BROWSER_HISTORY,
});

/**
 * Add a new browser tab
 */
export const addBrowserTab = (url?: string) => ({
  type: ADD_BROWSER_TAB,
  payload: {url},
});

/**
 * Close a browser tab
 */
export const closeBrowserTab = (id: number) => ({
  type: CLOSE_BROWSER_TAB,
  payload: {id},
});

/**
 * Update a browser tab's data
 */
export const updateBrowserTab = (id: number, data: Partial<Tab>) => ({
  type: UPDATE_BROWSER_TAB,
  payload: {id, data},
});

/**
 * Set the active browser tab
 */
export const setActiveBrowserTab = (id: number | null) => ({
  type: SET_ACTIVE_BROWSER_TAB,
  payload: {id},
});

/**
 * Set browser focus state
 */
export const setBrowserFocus = (shouldFocus: boolean) => ({
  type: SET_BROWSER_FOCUS,
  payload: {shouldFocus},
});

/**
 * Add a page to favorites
 */
export const addFavorite = (favorite: Page) => ({
  type: ADD_FAVORITE,
  payload: {favorite},
});

/**
 * Remove a page from favorites
 */
export const removeFavorite = (url: string) => ({
  type: REMOVE_FAVORITE,
  payload: {url},
});

/**
 * Set all favorites (for restoration)
 */
export const setFavorites = (favorites: Page[]) => ({
  type: SET_FAVORITES,
  payload: {favorites},
});

/**
 * Set tab management UI visibility
 */
export const setShowManagement = (showManagement: boolean) => ({
  type: SET_SHOW_MANAGEMENT,
  payload: {showManagement},
});
