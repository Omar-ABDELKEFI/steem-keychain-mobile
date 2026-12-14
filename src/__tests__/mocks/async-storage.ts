// src/__tests__/mocks/async-storage.ts
const storage = new Map<string, string>();

const AsyncStorage = {
  getItem: jest.fn((key: string): Promise<string | null> => {
    return Promise.resolve(storage.get(key) ?? null);
  }),
  setItem: jest.fn((key: string, value: string): Promise<void> => {
    storage.set(key, value);
    return Promise.resolve();
  }),
  removeItem: jest.fn((key: string): Promise<void> => {
    storage.delete(key);
    return Promise.resolve();
  }),
  multiGet: jest.fn((keys: string[]): Promise<readonly [string, string | null][]> => {
    return Promise.resolve(keys.map(key => [key, storage.get(key) ?? null] as const));
  }),
  clear: jest.fn((): Promise<void> => {
    storage.clear();
    return Promise.resolve();
  }),
};

export default AsyncStorage;
