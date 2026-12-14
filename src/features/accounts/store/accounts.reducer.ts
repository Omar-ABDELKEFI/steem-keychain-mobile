/**
 * Accounts Reducer
 */

import {Account, ActionPayload} from '@/shared/types/actions.interfaces';
import {
  ADD_ACCOUNT,
  REMOVE_ACCOUNT,
  UPDATE_ACCOUNT,
  LOAD_ACCOUNTS,
  ADD_KEY_TO_ACCOUNT,
  REMOVE_KEY_FROM_ACCOUNT,
  CLEAR_ACCOUNTS,
} from './accounts.types';

const initialState: Account[] = [];

import {AccountKeys} from '@/shared/types/actions.interfaces';

interface LoadAccountsAction extends ActionPayload<{accounts: Account[]}> {
  type: typeof LOAD_ACCOUNTS;
}
interface AddAccountAction extends ActionPayload<{account: Account}> {
  type: typeof ADD_ACCOUNT;
}
interface RemoveAccountAction extends ActionPayload<{name: string}> {
  type: typeof REMOVE_ACCOUNT;
}
interface UpdateAccountAction extends ActionPayload<{account: Account}> {
  type: typeof UPDATE_ACCOUNT;
}
interface AddKeyToAccountAction extends ActionPayload<{
  name: string;
  keyType: keyof AccountKeys;
  key: string;
}> {
  type: typeof ADD_KEY_TO_ACCOUNT;
}
interface RemoveKeyFromAccountAction extends ActionPayload<{
  name: string;
  keyType: keyof AccountKeys;
}> {
  type: typeof REMOVE_KEY_FROM_ACCOUNT;
}
interface ClearAccountsAction extends ActionPayload<undefined> {
  type: typeof CLEAR_ACCOUNTS;
}

type AccountsAction =
  | LoadAccountsAction
  | AddAccountAction
  | RemoveAccountAction
  | UpdateAccountAction
  | AddKeyToAccountAction
  | RemoveKeyFromAccountAction
  | ClearAccountsAction;

const accountsReducer = (state: Account[] = initialState, action: AccountsAction): Account[] => {
  switch (action.type) {
    case LOAD_ACCOUNTS:
      return action.payload?.accounts ?? state;

    case ADD_ACCOUNT: {
      if (!action.payload?.account) {
        return state;
      }
      const newAccount = action.payload.account;
      // Don't add if already exists
      if (state.find(a => a.name === newAccount.name)) {
        return state;
      }
      return [...state, newAccount];
    }

    case REMOVE_ACCOUNT: {
      if (!action.payload?.name) {
        return state;
      }
      const nameToRemove = action.payload.name;
      return state.filter(a => a.name !== nameToRemove);
    }

    case UPDATE_ACCOUNT: {
      if (!action.payload?.account) {
        return state;
      }
      const updatedAccount = action.payload.account;
      return state.map(a => (a.name === updatedAccount.name ? updatedAccount : a));
    }

    case ADD_KEY_TO_ACCOUNT: {
      if (!action.payload) {
        return state;
      }
      const {name: addKeyName, keyType: addKeyType, key} = action.payload;
      return state.map(a => {
        if (a.name === addKeyName) {
          return {
            ...a,
            keys: {
              ...a.keys,
              [addKeyType]: key,
            },
          };
        }
        return a;
      });
    }

    case REMOVE_KEY_FROM_ACCOUNT: {
      if (!action.payload) {
        return state;
      }
      const {name: removeKeyName, keyType: removeKeyType} = action.payload;
      return state.map(a => {
        if (a.name === removeKeyName && a.keys) {
          const newKeys = {...a.keys};
          Reflect.deleteProperty(newKeys, removeKeyType);
          return {
            ...a,
            keys: newKeys,
          };
        }
        return a;
      });
    }

    case CLEAR_ACCOUNTS:
      return [];

    default:
      return state;
  }
};

export default accountsReducer;
