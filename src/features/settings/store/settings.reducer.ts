/**
 * Settings Reducer
 */

import {Settings, SettingsPayload, ActionPayload} from '@/shared/types/actions.interfaces';
import {SteemConfig} from '@/config/steem.config';

export const SET_SETTINGS = 'SET_SETTINGS';
export const UPDATE_SETTINGS = 'UPDATE_SETTINGS';
export const SET_RPC = 'SET_RPC';

export const RESET_SETTINGS = 'RESET_SETTINGS';

const initialState: Settings = {
  rpc: {
    uri: SteemConfig.DEFAULT_RPC,
  },

  mobileSettings: {
    platformRelevantFeatures: {},
  },
};

import {Rpc} from '@/shared/types/actions.interfaces';

interface SetSettingsAction extends ActionPayload<Settings> {
  type: typeof SET_SETTINGS;
}
interface UpdateSettingsAction extends ActionPayload<SettingsPayload> {
  type: typeof UPDATE_SETTINGS;
}
interface SetRpcAction extends ActionPayload<{rpc: Rpc}> {
  type: typeof SET_RPC;
}
interface ResetSettingsAction extends ActionPayload<undefined> {
  type: typeof RESET_SETTINGS;
}

type SettingsAction =
  | SetSettingsAction
  | UpdateSettingsAction
  | SetRpcAction
  | ResetSettingsAction
  | {type: string; payload?: unknown};

const settingsReducer = (state: Settings = initialState, action: SettingsAction): Settings => {
  switch (action.type) {
    case SET_SETTINGS:
      return (action as SetSettingsAction).payload ?? state;

    case UPDATE_SETTINGS: {
      const payload = (action as UpdateSettingsAction).payload;
      return {
        ...state,
        ...payload,
      };
    }
    case SET_RPC:
      return {
        ...state,
        rpc: (action as SetRpcAction).payload?.rpc || state.rpc,
      };

    case RESET_SETTINGS:
      return initialState;

    default:
      return state;
  }
};

export default settingsReducer;
