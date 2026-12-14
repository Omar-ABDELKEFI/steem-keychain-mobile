import KeyUtils from '@/utils/key.utils';
import type {ExtendedAccount} from '@steempro/dsteem';
import {
  validateWIF,
  getPublicKeyFromPrivateKeyString,
  getKeyType,
  getMatchingKeyRoles,
} from '@/utils/keyValidation.utils';

describe('keyValidation.utils', () => {
  // Real derived WIF for testuser / testpassword / posting
  const sampleWif = '5Jr49MHfr9bpUwFNpWZ6KqtLg3vHtNAjLxBUjUefT1gVuqcdukQ';

  it('validates a correct WIF private key', () => {
    expect(validateWIF(sampleWif)).toBe(true);
  });

  it('rejects an invalid WIF private key', () => {
    expect(validateWIF('5InvalidKeyChecksumXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX')).toBe(false);
    expect(validateWIF('')).toBe(false);
  });

  it('derives public key matching string coercion', () => {
    const pubKey = getPublicKeyFromPrivateKeyString(sampleWif);
    expect(pubKey).toBeDefined();
    expect(typeof pubKey).toBe('string');
    expect(pubKey?.startsWith('STM')).toBe(true);
  });

  it('prioritizes higher authority roles when key is shared across roles', () => {
    const pubKey = getPublicKeyFromPrivateKeyString(sampleWif);
    const mockAccount = {
      memo_key: pubKey,
      posting: {
        weight_threshold: 1,
        account_auths: [],
        key_auths: [[pubKey, 1]],
      },
      active: {
        weight_threshold: 1,
        account_auths: [],
        key_auths: [[pubKey, 1]],
      },
      owner: {
        weight_threshold: 1,
        account_auths: [],
        key_auths: [],
      },
    } as unknown as ExtendedAccount;

    const matchingRoles = getMatchingKeyRoles(sampleWif, mockAccount);
    expect(matchingRoles).toEqual(['active', 'posting', 'memo']);

    // getKeyType must return highest authority (active), never memo
    const primaryType = getKeyType(sampleWif, mockAccount);
    expect(primaryType).toBe('active');
  });

  it('safely initializes uninitialized foundWrongKey in checkWrongKeyOnAccount', () => {
    const mockExtendedAccount = {
      memo_key: 'STM-DIFFERENT',
      posting: {key_auths: []},
      active: {key_auths: []},
    } as unknown as ExtendedAccount;
    const emptyWrongKeyMap: Record<string, string[]> = {};
    const result = KeyUtils.checkWrongKeyOnAccount(
      'memoPubkey',
      'STM-MY-KEY',
      'testuser',
      mockExtendedAccount,
      emptyWrongKeyMap,
    );
    expect(result.testuser).toEqual(['memo']);
  });
});
