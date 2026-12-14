// Jest setup file
global.__DEV__ = true;

// Mock expo-crypto
jest.mock('expo-crypto', () => ({
  digestStringAsync: jest.fn(() => Promise.resolve('mock-hash')),
  randomBytes: jest.fn(() => new Uint8Array(32)),
  getRandomBytes: jest.fn(() => new Uint8Array(32)),
  randomUUID: jest.fn(() => require('crypto').randomUUID()),
  CryptoDigestAlgorithm: {SHA256: 'SHA256'},
  CryptoEncoding: {HEX: 'HEX', BASE64: 'BASE64'},
}));

// Mock React Native
jest.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
    select: objs => objs.ios || objs.default,
  },
  StyleSheet: {
    create: styles => styles,
  },
  NativeModules: {
    IntegrityCheck: {
      runSecurityChecks: jest.fn(() =>
        Promise.resolve({
          isRooted: false,
          isDebuggable: false,
          isDebuggerAttached: false,
          isEmulator: false,
          isTampered: false,
          hasHookingFramework: false,
          installerPackage: 'unknown',
          signatureHash: 'n/a',
        }),
      ),
    },
  },
}));

// Mock expo-localization
jest.mock('expo-localization', () => ({
  getLocales: () => [{languageCode: 'en', countryCode: 'US'}],
}));

// Mock expo-file-system
jest.mock('expo-file-system', () => ({
  getInfoAsync: jest.fn(() => Promise.resolve({exists: true})),
  readAsStringAsync: jest.fn(() => Promise.resolve()),
  writeAsStringAsync: jest.fn(() => Promise.resolve()),
  deleteAsync: jest.fn(() => Promise.resolve()),
  makeDirectoryAsync: jest.fn(() => Promise.resolve()),
  documentDirectory: 'file:///test-directory/',
}));

// Mock expo-secure-store
jest.mock('expo-secure-store', () => require('./src/__tests__/mocks/expo-secure-store'));

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () =>
  require('./src/__tests__/mocks/async-storage'),
);

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
  MaterialIcons: 'MaterialIcons',
}));

jest.mock('react-native-safe-area-context', () => {
  const inset = {top: 0, right: 0, bottom: 0, left: 0};
  return {
    SafeAreaProvider: jest.fn().mockImplementation(({children}) => children),
    SafeAreaConsumer: jest.fn().mockImplementation(({children}) => children(inset)),
    SafeAreaView: jest.fn().mockImplementation(({children}) => children),
    useSafeAreaInsets: jest.fn().mockImplementation(() => inset),
  };
});

// Mock crypto for Node.js environment
if (typeof global.crypto === 'undefined') {
  global.crypto = {
    getRandomValues: arr => {
      for (let i = 0; i < arr.length; i++) {
        arr[i] = Math.floor(Math.random() * 256);
      }
      return arr;
    },
  };
}
