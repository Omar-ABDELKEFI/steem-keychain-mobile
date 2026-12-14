/**
 * Registry holding transient imperative callbacks for ModalScreen without
 * storing non-serializable functions or JSX elements inside React Navigation params.
 */

import {RequestError, RequestSuccess} from '@/shared/types/keychain.interface';

export interface ModalCallbackHandlers {
  onForceCloseModal?: () => void;
  sendError?: (obj: RequestError) => void;
  sendResponse?: (obj: RequestSuccess, keep?: boolean) => void;
}

const modalCallbacksRegistry = new Map<string, ModalCallbackHandlers>();

export const registerModalCallbacks = (id: string, handlers: ModalCallbackHandlers): void => {
  modalCallbacksRegistry.set(id, handlers);
};

export const getModalCallbacks = (id?: string): ModalCallbackHandlers | undefined => {
  if (!id) {
    return undefined;
  }
  return modalCallbacksRegistry.get(id);
};

export const unregisterModalCallbacks = (id?: string): void => {
  if (!id) {
    return;
  }
  modalCallbacksRegistry.delete(id);
};
