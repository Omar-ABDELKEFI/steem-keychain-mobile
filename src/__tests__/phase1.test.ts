/**
 * Core Security & Cryptographic Foundation Specifications
 */

import rootReducer from '@/store/reducers';
import accountsReducer from '@/features/accounts/store/accounts.reducer';
import settingsReducer from '@/features/settings/store/settings.reducer';
import {SteemConfig} from '@/config/steem.config';

import {
  encryptJson,
  decryptToJson,
  encryptString,
  decryptString,
} from '@/services/crypto/encrypt.utils';

import {getKeyType, isAuthorizedAccount} from '../utils/key.utils';

import {PrivateKeyType} from '@/shared/types/keys.interface';
import * as encryptUtils from '@/services/crypto/encrypt.utils';
import {MasterKeyService} from '@/services/crypto/MasterKeyService';
import * as securityUtils from '@/utils/security.utils';
import {executeWithAccountKeys, getAccountKeys} from '@/features/accounts/store/accounts.actions';

describe('Core Security & Cryptographic Foundations', () => {
  describe('Encryption Utils', () => {
    const testPassword = 'testPassword123!';

    test('should encrypt and decrypt string', () => {
      const testData = 'Hello, Steem Keychain!';
      const encrypted = encryptString(testData, testPassword);
      expect(encrypted).toBeDefined();
      expect(typeof encrypted).toBe('string');
      expect(encrypted).not.toBe(testData);

      const decrypted = decryptString(encrypted, testPassword);
      expect(decrypted).toBe(testData);
    });

    test('should encrypt and decrypt JSON objects', () => {
      const testObject = {
        list: ['key1', 'key2'],
      };

      const encrypted = encryptJson(testObject, testPassword);
      expect(encrypted).toBeDefined();
      expect(typeof encrypted).toBe('string');

      const decrypted = decryptToJson(encrypted, testPassword);
      expect(decrypted?.list).toEqual(testObject.list);
    });

    test('wrong password should produce invalid decryption', () => {
      const testData = 'Hello, Steem Keychain!';
      const encrypted = encryptString(testData, testPassword);
      let decrypted: string;
      try {
        decrypted = decryptString(encrypted, 'wrongPassword');
      } catch {
        decrypted = 'DECRYPTION_FAILED';
      }
      // Wrong password produces error, garbage, or empty result
      expect(decrypted).not.toBe(testData);
    });

    test('encrypted data should be different each time (random salt/IV)', () => {
      const testData = 'Hello, Steem Keychain!';
      const encrypted1 = encryptString(testData, testPassword);
      const encrypted2 = encryptString(testData, testPassword);

      expect(encrypted1).not.toBe(encrypted2);
    });
  });

  describe('Key Type Detection', () => {
    test('should detect private key type', () => {
      const keyType = getKeyType('5JExample');
      expect(keyType).toBe(PrivateKeyType.PRIVATE_KEY);
    });

    test('should detect ledger type with # prefix', () => {
      const keyType = getKeyType('#ledgerPath');
      expect(keyType).toBe(PrivateKeyType.LEDGER);
    });

    test('should detect authorized account type', () => {
      // getKeyType checks publicKey param for @ prefix
      const keyType = getKeyType('someKey', '@authorizeduser');
      expect(keyType).toBe(PrivateKeyType.AUTHORIZED_ACCOUNT);
    });

    test('should detect authorized account with isAuthorizedAccount', () => {
      expect(isAuthorizedAccount('@testuser')).toBe(true);
      expect(isAuthorizedAccount('5JExample')).toBe(false);
    });
  });
});

describe('Redux Store Configuration', () => {
  test('should have all required reducers', () => {
    // rootReducer imported at top
    const state = rootReducer(undefined, {type: '@@INIT'});

    expect(state).toHaveProperty('accounts');
    expect(state).toHaveProperty('activeAccount');
    expect(state).toHaveProperty('auth');
    expect(state).toHaveProperty('browser');
    expect(state).toHaveProperty('globalProperties');
    expect(state).toHaveProperty('lastAccount');
    expect(state).toHaveProperty('preferences');
    expect(state).toHaveProperty('settings');
  });

  test('accounts reducer should have correct initial state', () => {
    const initialState = accountsReducer(undefined, {type: '@@INIT'} as unknown as Parameters<
      typeof accountsReducer
    >[1]);

    expect(Array.isArray(initialState)).toBe(true);
    expect(initialState.length).toBe(0);
  });

  test('settings reducer should have correct initial state', () => {
    // settingsReducer imported at top
    const initialState = settingsReducer(undefined, {type: '@@INIT'});

    expect(initialState).toHaveProperty('rpc');
  });
});

describe('Configuration', () => {
  test('should have valid Steem configuration', () => {
    // SteemConfig imported at top

    expect(SteemConfig.DEFAULT_RPC).toBeDefined();
    expect(SteemConfig.RPC_NODES).toBeInstanceOf(Array);
    expect(SteemConfig.RPC_NODES.length).toBeGreaterThan(0);
    expect(SteemConfig.CHAIN_ID).toBeDefined();
  });
});

describe('getAccountKeys scoped key isolation', () => {
  const masterKey = 'testMasterKey123!';
  const testPostingKey = '5Jr49MHfr9bpUwFNpWZ6KqtLg3vHtNAjLxBUjUefT1gVuqcdukQ';
  const testActiveKey = '5JRaypasxMx1L97ZAfqY884bTnznAmuVEguCgkMm8WVStUst5ZZ';
  const testMemoKey = '5KQwrPbwdL6PhXujxW37FSSQZ1JiwsST4cqQzDeyXtP79zkvFD3';
  const testOwnerKey = '5J3mBbAH58CpQ3Y5RNJpUKPE62SQ5tfcvU2JpbnkeyhfsYB1Jcn';

  const mockAccount = {
    name: 'alice',
    keys: {
      posting: encryptString(testPostingKey, masterKey),
      active: encryptString(testActiveKey, masterKey),
      memo: encryptString(testMemoKey, masterKey),
      owner: encryptString(testOwnerKey, masterKey),
    },
  };

  test('should decrypt only posting key when targetKeyType is posting', () => {
    const keys = getAccountKeys('alice', [mockAccount], masterKey, 'posting');
    expect(keys).toBeDefined();
    expect(keys?.posting).toBe(testPostingKey);
    expect(keys?.active).toBeUndefined();
    expect(keys?.memo).toBeUndefined();
    expect(keys?.owner).toBeUndefined();
  });

  test('should decrypt only active key when targetKeyType is active', () => {
    const keys = getAccountKeys('alice', [mockAccount], masterKey, 'active');
    expect(keys).toBeDefined();
    expect(keys?.posting).toBeUndefined();
    expect(keys?.active).toBe(testActiveKey);
    expect(keys?.memo).toBeUndefined();
    expect(keys?.owner).toBeUndefined();
  });

  test('should decrypt only memo key when targetKeyType is memo', () => {
    const keys = getAccountKeys('alice', [mockAccount], masterKey, 'memo');
    expect(keys).toBeDefined();
    expect(keys?.posting).toBeUndefined();
    expect(keys?.active).toBeUndefined();
    expect(keys?.memo).toBe(testMemoKey);
    expect(keys?.owner).toBeUndefined();
  });

  test('should decrypt only owner key when targetKeyType is owner', () => {
    const keys = getAccountKeys('alice', [mockAccount], masterKey, 'owner');
    expect(keys).toBeDefined();
    expect(keys?.posting).toBeUndefined();
    expect(keys?.active).toBeUndefined();
    expect(keys?.memo).toBeUndefined();
    expect(keys?.owner).toBe(testOwnerKey);
  });

  test('should decrypt all keys when targetKeyType is omitted', () => {
    const keys = getAccountKeys('alice', [mockAccount], masterKey);
    expect(keys).toBeDefined();
    expect(keys?.posting).toBe(testPostingKey);
    expect(keys?.active).toBe(testActiveKey);
    expect(keys?.memo).toBe(testMemoKey);
    expect(keys?.owner).toBe(testOwnerKey);
  });

  test('should return null for non-existent account or missing keys', () => {
    expect(getAccountKeys('bob', [mockAccount], masterKey)).toBeNull();
    expect(getAccountKeys('alice', [{name: 'alice'} as typeof mockAccount], masterKey)).toBeNull();
  });

  test('should return null and safely zeroize if key decryption throws an error', () => {
    const corruptAccount = {
      name: 'alice',
      keys: {
        posting: 'v2:invalid-corrupt-ciphertext-payload-that-fails-decryption-badly',
      },
    };
    expect(getAccountKeys('alice', [corruptAccount], masterKey)).toBeNull();
  });
});

describe('MasterKeyService.executeWithKeys and executeWithAccountKeys', () => {
  const masterKey = 'testMasterKey123!';
  const testPostingKey = '5Jr49MHfr9bpUwFNpWZ6KqtLg3vHtNAjLxBUjUefT1gVuqcdukQ';
  const testActiveKey = '5JRaypasxMx1L97ZAfqY884bTnznAmuVEguCgkMm8WVStUst5ZZ';
  const testMemoKey = '5KQwrPbwdL6PhXujxW37FSSQZ1JiwsST4cqQzDeyXtP79zkvFD3';
  const testOwnerKey = '5J3mBbAH58CpQ3Y5RNJpUKPE62SQ5tfcvU2JpbnkeyhfsYB1Jcn';

  const mockAccount = {
    name: 'alice',
    keys: {
      posting: encryptString(testPostingKey, masterKey),
      active: encryptString(testActiveKey, masterKey),
      memo: encryptString(testMemoKey, masterKey),
      owner: encryptString(testOwnerKey, masterKey),
    },
  };

  afterEach(() => {
    MasterKeyService.clearCache();
    MasterKeyService.clear();
    jest.restoreAllMocks();
  });

  test('throws locked error when wallet is locked and no override is given', async () => {
    MasterKeyService.clear();
    await expect(
      executeWithAccountKeys('alice', [mockAccount], 'active', () => Promise.resolve('ok')),
    ).rejects.toThrow('Wallet is locked. Please unlock first.');
  });

  test('warms cache on miss and serves subsequent calls from O(1) cache without decryption', async () => {
    MasterKeyService.set(masterKey);
    const decryptSpy = jest.spyOn(encryptUtils, 'decryptString');

    const firstResult = await executeWithAccountKeys('alice', [mockAccount], 'active', keys => {
      expect(keys.active).toBe(testActiveKey);
      expect(keys.posting).toBeUndefined();
      expect(keys.memo).toBeUndefined();
      expect(keys.owner).toBeUndefined();
      return Promise.resolve('first');
    });

    expect(firstResult).toBe('first');
    expect(decryptSpy).toHaveBeenCalledTimes(1);
    expect(MasterKeyService.hasKeyInCache('alice', 'active')).toBe(true);

    decryptSpy.mockClear();

    const secondResult = await executeWithAccountKeys('alice', [mockAccount], 'active', keys => {
      expect(keys.active).toBe(testActiveKey);
      expect(keys.posting).toBeUndefined();
      return Promise.resolve('second');
    });

    expect(secondResult).toBe('second');
    expect(decryptSpy).not.toHaveBeenCalled();
  });

  test('supports multi-role requests such as encrypted memo transfers', async () => {
    MasterKeyService.set(masterKey);
    const decryptSpy = jest.spyOn(encryptUtils, 'decryptString');

    await executeWithAccountKeys('alice', [mockAccount], ['active', 'memo'], keys => {
      expect(keys.active).toBe(testActiveKey);
      expect(keys.memo).toBe(testMemoKey);
      expect(keys.posting).toBeUndefined();
      expect(keys.owner).toBeUndefined();
      return Promise.resolve();
    });

    expect(decryptSpy).toHaveBeenCalledTimes(2);
    expect(MasterKeyService.hasKeyInCache('alice', 'active')).toBe(true);
    expect(MasterKeyService.hasKeyInCache('alice', 'memo')).toBe(true);
    expect(MasterKeyService.hasKeyInCache('alice', 'posting')).toBe(false);
  });

  test('zeroizes transient decrypted key map in finally on success and failure', async () => {
    MasterKeyService.set(masterKey);
    const zeroizeSpy = jest.spyOn(securityUtils, 'zeroizeDecryptedKeys');

    await executeWithAccountKeys('alice', [mockAccount], 'posting', () => Promise.resolve('done'));
    expect(zeroizeSpy).toHaveBeenCalledTimes(1);

    zeroizeSpy.mockClear();

    await expect(
      executeWithAccountKeys('alice', [mockAccount], 'posting', () =>
        Promise.reject(new Error('boom')),
      ),
    ).rejects.toThrow('boom');
    expect(zeroizeSpy).toHaveBeenCalledTimes(1);
  });

  test('MasterKeyService.executeWithKeys uses cached values before invoking resolveMissing', async () => {
    MasterKeyService.set(masterKey);
    const resolveMissing = jest.fn((type: 'posting' | 'active' | 'memo' | 'owner') =>
      type === 'posting' ? testPostingKey : undefined,
    );

    await MasterKeyService.executeWithKeys(
      'alice',
      ['posting'],
      keys => {
        expect(keys.posting).toBe(testPostingKey);
        return Promise.resolve();
      },
      resolveMissing,
    );
    expect(resolveMissing).toHaveBeenCalledTimes(1);

    resolveMissing.mockClear();

    await MasterKeyService.executeWithKeys(
      'alice',
      ['posting'],
      keys => {
        expect(keys.posting).toBe(testPostingKey);
        return Promise.resolve();
      },
      resolveMissing,
    );
    expect(resolveMissing).not.toHaveBeenCalled();
  });
});
