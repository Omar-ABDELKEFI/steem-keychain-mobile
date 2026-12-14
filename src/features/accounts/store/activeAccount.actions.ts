/**
 * Active Account Actions
 *
 * Redux actions for managing the currently active account.
 */

import {Dispatch} from 'redux';
import {Logger} from '@/services/logging';
import {SteemClient} from '@/services/steem/SteemClient';
import {SteemAccount} from '@/shared/types/steem.types';
import {SET_LAST_ACCOUNT} from '@/features/accounts/store/lastAccount.reducer';

import {ActionPayload} from '@/shared/types/actions.interfaces';

// Action Types
export const SET_ACTIVE_ACCOUNT = 'SET_ACTIVE_ACCOUNT';
export const CLEAR_ACTIVE_ACCOUNT = 'CLEAR_ACTIVE_ACCOUNT';
export const UPDATE_ACTIVE_ACCOUNT = 'UPDATE_ACTIVE_ACCOUNT';
export const PATCH_ACTIVE_ACCOUNT = 'PATCH_ACTIVE_ACCOUNT';
export const ADJUST_ACTIVE_ACCOUNT_BALANCES = 'ADJUST_ACTIVE_ACCOUNT_BALANCES';
export const TOGGLE_ACTIVE_ACCOUNT_WITNESS_VOTE = 'TOGGLE_ACTIVE_ACCOUNT_WITNESS_VOTE';

export type AssetBalanceField =
  'balance' | 'sbd_balance' | 'savings_balance' | 'savings_sbd_balance';

export interface AssetBalanceDelta {
  field: AssetBalanceField;
  delta: number;
  symbol: 'STEEM' | 'SBD';
}

// Action Interfaces
interface SetActiveAccountAction {
  type: typeof SET_ACTIVE_ACCOUNT;
  payload: {
    name: string;
    account?: SteemAccount;
  };
}

interface ClearActiveAccountAction {
  type: typeof CLEAR_ACTIVE_ACCOUNT;
}

interface UpdateActiveAccountAction extends ActionPayload<{account: SteemAccount}> {
  type: typeof UPDATE_ACTIVE_ACCOUNT;
  payload: {
    account: SteemAccount;
  };
}

interface PatchActiveAccountAction extends ActionPayload<{
  accountName: string;
  fields: Partial<SteemAccount>;
}> {
  type: typeof PATCH_ACTIVE_ACCOUNT;
  payload: {
    accountName: string;
    fields: Partial<SteemAccount>;
  };
}

interface AdjustActiveAccountBalancesAction extends ActionPayload<{
  accountName: string;
  deltas: AssetBalanceDelta[];
}> {
  type: typeof ADJUST_ACTIVE_ACCOUNT_BALANCES;
  payload: {
    accountName: string;
    deltas: AssetBalanceDelta[];
  };
}

interface ToggleActiveAccountWitnessVoteAction extends ActionPayload<{
  accountName: string;
  witnessName: string;
  approve: boolean;
}> {
  type: typeof TOGGLE_ACTIVE_ACCOUNT_WITNESS_VOTE;
  payload: {
    accountName: string;
    witnessName: string;
    approve: boolean;
  };
}

export type ActiveAccountActionTypes =
  | SetActiveAccountAction
  | ClearActiveAccountAction
  | UpdateActiveAccountAction
  | PatchActiveAccountAction
  | AdjustActiveAccountBalancesAction
  | ToggleActiveAccountWitnessVoteAction;

/**
 * Sequence counter to prevent stale account switches/refreshes from overwriting newer ones.
 * Per-account mutation counters prevent a stale RPC refresh for account X from overwriting
 * local optimistic mutations for account X without canceling an in-flight switch to account Y.
 */
let accountSequence = 0;
const mutationSeqByAccount = new Map<string, number>();

const bumpAccountMutation = (accountName?: string): void => {
  if (!accountName) {
    return;
  }
  const key = accountName.toLowerCase();
  mutationSeqByAccount.set(key, (mutationSeqByAccount.get(key) ?? 0) + 1);
};

/**
 * Set the active account and fetch its data from the blockchain
 */
export const setActiveAccount = (name: string) => {
  return async (dispatch: Dispatch, getState?: () => {activeAccount?: {name?: string}}) => {
    const seq = ++accountSequence;
    const normalizedName = name.toLowerCase();
    const mutationAtStart = mutationSeqByAccount.get(normalizedName) ?? 0;

    try {
      // Update last account for persistence
      dispatch({
        type: SET_LAST_ACCOUNT,
        payload: {name},
      });

      // Switch the active account name immediately (clearing the previous account's
      // chain data) so the UI/operations never act on, or display, the old account
      // while the network request is in flight.
      if (getState?.().activeAccount?.name?.toLowerCase() !== normalizedName) {
        dispatch({
          type: SET_ACTIVE_ACCOUNT,
          payload: {name},
        });
      }

      const account = await SteemClient.getInstance().getAccount(name);

      // Guard: discard if a newer switch/refresh or same-account mutation ran while fetching
      if (
        seq !== accountSequence ||
        (mutationSeqByAccount.get(normalizedName) ?? 0) !== mutationAtStart
      ) {
        return;
      }

      if (account) {
        dispatch({
          type: SET_ACTIVE_ACCOUNT,
          payload: {
            name,
            account,
          },
        });
      } else {
        // Account not found on chain, set with name only
        dispatch({
          type: SET_ACTIVE_ACCOUNT,
          payload: {name},
        });
      }
    } catch (error) {
      if (seq !== accountSequence) {
        return;
      }
      if (__DEV__) {
        Logger.error('Error fetching account', error);
      }
      dispatch({
        type: SET_ACTIVE_ACCOUNT,
        payload: {name},
      });
    }
  };
};

/**
 * Refresh the active account data
 */
export const refreshActiveAccount = () => {
  return async (dispatch: Dispatch, getState: () => {activeAccount: {name?: string}}) => {
    const {activeAccount} = getState();

    if (!activeAccount?.name) {
      return;
    }

    const seq = ++accountSequence;
    const normalizedName = activeAccount.name.toLowerCase();
    const mutationAtStart = mutationSeqByAccount.get(normalizedName) ?? 0;

    try {
      const account = await SteemClient.getInstance().getAccount(activeAccount.name);

      // Guard: discard if a newer request or local mutation ran while we were fetching
      if (
        seq !== accountSequence ||
        (mutationSeqByAccount.get(normalizedName) ?? 0) !== mutationAtStart
      ) {
        return;
      }

      if (account) {
        dispatch({
          type: UPDATE_ACTIVE_ACCOUNT,
          payload: {account},
        });
      }
    } catch (error) {
      if (seq !== accountSequence) {
        return;
      }
      if (__DEV__) {
        Logger.error('Error refreshing account', error);
      }
    }
  };
};

/**
 * Update cached active account fields optimistically (e.g., after local broadcast)
 * scoped to that account so an earlier RPC read cannot overwrite it without breaking
 * an in-flight account switch.
 */
export const updateActiveAccount = (account: SteemAccount): UpdateActiveAccountAction => {
  bumpAccountMutation(account?.name);
  return {
    type: UPDATE_ACTIVE_ACCOUNT,
    payload: {account},
  };
};

/**
 * Optimistically patch specific fields of the currently active account only if its name
 * matches `accountName`, preventing stale broadcasts from overwriting another switched account.
 */
export const patchActiveAccount = (
  accountName: string,
  fields: Partial<SteemAccount>,
): PatchActiveAccountAction => {
  bumpAccountMutation(accountName);
  return {
    type: PATCH_ACTIVE_ACCOUNT,
    payload: {accountName, fields},
  };
};

/**
 * Atomically apply signed asset balance deltas to the latest cached active account state,
 * touching only the specified fields so concurrent refreshes or unrelated currencies are preserved.
 */
export const adjustActiveAccountBalances = (
  accountName: string,
  deltas: AssetBalanceDelta[],
): AdjustActiveAccountBalancesAction => {
  bumpAccountMutation(accountName);
  return {
    type: ADJUST_ACTIVE_ACCOUNT_BALANCES,
    payload: {accountName, deltas},
  };
};

/**
 * Atomically add or remove a witness vote on the latest cached active account state.
 */
export const toggleActiveAccountWitnessVote = (
  accountName: string,
  witnessName: string,
  approve: boolean,
): ToggleActiveAccountWitnessVoteAction => {
  bumpAccountMutation(accountName);
  return {
    type: TOGGLE_ACTIVE_ACCOUNT_WITNESS_VOTE,
    payload: {accountName, witnessName, approve},
  };
};

/**
 * Clear the active account
 */
export const clearActiveAccount = () => ({
  type: CLEAR_ACTIVE_ACCOUNT,
});
