import {describe, it, expect, jest} from '@jest/globals';
import {
  getModalCallbacks,
  registerModalCallbacks,
  unregisterModalCallbacks,
} from '@/features/browser/utils/modalCallbacks';

describe('modalCallbacks registry', () => {
  it('registers, retrieves, and unregisters transient modal handlers by modalId', () => {
    const onForceCloseModal = jest.fn();
    const sendResponse = jest.fn();
    const sendError = jest.fn();

    registerModalCallbacks('tab_1_req_99', {
      onForceCloseModal,
      sendResponse,
      sendError,
    });

    const retrieved = getModalCallbacks('tab_1_req_99');
    expect(retrieved).toBeDefined();
    retrieved?.onForceCloseModal?.();
    expect(onForceCloseModal).toHaveBeenCalledTimes(1);

    unregisterModalCallbacks('tab_1_req_99');
    expect(getModalCallbacks('tab_1_req_99')).toBeUndefined();
    expect(getModalCallbacks(undefined)).toBeUndefined();
    unregisterModalCallbacks(undefined);
  });
});
