import {describe, it, expect, beforeEach, jest} from '@jest/globals';

const mockGetAccount = jest.fn<(...args: unknown[]) => Promise<unknown>>();

jest.mock('@/services/steem/SteemClient', () => ({
  SteemClient: {
    getInstance: () => ({
      getAccount: mockGetAccount,
    }),
  },
}));

const mockGetMasterKey = jest.fn<() => string | null>();
const mockUpdateDecryptedKey = jest.fn();

jest.mock('@/services/crypto/mk.utils', () => ({
  getMasterKey: () => mockGetMasterKey(),
  updateDecryptedKey: (...args: unknown[]) => mockUpdateDecryptedKey(...args),
}));

const mockValidateWIF = jest.fn<(wif: string) => boolean>();
const mockGetKeyType = jest.fn<(wif: string, account: unknown) => string | null>();

jest.mock('@/utils/keyValidation.utils', () => ({
  validateWIF: (wif: string) => mockValidateWIF(wif),
  getKeyType: (wif: string, account: unknown) => mockGetKeyType(wif, account),
  getMatchingKeyRoles: (wif: string, account: unknown) => {
    const t = mockGetKeyType(wif, account);
    return t ? [t] : [];
  },
}));

jest.mock('@/features/accounts/store/accounts.actions', () => ({
  addAccount: jest.fn((accountData: unknown, mk: string) => ({
    type: 'ADD_ACCOUNT_THUNK',
    accountData,
    mk,
  })),
}));

jest.mock('@/features/accounts/store/activeAccount.actions', () => ({
  setActiveAccount: jest.fn((name: string) => ({type: 'SET_ACTIVE_ACCOUNT', name})),
}));

jest.mock('@/features/auth/store/auth.actions', () => ({
  setAuth: jest.fn((payload: unknown) => ({type: 'SET_AUTH', payload})),
}));

import {
  importAccountFromPayload,
  parseAccountImportPayload,
} from '@/features/accounts/utils/accountImport.utils';
import {addAccount} from '@/features/accounts/store/accounts.actions';
import {setActiveAccount} from '@/features/accounts/store/activeAccount.actions';
import {setAuth} from '@/features/auth/store/auth.actions';
import type {AppDispatch} from '@/store/types';

describe('accountImport.utils', () => {
  const showConfirm = jest.fn<(...args: unknown[]) => Promise<boolean>>();
  const dispatch = jest.fn() as unknown as AppDispatch & jest.Mock;
  const navigate = jest.fn();
  const navigation = {
    navigate,
    getState: () => ({routeNames: ['Wallet', 'AddAccount']}),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetMasterKey.mockReturnValue('master-secret');
    showConfirm.mockResolvedValue(true);
  });

  describe('parseAccountImportPayload', () => {
    it('parses add_account URIs and ignores non-private key fields while normalizing username', () => {
      const encodedUri = `steem-keychain://add_account=${encodeURIComponent(
        JSON.stringify({
          name: ' Alice ',
          keys: {posting: ' 5Jposting ', postingPubkey: 'STM123', active: ''},
        }),
      )}`;

      const result = parseAccountImportPayload(encodedUri);
      expect(result).toEqual({
        ok: true,
        payload: {
          name: 'alice',
          keys: {posting: '5Jposting'},
        },
      });
    });

    it('rejects malformed payloads and objects lacking private keys', () => {
      expect(parseAccountImportPayload('not-json')).toEqual({
        ok: false,
        reason: 'invalid_format',
      });
      expect(parseAccountImportPayload({name: 'alice', keys: {postingPubkey: 'STMxyz'}})).toEqual({
        ok: false,
        reason: 'no_private_keys',
      });
    });
  });

  describe('importAccountFromPayload', () => {
    const validPayload = {
      name: 'pixel-craft',
      keys: {posting: '5JCUX9xe2nm6PfccXknL4aui4mFeHTcZrVJx2Lk4gMWStKUWMWA'},
    };

    it('fails cleanly without importing when offline or wallet is locked', async () => {
      const offlineResult = await importAccountFromPayload({
        rawPayload: validPayload,
        isConnected: false,
        showConfirm,
        dispatch,
      });
      expect(offlineResult).toBe(false);
      expect(showConfirm).toHaveBeenCalledWith(expect.objectContaining({title: 'No Connection'}));
      expect(mockGetAccount).not.toHaveBeenCalled();

      showConfirm.mockClear();
      mockGetMasterKey.mockReturnValue(null);

      const lockedResult = await importAccountFromPayload({
        rawPayload: validPayload,
        isConnected: true,
        showConfirm,
        dispatch,
      });
      expect(lockedResult).toBe(false);
      expect(showConfirm).toHaveBeenCalledWith(expect.objectContaining({title: 'Wallet Locked'}));
    });

    it('rejects non-matching blockchain keys without dispatching store mutations', async () => {
      mockGetAccount.mockResolvedValue({name: 'pixel-craft'});
      mockValidateWIF.mockReturnValue(true);
      mockGetKeyType.mockReturnValue(null);

      const result = await importAccountFromPayload({
        rawPayload: validPayload,
        isConnected: true,
        showConfirm,
        dispatch,
        sourceLabel: 'import link',
      });

      expect(result).toBe(false);
      expect(showConfirm).toHaveBeenCalledWith(expect.objectContaining({title: 'Invalid Keys'}));
      expect(addAccount).not.toHaveBeenCalled();
      expect(mockUpdateDecryptedKey).not.toHaveBeenCalled();
    });

    it('verifies valid keys on-chain, saves account + decrypted cache, and navigates when Wallet exists', async () => {
      mockGetAccount.mockResolvedValue({name: 'pixel-craft'});
      mockValidateWIF.mockReturnValue(true);
      mockGetKeyType.mockReturnValue('posting');

      const result = await importAccountFromPayload({
        rawPayload: validPayload,
        isConnected: true,
        showConfirm,
        dispatch,
        navigation,
        sourceLabel: 'import link',
      });

      expect(result).toBe(true);
      expect(addAccount).toHaveBeenCalledWith(
        {name: 'pixel-craft', keys: {posting: validPayload.keys.posting}},
        'master-secret',
      );
      expect(mockUpdateDecryptedKey).toHaveBeenCalledWith(
        'pixel-craft',
        'posting',
        validPayload.keys.posting,
      );
      expect(setActiveAccount).toHaveBeenCalledWith('pixel-craft');
      expect(setAuth).toHaveBeenCalledWith({isUnlocked: true, hasAccounts: true});
      expect(navigate).toHaveBeenCalledWith('Wallet');
    });

    it('aborts cleanly without mutating accounts or re-unlocking if wallet locks during async lookup or prompt', async () => {
      mockGetMasterKey.mockReturnValueOnce('master-secret').mockReturnValue(null);
      mockGetAccount.mockResolvedValue({name: 'pixel-craft'});

      const lockedAfterFetch = await importAccountFromPayload({
        rawPayload: validPayload,
        isConnected: true,
        showConfirm,
        dispatch,
        sourceLabel: 'import link',
      });

      expect(lockedAfterFetch).toBe(false);
      expect(showConfirm).toHaveBeenCalledWith(expect.objectContaining({title: 'Wallet Locked'}));
      expect(addAccount).not.toHaveBeenCalled();
      expect(setAuth).not.toHaveBeenCalled();

      showConfirm.mockClear();
      mockGetMasterKey
        .mockReturnValueOnce('master-secret')
        .mockReturnValueOnce('master-secret')
        .mockReturnValueOnce(null);
      mockValidateWIF.mockReturnValue(true);
      mockGetKeyType.mockReturnValue('owner');

      const lockedAfterPrompt = await importAccountFromPayload({
        rawPayload: {name: 'pixel-craft', keys: {owner: '5JownerKey'}},
        isConnected: true,
        showConfirm,
        dispatch,
        sourceLabel: 'import link',
      });

      expect(lockedAfterPrompt).toBe(false);
      expect(showConfirm).toHaveBeenCalledWith(expect.objectContaining({title: 'Wallet Locked'}));
      expect(addAccount).not.toHaveBeenCalled();
      expect(mockUpdateDecryptedKey).not.toHaveBeenCalled();
      expect(setAuth).not.toHaveBeenCalled();
    });
  });
});
