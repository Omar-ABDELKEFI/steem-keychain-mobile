import {
  saveMkToSecureStore,
  getMkFromSecureStore,
  clearMk,
  getMk,
  setMasterKey,
} from '@/services/crypto/mk.utils';
import {setItemAsync, __resetStore} from '../mocks/expo-secure-store';
import {MasterKeyService} from '@/services/crypto/MasterKeyService';

describe('mk.utils', () => {
  beforeEach(() => {
    __resetStore();
    MasterKeyService.clear();
  });

  it('should store master key securely', async () => {
    await saveMkToSecureStore('test-mk-123');
    expect(setItemAsync).toHaveBeenCalledWith('SECURE_MK', 'test-mk-123', expect.any(Object));
  });

  it('should retrieve master key from secure store', async () => {
    await saveMkToSecureStore('test-mk-123');
    const mk = await getMkFromSecureStore();
    expect(mk).toBe('test-mk-123');
  });

  it('should clear master key from memory', () => {
    setMasterKey('test-mk-123');
    clearMk();
    const mk = getMk();
    expect(mk).toBeNull();
  });

  it('should reject empty master key', async () => {
    await expect(saveMkToSecureStore('')).rejects.toThrow();
  });

  it('should reject master key shorter than minimum length', async () => {
    await expect(saveMkToSecureStore('short')).rejects.toThrow();
  });

  it('should handle concurrent access to master key', async () => {
    await saveMkToSecureStore('test-mk-123');
    const results = await Promise.all([
      getMkFromSecureStore(),
      getMkFromSecureStore(),
      getMkFromSecureStore(),
    ]);
    expect(results).toEqual(['test-mk-123', 'test-mk-123', 'test-mk-123']);
  });
});
