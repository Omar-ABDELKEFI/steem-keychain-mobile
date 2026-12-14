/**
 * Global Properties Actions
 *
 * Redux actions for Steem blockchain global properties and price data.
 */

import {Dispatch} from 'redux';
import {Logger} from '@/services/logging';
import {SteemClient} from '@/services/steem/SteemClient';
import {setCachedGlobalProps} from '@/utils/steemLibs.utils';
import {fetchPrice, getCachedPrice, PriceData} from '@/services/PriceService';
import {fetchRates, CurrencyRate} from '@/services/CurrencyService';
import {DynamicGlobalProperties} from '@/shared/types/steem.types';

// Action Types
export const SET_GLOBAL_PROPERTIES = 'SET_GLOBAL_PROPERTIES';
export const SET_LOADING_PROPERTIES = 'SET_LOADING_PROPERTIES';
export const SET_PRICE = 'SET_PRICE';
export const SET_CURRENCY_RATES = 'SET_CURRENCY_RATES';

// Action Interfaces
interface SetGlobalPropertiesAction {
  type: typeof SET_GLOBAL_PROPERTIES;
  payload: {
    properties: DynamicGlobalProperties;
  };
}

interface SetLoadingPropertiesAction {
  type: typeof SET_LOADING_PROPERTIES;
  payload: boolean;
}

interface SetPriceAction {
  type: typeof SET_PRICE;
  payload: PriceData;
}

interface SetCurrencyRatesAction {
  type: typeof SET_CURRENCY_RATES;
  payload: Record<string, CurrencyRate>;
}

export type GlobalPropertiesActionTypes =
  SetGlobalPropertiesAction | SetLoadingPropertiesAction | SetPriceAction | SetCurrencyRatesAction;

/**
 * Load global properties from the blockchain
 */
export const loadGlobalProperties = () => {
  return async (dispatch: Dispatch) => {
    dispatch({
      type: SET_LOADING_PROPERTIES,
      payload: true,
    });

    try {
      const properties = await SteemClient.getInstance().getDynamicGlobalProperties();
      setCachedGlobalProps(properties);

      dispatch({
        type: SET_GLOBAL_PROPERTIES,
        payload: {properties},
      });
    } catch (error) {
      Logger.error('Error loading global properties', error);
    } finally {
      dispatch({
        type: SET_LOADING_PROPERTIES,
        payload: false,
      });
    }
  };
};

/**
 * Load prices using the bulletproof cascading fallback system.
 *
 * Flow:
 * 1. Immediately dispatch cached price (instant display)
 * 2. Fetch live price in background (CoinGecko → Binance → Blockchain)
 * 3. Dispatch live price when ready
 */
export const loadPrices = () => {
  return async (dispatch: Dispatch) => {
    // Step 1: Show cached price instantly (no loading state)
    const cached = await getCachedPrice();
    if (cached && cached.steem > 0) {
      dispatch({
        type: SET_PRICE,
        payload: cached,
      });
    }

    // Step 2: Fetch live price + currency rates in parallel
    const [livePrice, rates] = await Promise.all([fetchPrice(), fetchRates()]);

    if (livePrice.steem > 0) {
      dispatch({
        type: SET_PRICE,
        payload: livePrice,
      });
    }

    if (rates && rates.size > 0) {
      dispatch({
        type: SET_CURRENCY_RATES,
        payload: Object.fromEntries(rates.entries()),
      });
    }
  };
};

/**
 * Load currency rates independently (for manual refresh).
 */
export const loadCurrencyRates = () => {
  return async (dispatch: Dispatch) => {
    const rates = await fetchRates();
    if (rates && rates.size > 0) {
      dispatch({
        type: SET_CURRENCY_RATES,
        payload: Object.fromEntries(rates.entries()),
      });
    }
  };
};

/**
 * Set global properties directly
 */
export const setGlobalProperties = (properties: DynamicGlobalProperties) => ({
  type: SET_GLOBAL_PROPERTIES,
  payload: {properties},
});
