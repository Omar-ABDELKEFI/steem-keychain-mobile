import {describe, it, expect, beforeEach, jest} from '@jest/globals';

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  addNotificationReceivedListener: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(),
  getBadgeCountAsync: jest.fn(() => Promise.resolve(0)),
  setBadgeCountAsync: jest.fn(),
  dismissAllNotificationsAsync: jest.fn(),
  AndroidImportance: {MAX: 5},
}));

jest.mock('expo-device', () => ({
  isDevice: true,
}));

jest.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      extra: {
        notificationServerUrl: 'http://localhost:3000',
        eas: {projectId: 'test-project-id'},
      },
    },
  },
}));

import settingsReducer, {SET_RPC, RESET_SETTINGS} from '@/features/settings/store/settings.reducer';
import lastAccountReducer, {
  SET_LAST_ACCOUNT,
  CLEAR_LAST_ACCOUNT,
} from '@/features/accounts/store/lastAccount.reducer';
import activeAccountReducer from '@/features/accounts/store/activeAccount.reducer';
import {
  SET_ACTIVE_ACCOUNT,
  adjustActiveAccountBalances,
  patchActiveAccount,
  toggleActiveAccountWitnessVote,
  updateActiveAccount,
} from '@/features/accounts/store/activeAccount.actions';
import {SteemAccount} from '@/shared/types/steem.types';
import {PushNotificationService} from '@/services/notifications/PushNotificationService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import {getBiometricCapability, isBiometricAvailable} from '@/services/crypto/biometric.utils';

jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(),
  isEnrolledAsync: jest.fn(),
}));

describe('Phase 7 — Governance, Notifications & Settings Unit Verification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Settings & LastAccount Reducers', () => {
    it('updates RPC URI on SET_RPC and resets on RESET_SETTINGS', () => {
      const updated = settingsReducer(undefined, {
        type: SET_RPC,
        payload: {rpc: {uri: 'https://api.moecki.online'}},
      });
      expect(updated.rpc.uri).toBe('https://api.moecki.online');

      const reset = settingsReducer(updated, {type: RESET_SETTINGS});
      expect(reset.rpc.uri).not.toBe('https://api.moecki.online');
    });

    it('clears lastAccount state on CLEAR_LAST_ACCOUNT', () => {
      const set = lastAccountReducer(undefined, {
        type: SET_LAST_ACCOUNT,
        payload: {has: true, name: 'kafio-dev-4'},
      });
      expect(set.has).toBe(true);
      expect(set.name).toBe('kafio-dev-4');

      const cleared = lastAccountReducer(set, {
        type: CLEAR_LAST_ACCOUNT,
      });
      expect(cleared.has).toBe(false);
      expect(cleared.name).toBeUndefined();
    });
  });

  describe('PushNotificationService preferences persistence', () => {
    it('returns default notification preferences when storage is empty', async () => {
      jest.spyOn(AsyncStorage, 'getItem').mockResolvedValueOnce(null);
      const prefs = await PushNotificationService.getPreferences();
      expect(prefs.enabled).toBe(true);
      expect(prefs.transfers).toBe(true);
      expect(prefs.votes).toBe(true);
    });
  });

  describe('Biometric capability checks', () => {
    it('returns no_hardware when hardware is missing or throws', async () => {
      jest.mocked(LocalAuthentication.hasHardwareAsync).mockResolvedValueOnce(false);
      await expect(getBiometricCapability()).resolves.toBe('no_hardware');

      jest.mocked(LocalAuthentication.hasHardwareAsync).mockRejectedValueOnce(new Error('boom'));
      await expect(isBiometricAvailable()).resolves.toBe(false);
    });

    it('returns not_enrolled when hardware exists without enrolled biometrics', async () => {
      jest.mocked(LocalAuthentication.hasHardwareAsync).mockResolvedValueOnce(true);
      jest.mocked(LocalAuthentication.isEnrolledAsync).mockResolvedValueOnce(false);
      await expect(getBiometricCapability()).resolves.toBe('not_enrolled');
    });

    it('returns available when hardware exists and biometrics are enrolled', async () => {
      jest.mocked(LocalAuthentication.hasHardwareAsync).mockResolvedValueOnce(true);
      jest.mocked(LocalAuthentication.isEnrolledAsync).mockResolvedValueOnce(true);
      await expect(isBiometricAvailable()).resolves.toBe(true);
    });
  });

  describe('ActiveAccount scoped optimistic mutations', () => {
    it('ignores stale PATCH_ACTIVE_ACCOUNT and UPDATE_ACTIVE_ACCOUNT mutations targeting another account', () => {
      const kafioAccount = {
        name: 'kafio-dev-4',
        balance: '3.581 STEEM',
        proxy: '',
        witness_votes: ['steemchiller'],
      } as unknown as SteemAccount;
      const stalePixelAccount = {
        name: 'pixel-craft',
        balance: '315.170 STEEM',
        proxy: 'old-proxy',
        witness_votes: [],
      } as unknown as SteemAccount;

      const switchedState = activeAccountReducer(undefined, {
        type: SET_ACTIVE_ACCOUNT,
        payload: {name: 'kafio-dev-4', account: kafioAccount},
      });

      const afterWrongPatch = activeAccountReducer(
        switchedState,
        patchActiveAccount('pixel-craft', {proxy: 'stale-proxy'}),
      );
      expect(afterWrongPatch.name).toBe('kafio-dev-4');
      expect(afterWrongPatch.account?.proxy).toBe('');

      const afterWrongUpdate = activeAccountReducer(
        afterWrongPatch,
        updateActiveAccount(stalePixelAccount),
      );
      expect(afterWrongUpdate.name).toBe('kafio-dev-4');
      expect(afterWrongUpdate.account?.name).toBe('kafio-dev-4');

      const afterMatchingPatch = activeAccountReducer(
        afterWrongUpdate,
        patchActiveAccount('kafio-dev-4', {proxy: 'pixel-craft', witness_votes: []}),
      );
      expect(afterMatchingPatch.account?.proxy).toBe('pixel-craft');
      expect(afterMatchingPatch.account?.witness_votes).toEqual([]);
      expect(afterMatchingPatch.account?.balance).toBe('3.581 STEEM');
    });

    it('adjustActiveAccountBalances applies deltas against current state without overwriting unrelated currencies', () => {
      const account = {
        name: 'pixel-craft',
        balance: '100.000 STEEM',
        sbd_balance: '25.500 SBD',
        savings_balance: '5.000 STEEM',
        savings_sbd_balance: '12.000 SBD',
      } as unknown as SteemAccount;

      const state = activeAccountReducer(undefined, {
        type: SET_ACTIVE_ACCOUNT,
        payload: {name: 'pixel-craft', account},
      });

      const afterSteemDeposit = activeAccountReducer(
        state,
        adjustActiveAccountBalances('pixel-craft', [
          {field: 'balance', delta: -10, symbol: 'STEEM'},
          {field: 'savings_balance', delta: 10, symbol: 'STEEM'},
        ]),
      );

      expect(afterSteemDeposit.account?.balance).toBe('90.000 STEEM');
      expect(afterSteemDeposit.account?.savings_balance).toBe('15.000 STEEM');
      expect(afterSteemDeposit.account?.sbd_balance).toBe('25.500 SBD');
      expect(afterSteemDeposit.account?.savings_sbd_balance).toBe('12.000 SBD');

      const afterWrongAccount = activeAccountReducer(
        afterSteemDeposit,
        adjustActiveAccountBalances('kafio-dev-4', [
          {field: 'balance', delta: -5, symbol: 'STEEM'},
        ]),
      );
      expect(afterWrongAccount.account?.balance).toBe('90.000 STEEM');
    });

    it('toggleActiveAccountWitnessVote applies single-witness deltas to current ballot and clears proxy on vote', () => {
      const account = {
        name: 'pixel-craft',
        proxy: 'old-proxy',
        witness_votes: ['steemchiller', 'justyy'],
      } as unknown as SteemAccount;

      const state = activeAccountReducer(undefined, {
        type: SET_ACTIVE_ACCOUNT,
        payload: {name: 'pixel-craft', account},
      });

      const afterApprove = activeAccountReducer(
        state,
        toggleActiveAccountWitnessVote('pixel-craft', 'ety001', true),
      );
      expect(afterApprove.account?.witness_votes).toEqual(['steemchiller', 'justyy', 'ety001']);
      expect(afterApprove.account?.proxy).toBe('');

      const afterUnvote = activeAccountReducer(
        afterApprove,
        toggleActiveAccountWitnessVote('pixel-craft', 'justyy', false),
      );
      expect(afterUnvote.account?.witness_votes).toEqual(['steemchiller', 'ety001']);

      const afterWrongAccount = activeAccountReducer(
        afterUnvote,
        toggleActiveAccountWitnessVote('kafio-dev-4', 'steemchiller', false),
      );
      expect(afterWrongAccount.account?.witness_votes).toEqual(['steemchiller', 'ety001']);
    });
  });
});
