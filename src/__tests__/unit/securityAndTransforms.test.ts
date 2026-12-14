import React from 'react';
import {Logger} from '@/services/logging';
import {isDeviceCompromised} from '@/utils/security.utils';
import {defaultPreferences} from '@/features/settings/store/preferences.actions';
import {DarkTheme} from '@/shared/styles/theme/colors';
import transforms from '@/store/transforms';

jest.mock('react-native', () => ({
  Platform: {OS: 'ios', select: (objs: Record<string, unknown>) => objs.ios ?? objs.default},
  StyleSheet: {create: <T>(styles: T): T => styles},
  Dimensions: {get: () => ({width: 375, height: 812})},
  View: 'View',
  Text: 'Text',
  TouchableOpacity: 'TouchableOpacity',
  ActivityIndicator: 'ActivityIndicator',
  NativeModules: {},
}));

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    addEventListener: jest.fn(() => jest.fn()),
    configure: jest.fn(),
  },
}));

jest.mock('@/utils/security.utils', () => ({
  isDeviceCompromised: jest.fn(),
}));

jest.mock('@/navigators/RootNavigator', () => () => null);
jest.mock('@/shared/components/bridge', () => () => null);
jest.mock('@/shared/components/OfflineBanner', () => ({OfflineBanner: () => null}));
jest.mock('@/features/auth/hooks/useAutoLock', () => () => undefined);
jest.mock('@/utils/linking.utils', () => ({
  __esModule: true,
  default: jest.fn(() => Promise.resolve()),
  clearLinkingListeners: jest.fn(),
}));
jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));
jest.mock('@react-navigation/native', () => ({
  NavigationContainer: () => null,
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardProvider: ({children}: {children: React.ReactNode}) => children,
}));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
  hideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('redux-persist', () => ({
  createTransform: <I, O>(
    inbound: (state: I, key: string) => O,
    outbound: (state: O, key: string) => I,
    config?: Record<string, unknown>,
  ) => ({inbound, outbound, config}),
}));
jest.mock('@/shared/context/theme.context', () => {
  const actual = jest.requireActual<typeof import('@/shared/context/theme.context')>(
    '@/shared/context/theme.context',
  );
  const {DarkTheme: theme} = jest.requireActual<typeof import('@/shared/styles/theme/colors')>(
    '@/shared/styles/theme/colors',
  );
  return {
    ...actual,
    useTheme: () => ({theme, isDark: true, setDarkMode: jest.fn(), toggleTheme: jest.fn()}),
  };
});

import {SecurityWarningScreen, evaluateDeviceIntegrity} from '../../SteemApp';

interface MockElement {
  type?: unknown;
  props?: {
    children?: unknown;
    accessibilityRole?: string;
    onPress?: () => void;
  };
}

const collectText = (node: unknown): string[] => {
  if (typeof node === 'string' || typeof node === 'number') {
    return [String(node)];
  }
  if (Array.isArray(node)) {
    return node.flatMap(collectText);
  }
  if (node && typeof node === 'object') {
    const el = node as MockElement;
    return collectText(el.props?.children);
  }
  return [];
};

const findElements = (node: unknown, predicate: (el: MockElement) => boolean): MockElement[] => {
  if (!node || typeof node !== 'object') {
    return [];
  }
  if (Array.isArray(node)) {
    return node.flatMap(child => findElements(child, predicate));
  }
  const el = node as MockElement;
  const matches = predicate(el) ? [el] : [];
  return [...matches, ...findElements(el.props?.children, predicate)];
};

describe('SteemApp integrity checks and SecurityWarningScreen', () => {
  const mockedIsCompromised = isDeviceCompromised as jest.MockedFunction<
    typeof isDeviceCompromised
  >;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render accessible warning text and trigger retry callback', () => {
    const onRetry = jest.fn();
    const element = SecurityWarningScreen({onRetry}) as unknown as MockElement;

    expect(element.props?.accessibilityRole).toBe('alert');
    const renderedText = collectText(element).join(' ');
    expect(renderedText).toContain('Device Security Check Failed');
    expect(renderedText).toContain('rooted, jailbroken, tampered with');
    expect(renderedText).toContain('Retry Security Check');

    const buttons = findElements(element, el => el.props?.accessibilityRole === 'button');
    expect(buttons).toHaveLength(1);
    buttons[0].props?.onPress?.();
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(DarkTheme.error).toBeDefined();
  });

  it('should skip device integrity blocking in dev mode', async () => {
    const result = await evaluateDeviceIntegrity(true);
    expect(result).toBe(false);
    expect(mockedIsCompromised).not.toHaveBeenCalled();
  });

  it('should block when device is compromised in production mode', async () => {
    mockedIsCompromised.mockResolvedValueOnce(true);
    await expect(evaluateDeviceIntegrity(false)).resolves.toBe(true);
    expect(mockedIsCompromised).toHaveBeenCalledTimes(1);
  });

  it('should allow clean devices in production mode', async () => {
    mockedIsCompromised.mockResolvedValueOnce(false);
    await expect(evaluateDeviceIntegrity(false)).resolves.toBe(false);
  });

  it('should fail closed and log when integrity check throws in production mode', async () => {
    const loggerSpy = jest.spyOn(Logger, 'error').mockImplementation(() => undefined);
    mockedIsCompromised.mockRejectedValueOnce(new Error('Native module failure'));

    await expect(evaluateDeviceIntegrity(false)).resolves.toBe(true);
    expect(loggerSpy).toHaveBeenCalledWith(
      '[SteemApp] Device integrity check failed',
      expect.any(Error),
    );
    loggerSpy.mockRestore();
  });
});

describe('Redux persist transforms safety', () => {
  interface TransformEntry {
    in: (state: unknown, key: string) => unknown;
    out: (state: unknown, key: string) => unknown;
  }

  // redux-persist transform shape or mocked transform shape
  const getTransformFns = (index: number): TransformEntry => {
    const t = transforms.at(index) as unknown as {
      in?: (state: unknown, key: string) => unknown;
      out?: (state: unknown, key: string) => unknown;
      inbound?: (state: unknown, key: string) => unknown;
      outbound?: (state: unknown, key: string) => unknown;
    };
    return {
      in: t.in ?? t.inbound ?? (() => undefined),
      out: t.out ?? t.outbound ?? (() => undefined),
    };
  };

  it('accountsTransform should strip malformed or unencrypted account objects and reject non-array state', () => {
    const accountsTx = getTransformFns(0);
    expect(accountsTx.in(null, 'accounts')).toEqual([]);
    expect(accountsTx.out('corrupted', 'accounts')).toEqual([]);

    const encryptedPayload = `v2:${'0123456789abcdef'.repeat(4)}U2FsdGVkX19BQUFBQUFBQQ==`;
    const validAccount = {
      name: 'alice',
      keys: {
        posting: encryptedPayload,
        postingPubkey: 'STM8T9qDfgBG4S94huJzxfvdV3roYV2zqPcfFutQhSsBpQFfXZjQA',
      },
    };
    const plaintextWifAccount = {
      name: 'mallory',
      keys: {posting: '5K6xENokWSsJ2QZXesVdMMAjRYMHnEEK6rkH9coWtVSgVYZSHZZ'},
    };
    const input = [validAccount, plaintextWifAccount, null, {name: '', keys: {}}, {name: 'bob'}];
    expect(accountsTx.in(input, 'accounts')).toEqual([validAccount]);
    expect(accountsTx.out(input, 'accounts')).toEqual([validAccount]);
  });

  it('preferencesTransform should merge defaults and coerce corrupted array fields safely', () => {
    const prefTx = getTransformFns(3);
    const corrupted = {
      hiddenTokens: 'not-an-array',
      favoriteUsers: {invalid: true},
    };
    const rehydrated = prefTx.out(corrupted, 'preferences') as Record<string, unknown>;
    expect(rehydrated.hiddenTokens).toEqual([]);
    expect(rehydrated.favoriteUsers).toEqual([]);
    expect(rehydrated.currency).toBe(defaultPreferences.currency);

    const valid = {
      hiddenTokens: ['TESTS'],
      favoriteUsers: ['steemitblog'],
    };
    const preserved = prefTx.out(valid, 'preferences') as Record<string, unknown>;
    expect(preserved.hiddenTokens).toEqual(['TESTS']);
    expect(preserved.favoriteUsers).toEqual(['steemitblog']);
  });
});
