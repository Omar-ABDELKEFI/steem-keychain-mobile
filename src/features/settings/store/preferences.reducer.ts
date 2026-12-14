/**
 * Preferences Reducer
 */

import {Preferences, ActionPayload} from '@/shared/types/actions.interfaces';
import {
  SET_PREFERENCES,
  RESET_PREFERENCES,
  defaultPreferences,
  PreferencesState,
} from '@/features/settings/store/preferences.actions';

export const ADD_HIDDEN_TOKEN = 'ADD_HIDDEN_TOKEN';
export const REMOVE_HIDDEN_TOKEN = 'REMOVE_HIDDEN_TOKEN';
export const ADD_FAVORITE_USER = 'ADD_FAVORITE_USER';
export const REMOVE_FAVORITE_USER = 'REMOVE_FAVORITE_USER';

interface FullPreferencesState extends Preferences, PreferencesState {}

const initialState: FullPreferencesState = {
  hiddenTokens: [],
  favoriteUsers: [],
  ...defaultPreferences,
};

type PreferencesAction = ActionPayload<Partial<FullPreferencesState> | string>;

const preferencesReducer = (
  state: FullPreferencesState = initialState,
  action: PreferencesAction,
): FullPreferencesState => {
  switch (action.type) {
    case SET_PREFERENCES:
      return {
        ...state,
        ...(action.payload as Partial<FullPreferencesState>),
      };

    case RESET_PREFERENCES:
      return initialState;

    case ADD_HIDDEN_TOKEN: {
      const tokenToHide = action.payload as string;
      if (state.hiddenTokens.includes(tokenToHide)) {
        return state;
      }
      return {
        ...state,
        hiddenTokens: [...state.hiddenTokens, tokenToHide],
      };
    }

    case REMOVE_HIDDEN_TOKEN: {
      const tokenToShow = action.payload as string;
      return {
        ...state,
        hiddenTokens: state.hiddenTokens.filter(t => t !== tokenToShow),
      };
    }

    case ADD_FAVORITE_USER: {
      const userToAdd = action.payload as string;
      if (state.favoriteUsers.includes(userToAdd)) {
        return state;
      }
      return {
        ...state,
        favoriteUsers: [...state.favoriteUsers, userToAdd],
      };
    }

    case REMOVE_FAVORITE_USER: {
      const userToRemove = action.payload as string;
      return {
        ...state,
        favoriteUsers: state.favoriteUsers.filter(u => u !== userToRemove),
      };
    }

    default:
      return state;
  }
};

export default preferencesReducer;
