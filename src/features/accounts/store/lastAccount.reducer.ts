/**
 * Last Account Reducer
 */

import {LastAccount, ActionPayload} from '@/shared/types/actions.interfaces';

export const SET_LAST_ACCOUNT = 'SET_LAST_ACCOUNT';
export const CLEAR_LAST_ACCOUNT = 'CLEAR_LAST_ACCOUNT';

const initialState: LastAccount = {
  has: false,
  name: undefined,
};

type LastAccountAction = ActionPayload<LastAccount>;

const lastAccountReducer = (
  state: LastAccount = initialState,
  action: LastAccountAction,
): LastAccount => {
  switch (action.type) {
    case SET_LAST_ACCOUNT:
      return {
        has: true,
        name: action.payload?.name,
      };

    case CLEAR_LAST_ACCOUNT:
      return initialState;

    default:
      return state;
  }
};

export default lastAccountReducer;
