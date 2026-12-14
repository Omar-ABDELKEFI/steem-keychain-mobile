/**
 * Active Account Reducer
 */

import {ActiveAccount} from '@/shared/types/actions.interfaces';
import {
  SET_ACTIVE_ACCOUNT,
  CLEAR_ACTIVE_ACCOUNT,
  UPDATE_ACTIVE_ACCOUNT,
  PATCH_ACTIVE_ACCOUNT,
  ADJUST_ACTIVE_ACCOUNT_BALANCES,
  TOGGLE_ACTIVE_ACCOUNT_WITNESS_VOTE,
  AssetBalanceDelta,
} from '@/features/accounts/store/activeAccount.actions';
import {ResourceCredits, SteemAccount} from '@/shared/types/steem.types';

export const SET_ACTIVE_ACCOUNT_RC = 'SET_ACTIVE_ACCOUNT_RC';

const adjustAssetAmount = (
  asset: string | undefined,
  delta: number,
  symbol: 'STEEM' | 'SBD',
): string => {
  const current = parseFloat(asset?.split(' ')[0] ?? '0');
  const safeCurrent = isNaN(current) ? 0 : current;
  return `${Math.max(0, safeCurrent + delta).toFixed(3)} ${symbol}`;
};

const initialState: ActiveAccount = {};

/** Discriminated action types for the active account reducer */
type ActiveAccountAction =
  | {type: typeof SET_ACTIVE_ACCOUNT; payload: {name: string; account?: ActiveAccount['account']}}
  | {
      type: typeof UPDATE_ACTIVE_ACCOUNT;
      payload: {account: ActiveAccount['account']} | ActiveAccount['account'];
    }
  | {
      type: typeof PATCH_ACTIVE_ACCOUNT;
      payload: {accountName: string; fields: Partial<SteemAccount>};
    }
  | {
      type: typeof ADJUST_ACTIVE_ACCOUNT_BALANCES;
      payload: {accountName: string; deltas: AssetBalanceDelta[]};
    }
  | {
      type: typeof TOGGLE_ACTIVE_ACCOUNT_WITNESS_VOTE;
      payload: {accountName: string; witnessName: string; approve: boolean};
    }
  | {type: typeof SET_ACTIVE_ACCOUNT_RC; payload: ResourceCredits}
  | {type: typeof CLEAR_ACTIVE_ACCOUNT};

const activeAccountReducer = (
  state: ActiveAccount = initialState,
  action: ActiveAccountAction,
): ActiveAccount => {
  switch (action.type) {
    case SET_ACTIVE_ACCOUNT: {
      const {name, account} = action.payload;
      return {
        name,
        account,
      };
    }

    case UPDATE_ACTIVE_ACCOUNT: {
      const updateAction = action;
      const updatePayload = updateAction.payload;
      const updatedAccount =
        updatePayload && typeof updatePayload === 'object' && 'account' in updatePayload
          ? updatePayload.account
          : updatePayload;
      const updatedName =
        updatedAccount &&
        typeof updatedAccount === 'object' &&
        'name' in updatedAccount &&
        typeof updatedAccount.name === 'string'
          ? updatedAccount.name
          : undefined;
      if (state.name && updatedName && state.name.toLowerCase() !== updatedName.toLowerCase()) {
        return state;
      }
      return {
        ...state,
        account: updatedAccount as ActiveAccount['account'],
      };
    }

    case PATCH_ACTIVE_ACCOUNT: {
      const {accountName, fields} = action.payload;
      if (state.name?.toLowerCase() !== accountName.toLowerCase() || !state.account) {
        return state;
      }
      return {
        ...state,
        account: {
          ...state.account,
          ...fields,
        },
      };
    }

    case ADJUST_ACTIVE_ACCOUNT_BALANCES: {
      const {accountName, deltas} = action.payload;
      if (state.name?.toLowerCase() !== accountName.toLowerCase() || !state.account) {
        return state;
      }
      const nextAccount = {...state.account};
      for (const {field, delta, symbol} of deltas) {
        const currentAsset = Reflect.get(nextAccount, field) as string | undefined;
        Reflect.set(nextAccount, field, adjustAssetAmount(currentAsset, delta, symbol));
      }
      return {
        ...state,
        account: nextAccount,
      };
    }

    case TOGGLE_ACTIVE_ACCOUNT_WITNESS_VOTE: {
      const {accountName, witnessName, approve} = action.payload;
      if (state.name?.toLowerCase() !== accountName.toLowerCase() || !state.account) {
        return state;
      }
      const currentVotes = Array.isArray(state.account.witness_votes)
        ? state.account.witness_votes
        : [];
      const nextVotes = approve
        ? currentVotes.includes(witnessName)
          ? currentVotes
          : [...currentVotes, witnessName]
        : currentVotes.filter(w => w !== witnessName);
      return {
        ...state,
        account: {
          ...state.account,
          witness_votes: nextVotes,
          ...(approve && state.account.proxy ? {proxy: ''} : {}),
        },
      };
    }

    case SET_ACTIVE_ACCOUNT_RC:
      return {
        ...state,
        rc: action.payload,
      };

    case CLEAR_ACTIVE_ACCOUNT:
      return {};

    default:
      return state;
  }
};

export default activeAccountReducer;
