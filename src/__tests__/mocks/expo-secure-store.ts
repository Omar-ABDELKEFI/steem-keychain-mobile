// src/__tests__/mocks/expo-secure-store.ts
const store = new Map<string, string>();

export const getItemAsync = jest.fn((key: string): Promise<string | null> => {
  return Promise.resolve(store.get(key) ?? null);
});

export const setItemAsync = jest.fn((key: string, value: string): Promise<void> => {
  store.set(key, value);
  return Promise.resolve();
});

export const deleteItemAsync = jest.fn((key: string): Promise<void> => {
  store.delete(key);
  return Promise.resolve();
});

/** Reset the mock store between tests */
export const __resetStore = (): void => {
  store.clear();
  getItemAsync.mockClear();
  setItemAsync.mockClear();
  deleteItemAsync.mockClear();
};
