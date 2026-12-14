/**
 * Auth Actions
 *
 * Redux actions for authentication state.
 */

// Action Types
export const SET_AUTH = 'SET_AUTH';
export const RESET_AUTH = 'RESET_AUTH';

// Auth State Interface
export interface AuthState {
  isUnlocked: boolean;
  hasAccounts: boolean;
  lastUnlock?: number;
}

// Action Interfaces
interface SetAuthAction {
  type: typeof SET_AUTH;
  payload: Partial<AuthState>;
}

interface ResetAuthAction {
  type: typeof RESET_AUTH;
}

export type AuthActionTypes = SetAuthAction | ResetAuthAction;

/**
 * Set authentication state
 */
export const setAuth = (authState: Partial<AuthState>) => ({
  type: SET_AUTH,
  payload: authState,
});

/**
 * Reset authentication state (used during full wallet wipe/reset;
 * use setAuth({isUnlocked: false}) to lock while keeping accounts).
 */
export const resetAuth = () => ({
  type: RESET_AUTH,
});
