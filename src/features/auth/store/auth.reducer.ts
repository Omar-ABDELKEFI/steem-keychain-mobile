/**
 * Auth Reducer
 */

import {Auth, ActionPayload} from '@/shared/types/actions.interfaces';
import {SET_AUTH, RESET_AUTH, AuthState} from '@/features/auth/store/auth.actions';

export const SET_IGNORE_BIOMETRICS = 'SET_IGNORE_BIOMETRICS';

interface FullAuthState extends Auth {
  isUnlocked: boolean;
  hasAccounts: boolean;
  lastUnlock?: number;
}

const initialState: FullAuthState = {
  ignoreNextBiometrics: false,
  isUnlocked: false,
  hasAccounts: false,
};

type AuthAction = ActionPayload<string | boolean | null | Partial<AuthState>>;

const authReducer = (state: FullAuthState = initialState, action: AuthAction): FullAuthState => {
  switch (action.type) {
    case SET_IGNORE_BIOMETRICS:
      return {
        ...state,
        ignoreNextBiometrics: action.payload as boolean,
      };

    case SET_AUTH:
      return {
        ...state,
        ...(action.payload as Partial<AuthState>),
      };

    case RESET_AUTH:
      return {
        ...initialState,
      };

    default:
      return state;
  }
};

export default authReducer;
