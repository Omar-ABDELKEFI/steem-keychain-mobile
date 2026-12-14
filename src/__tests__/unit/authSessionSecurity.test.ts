import type {Dispatch} from 'redux';
import {Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import CryptoJS from 'crypto-es';
import {
  decryptString,
  decryptToJson,
  encryptJson,
  encryptString,
  ENCRYPTION_VERSION_V3,
  isEncryptedPayload,
  ITERATIONS_V3_VAULT,
  needsEncryptionUpgrade,
} from '@/services/crypto/encrypt.utils';
import {MasterKeyService} from '@/services/crypto/MasterKeyService';
import {EncryptedStorageService} from '@/services/storage/EncryptedStorageService';
import {KeychainStorageKeyEnum} from '@/shared/constants/keychainStorageKey.enum';
import {migrateAccountsToV3} from '@/features/accounts/store/accounts.actions';
import {UPDATE_ACCOUNT} from '@/features/accounts/store/accounts.types';
import {resetAuth, setAuth} from '@/features/auth/store/auth.actions';
import authReducer from '@/features/auth/store/auth.reducer';
import {isValidPersistedAccount} from '@/store/transforms';
import type {RootState} from '@/store/types';

const TEST_WIF = '5K6xENokWSsJ2QZXesVdMMAjRYMHnEEK6rkH9coWtVSgVYZSHZZ';
const TEST_MK = 'StrongMasterKey!2026';

const createLegacyCiphertext = (
  plaintext: string,
  pass: string,
  version: 'v1-sha256' | 'v1-sha1' | 'v2',
): string => {
  const saltHex = '00112233445566778899aabbccddeeff';
  const ivHex = 'ffeeddccbbaa99887766554433221100';
  const salt = CryptoJS.enc.Hex.parse(saltHex);
  const iv = CryptoJS.enc.Hex.parse(ivHex);
  const iterations =
    version === 'v2' ? 100 : version === 'v1-sha1' ? 100 : Platform.OS === 'android' ? 1000 : 5000;
  const hasher = version === 'v1-sha1' ? CryptoJS.algo.SHA1 : CryptoJS.algo.SHA256;
  const key = CryptoJS.PBKDF2(pass, salt, {keySize: 256 / 32, iterations, hasher});
  const ciphertext = CryptoJS.AES.encrypt(plaintext, key, {
    iv,
    padding: CryptoJS.pad.Pkcs7,
    mode: CryptoJS.mode.CBC,
  }).toString();
  const body = `${saltHex}${ivHex}${ciphertext}`;
  return version === 'v2' ? `v2:${body}` : body;
};

describe('Phase 1 Enterprise Auth & Session Cryptography', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    MasterKeyService.lock();
    await AsyncStorage.clear();
  });

  describe('V3 Encrypt-then-MAC & fail-closed decryption', () => {
    it('encrypts with v3 header, unique salt/iv, and roundtrips strings and JSON cleanly', () => {
      const cipherA = encryptString(TEST_WIF, TEST_MK);
      const cipherB = encryptString(TEST_WIF, TEST_MK);

      expect(cipherA.startsWith(ENCRYPTION_VERSION_V3)).toBe(true);
      expect(cipherB.startsWith(ENCRYPTION_VERSION_V3)).toBe(true);
      expect(cipherA).not.toBe(cipherB);
      expect(decryptString(cipherA, TEST_MK)).toBe(TEST_WIF);
      expect(decryptString(cipherB, TEST_MK)).toBe(TEST_WIF);
      expect(isEncryptedPayload(cipherA)).toBe(true);
      expect(needsEncryptionUpgrade(cipherA)).toBe(false);

      const jsonCipher = encryptJson({list: [{name: 'alice'}]}, TEST_MK, ITERATIONS_V3_VAULT);
      expect(jsonCipher.startsWith(ENCRYPTION_VERSION_V3)).toBe(true);
      const decryptedJson = decryptToJson(jsonCipher, TEST_MK);
      expect(decryptedJson.list).toEqual([{name: 'alice'}]);
      expect(typeof decryptedJson.hash).toBe('string');
    });

    it('rejects HMAC-tampered or ciphertext-tampered v3 payloads before decryption', () => {
      const cipher = encryptString(TEST_WIF, TEST_MK);
      const lastColon = cipher.lastIndexOf(':');
      const body = cipher.slice(0, lastColon);
      const hmac = cipher.slice(lastColon + 1);
      const flippedChar = hmac.startsWith('a') ? 'b' : 'a';
      const tamperedMacCipher = `${body}:${flippedChar}${hmac.slice(1)}`;

      expect(() => decryptString(tamperedMacCipher, TEST_MK)).toThrow();

      // Flip a character inside the body while keeping original MAC
      const midIdx = Math.floor(body.length / 2);
      const flippedBodyChar = body.charAt(midIdx) === 'A' ? 'B' : 'A';
      const tamperedBodyCipher = `${body.slice(0, midIdx)}${flippedBodyChar}${body.slice(midIdx + 1)}:${hmac}`;
      expect(() => decryptString(tamperedBodyCipher, TEST_MK)).toThrow();
    });

    it('fails closed on decryptToJson and rejects wrong passwords consistently', () => {
      const jsonCipher = encryptJson({list: ['item'], hash: 'h'}, TEST_MK);
      expect(() => decryptToJson(jsonCipher, 'WrongPassword!1')).toThrow();
      expect(() => decryptToJson('not-encrypted', TEST_MK)).toThrow();
      expect(() => decryptString(encryptString('x', TEST_MK), 'WrongPassword!1')).toThrow();
    });

    it('decrypts legacy v2, v1-sha256, and v1-sha1 payloads read-only and flags them for upgrade', () => {
      const v2Cipher = createLegacyCiphertext(TEST_WIF, TEST_MK, 'v2');
      const v1Sha256Cipher = createLegacyCiphertext(TEST_WIF, TEST_MK, 'v1-sha256');
      const v1Sha1Cipher = createLegacyCiphertext(TEST_WIF, TEST_MK, 'v1-sha1');

      expect(isEncryptedPayload(v2Cipher)).toBe(true);
      expect(isEncryptedPayload(v1Sha256Cipher)).toBe(true);
      expect(isEncryptedPayload(v1Sha1Cipher)).toBe(true);
      expect(isEncryptedPayload(TEST_WIF)).toBe(false);
      expect(isEncryptedPayload('')).toBe(false);

      expect(needsEncryptionUpgrade(v2Cipher)).toBe(true);
      expect(needsEncryptionUpgrade(v1Sha256Cipher)).toBe(true);
      expect(needsEncryptionUpgrade(v1Sha1Cipher)).toBe(true);

      expect(decryptString(v2Cipher, TEST_MK)).toBe(TEST_WIF);
      expect(decryptString(v1Sha256Cipher, TEST_MK)).toBe(TEST_WIF);
      expect(decryptString(v1Sha1Cipher, TEST_MK)).toBe(TEST_WIF);
    });
  });

  describe('MasterKeyService vault isolation, cache hygiene & SecureStore auth', () => {
    it('stores MK hash in MK_HASH (not ACCOUNTS) and verifies cleanly', async () => {
      await MasterKeyService.saveHash(TEST_MK);

      expect(await AsyncStorage.getItem(KeychainStorageKeyEnum.MK_HASH)).not.toBeNull();
      expect(await AsyncStorage.getItem(KeychainStorageKeyEnum.ACCOUNTS)).toBeNull();
      expect(await MasterKeyService.verify(TEST_MK)).toBe(true);
      expect(await MasterKeyService.verify('WrongPass!999')).toBe(false);
      expect(await MasterKeyService.verify('')).toBe(false);
    });

    it('lazily migrates legacy ACCOUNTS hash slot into MK_HASH on valid verification', async () => {
      await EncryptedStorageService.save(
        KeychainStorageKeyEnum.ACCOUNTS,
        {list: ['mismatched-digest']},
        {value: TEST_MK},
      );
      expect(await AsyncStorage.getItem(KeychainStorageKeyEnum.MK_HASH)).toBeNull();

      // Legacy slot with mismatched stored MK digest fails cleanly
      expect(await MasterKeyService.verify(TEST_MK)).toBe(false);

      // Re-seed valid legacy slot (matching SHA256 digest in list[0])
      const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, TEST_MK);
      await EncryptedStorageService.save(
        KeychainStorageKeyEnum.ACCOUNTS,
        {list: [digest]},
        {value: TEST_MK},
      );

      expect(await MasterKeyService.verify(TEST_MK)).toBe(true);
      expect(await AsyncStorage.getItem(KeychainStorageKeyEnum.MK_HASH)).not.toBeNull();
      expect(await AsyncStorage.getItem(KeychainStorageKeyEnum.ACCOUNTS)).toBeNull();
    });

    it('enforces requireAuthentication: true and localized prompt when saving MK to SecureStore', async () => {
      await MasterKeyService.saveToSecureStore(TEST_MK);

      const mockSetItem = SecureStore.setItemAsync as jest.Mock;
      expect(mockSetItem).toHaveBeenCalledTimes(1);
      const [storageKey, storedValue, options] = mockSetItem.mock.calls[0] as [
        string,
        string,
        {requireAuthentication?: boolean; authenticationPrompt?: string},
      ];
      expect(storageKey).toBe(KeychainStorageKeyEnum.SECURE_MK);
      expect(storedValue).toBe(TEST_MK);
      expect(options.requireAuthentication).toBe(true);
      expect(typeof options.authenticationPrompt).toBe('string');
      expect((options.authenticationPrompt ?? '').length).toBeGreaterThan(0);
    });

    it('rejects empty keys in cache helpers and clears both MK & cache on lock()', async () => {
      MasterKeyService.set('');
      expect(MasterKeyService.has()).toBe(false);

      MasterKeyService.set(TEST_MK);
      expect(MasterKeyService.has()).toBe(true);

      MasterKeyService.setCache({
        alice: {
          posting: {value: TEST_WIF},
          active: {value: ''},
          memo: {value: ''},
          owner: {value: ''},
        },
      });
      expect(MasterKeyService.hasKeyInCache('alice', 'posting')).toBe(true);
      expect(MasterKeyService.hasKeyInCache('alice', 'active')).toBe(false);

      MasterKeyService.updateKeyInCache('alice', 'posting', '');
      expect(MasterKeyService.hasKeyInCache('alice', 'posting')).toBe(false);
      await expect(
        MasterKeyService.executeWithKey('alice', 'posting', () => Promise.resolve('ok')),
      ).rejects.toThrow();

      MasterKeyService.updateKeyInCache('alice', 'posting', TEST_WIF);
      MasterKeyService.lock();
      expect(MasterKeyService.has()).toBe(false);
      expect(MasterKeyService.hasKeyInCache('alice', 'posting')).toBe(false);
    });
  });

  describe('Account V3 migration & persistence boundary', () => {
    it('isValidPersistedAccount accepts encrypted WIFs + public keys and rejects plaintext WIFs', () => {
      expect(
        isValidPersistedAccount({
          name: 'alice',
          keys: {
            posting: encryptString(TEST_WIF, TEST_MK),
            postingPubkey: 'STM8T9qDfgBG4S94huJzxfvdV3roYV2zqPcfFutQhSsBpQFfXZjQA',
          },
        }),
      ).toBe(true);

      expect(
        isValidPersistedAccount({
          name: 'mallory',
          keys: {
            posting: TEST_WIF,
          },
        }),
      ).toBe(false);
    });

    it('migrateAccountsToV3 upgrades legacy keys idempotently and preserves public keys', () => {
      const legacyPosting = createLegacyCiphertext(TEST_WIF, TEST_MK, 'v2');
      const v3Active = encryptString(TEST_WIF, TEST_MK);
      const pubkey = 'STM8T9qDfgBG4S94huJzxfvdV3roYV2zqPcfFutQhSsBpQFfXZjQA';

      const state = {
        accounts: [
          {
            name: 'alice',
            keys: {
              posting: legacyPosting,
              active: v3Active,
              postingPubkey: pubkey,
            },
          },
        ],
      } as unknown as RootState;

      const dispatched: unknown[] = [];
      const dispatch = jest.fn(
        (action: {
          type: string;
          payload?: {account: {name: string; keys: Record<string, string>}};
        }) => {
          dispatched.push(action);
          if (action.type === UPDATE_ACCOUNT && action.payload?.account) {
            state.accounts[0] = action.payload.account;
          }
          return action;
        },
      ) as unknown as Dispatch;

      const migrated = migrateAccountsToV3(TEST_MK)(dispatch, () => state);
      expect(migrated).toBe(1);
      expect(dispatched).toHaveLength(1);
      const upgradedPosting = state.accounts[0].keys.posting ?? '';
      expect(upgradedPosting.startsWith(ENCRYPTION_VERSION_V3)).toBe(true);
      expect(decryptString(upgradedPosting, TEST_MK)).toBe(TEST_WIF);
      expect(state.accounts[0].keys.active).toBe(v3Active);
      expect(state.accounts[0].keys.postingPubkey).toBe(pubkey);

      // Idempotent second run migrates zero keys
      const secondRun = migrateAccountsToV3(TEST_MK)(dispatch, () => state);
      expect(secondRun).toBe(0);
    });
  });

  describe('Auth reducer lock vs full data wipe', () => {
    it('resets hasAccounts and isUnlocked on RESET_AUTH while preserving hasAccounts on lock', () => {
      const unlockedState = authReducer(undefined, setAuth({isUnlocked: true, hasAccounts: true}));
      expect(unlockedState).toEqual({
        ignoreNextBiometrics: false,
        isUnlocked: true,
        hasAccounts: true,
      });

      const lockedState = authReducer(unlockedState, setAuth({isUnlocked: false}));
      expect(lockedState).toEqual({
        ignoreNextBiometrics: false,
        isUnlocked: false,
        hasAccounts: true,
      });

      const wipedState = authReducer(unlockedState, resetAuth());
      expect(wipedState).toEqual({
        ignoreNextBiometrics: false,
        isUnlocked: false,
        hasAccounts: false,
      });
    });
  });
});
