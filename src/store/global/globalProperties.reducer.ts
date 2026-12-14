/**
 * Global Properties Reducer
 */

import {GlobalProperties, ActionPayload} from '@/shared/types/actions.interfaces';
import {
  SET_GLOBAL_PROPERTIES,
  SET_LOADING_PROPERTIES,
  SET_PRICE,
  SET_CURRENCY_RATES,
} from './globalProperties.actions';
import {PriceData} from '@/services/PriceService';
import {CurrencyRate} from '@/services/CurrencyService';
import {DynamicGlobalProperties, RewardFund} from '@/shared/types/steem.types';

export const SET_REWARD_FUND = 'SET_REWARD_FUND';
export const CLEAR_GLOBAL_PROPERTIES = 'CLEAR_GLOBAL_PROPERTIES';

interface FullGlobalPropertiesState extends Omit<GlobalProperties, 'price'> {
  loading?: boolean;
  price: PriceData | null;
  currencyRates: Record<string, CurrencyRate> | null;
}

const initialState: FullGlobalPropertiesState = {
  globals: undefined,
  price: null,
  rewardFund: undefined,
  loading: false,
  currencyRates: null,
};

/** Discriminated action types for the global properties reducer */
type GlobalPropertiesAction =
  | {type: typeof SET_GLOBAL_PROPERTIES; payload: {properties: DynamicGlobalProperties}}
  | {type: typeof SET_LOADING_PROPERTIES; payload: boolean}
  | {type: typeof SET_PRICE; payload: PriceData}
  | {type: typeof SET_CURRENCY_RATES; payload: Record<string, CurrencyRate>}
  | {type: typeof SET_REWARD_FUND; payload: RewardFund}
  | {type: typeof CLEAR_GLOBAL_PROPERTIES}
  | ActionPayload<unknown>;

const globalPropertiesReducer = (
  state: FullGlobalPropertiesState = initialState,
  action: GlobalPropertiesAction,
): FullGlobalPropertiesState => {
  switch (action.type) {
    case SET_GLOBAL_PROPERTIES: {
      const payload = (action as {payload: unknown}).payload as {
        properties: DynamicGlobalProperties;
      };
      return {
        ...state,
        globals: payload?.properties || state.globals,
        loading: false,
      };
    }

    case SET_LOADING_PROPERTIES:
      return {
        ...state,
        loading: (action as {payload: unknown}).payload as boolean,
      };

    case SET_PRICE:
      return {
        ...state,
        price: (action as {payload: unknown}).payload as PriceData,
      };

    case SET_CURRENCY_RATES:
      return {
        ...state,
        currencyRates: (action as {payload: unknown}).payload as Record<string, CurrencyRate>,
      };

    case SET_REWARD_FUND:
      return {
        ...state,
        rewardFund: (action as {payload: unknown}).payload as RewardFund,
      };

    case CLEAR_GLOBAL_PROPERTIES:
      return initialState;

    default:
      return state;
  }
};

export default globalPropertiesReducer;
