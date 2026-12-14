/**
 * Browser Reducer
 */

import {Browser, BrowserPayload, ActionPayload, Tab} from '@/shared/types/actions.interfaces';
import {BROWSER_DAPPS} from '@/config/endpoints';

export const ADD_TO_BROWSER_HISTORY = 'ADD_TO_BROWSER_HISTORY';
export const REMOVE_FROM_HISTORY = 'REMOVE_FROM_HISTORY';
export const CLEAR_BROWSER_HISTORY = 'CLEAR_BROWSER_HISTORY';
export const ADD_BROWSER_TAB = 'ADD_BROWSER_TAB';
export const CLOSE_BROWSER_TAB = 'CLOSE_BROWSER_TAB';
export const UPDATE_BROWSER_TAB = 'UPDATE_BROWSER_TAB';
export const SET_ACTIVE_BROWSER_TAB = 'SET_ACTIVE_BROWSER_TAB';
export const SET_BROWSER_FOCUS = 'SET_BROWSER_FOCUS';
export const ADD_FAVORITE = 'ADD_FAVORITE';
export const REMOVE_FAVORITE = 'REMOVE_FAVORITE';
export const SET_FAVORITES = 'SET_FAVORITES';
export const SET_SHOW_MANAGEMENT = 'SET_SHOW_MANAGEMENT';

let tabIdCounter = 0;

const initialState: Browser = {
  history: [],
  favorites: [],
  tabs: [],
  activeTab: null,
  shouldFocus: false,
  showManagement: false,
};

type BrowserAction = ActionPayload<BrowserPayload>;

const browserReducer = (state: Browser = initialState, action: BrowserAction): Browser => {
  switch (action.type) {
    case ADD_TO_BROWSER_HISTORY: {
      const newHistoryItem = action.payload?.history;
      if (!newHistoryItem) {
        return state;
      }
      // Remove duplicate if exists
      const filteredHistory = state.history.filter(h => h.url !== newHistoryItem.url);
      return {
        ...state,
        history: [newHistoryItem, ...filteredHistory].slice(0, 100), // Keep last 100
      };
    }

    case REMOVE_FROM_HISTORY: {
      const urlToRemove = action.payload?.url;
      return {
        ...state,
        history: state.history.filter(h => h.url !== urlToRemove),
      };
    }

    case CLEAR_BROWSER_HISTORY: {
      return {
        ...state,
        history: [],
      };
    }

    case ADD_BROWSER_TAB: {
      const newTab: Tab = {
        id: Date.now() + ++tabIdCounter,
        url:
          action.payload?.url ||
          BROWSER_DAPPS.find(d => d.name === 'Steemit')?.url ||
          'https://steemit.com',
        name: '',
      };
      return {
        ...state,
        tabs: [...state.tabs, newTab],
        activeTab: newTab.id,
      };
    }

    case CLOSE_BROWSER_TAB: {
      const tabIdToClose = action.payload?.id;
      const remainingTabs = state.tabs.filter(t => t.id !== tabIdToClose);
      let newActiveTab = state.activeTab;
      if (state.activeTab === tabIdToClose) {
        newActiveTab = remainingTabs.length > 0 ? remainingTabs[0].id : null;
      }
      return {
        ...state,
        tabs: remainingTabs,
        activeTab: newActiveTab,
      };
    }

    case UPDATE_BROWSER_TAB: {
      const tabId = action.payload?.id;
      const tabData = action.payload?.data;
      if (!tabId || !tabData) {
        return state;
      }
      return {
        ...state,
        tabs: state.tabs.map(t => (t.id === tabId ? {...t, ...tabData} : t)),
      };
    }

    case SET_ACTIVE_BROWSER_TAB: {
      return {
        ...state,
        activeTab: action.payload?.id ?? null,
      };
    }

    case SET_BROWSER_FOCUS: {
      return {
        ...state,
        shouldFocus: action.payload?.shouldFocus ?? false,
      };
    }

    case ADD_FAVORITE: {
      const newFavorite = action.payload?.favorite;
      if (!newFavorite) {
        return state;
      }
      // Check if already exists
      if (state.favorites.find(f => f.url === newFavorite.url)) {
        return state;
      }
      return {
        ...state,
        favorites: [...state.favorites, newFavorite],
      };
    }

    case REMOVE_FAVORITE: {
      const favoriteUrl = action.payload?.url;
      return {
        ...state,
        favorites: state.favorites.filter(f => f.url !== favoriteUrl),
      };
    }

    case SET_FAVORITES: {
      return {
        ...state,
        favorites: action.payload?.favorites || [],
      };
    }

    case SET_SHOW_MANAGEMENT: {
      return {
        ...state,
        showManagement: action.payload?.showManagement ?? false,
      };
    }

    default:
      return state;
  }
};

export default browserReducer;
