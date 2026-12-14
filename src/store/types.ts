import {ThunkDispatch} from 'redux-thunk';
import {ActionPayload} from '@/shared/types/actions.interfaces';
import reducers from './reducers';

export type RootState = ReturnType<typeof reducers>;
export type AppDispatch = ThunkDispatch<RootState, unknown, ActionPayload<unknown>>;
