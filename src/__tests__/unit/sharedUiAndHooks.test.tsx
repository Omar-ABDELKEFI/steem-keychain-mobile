import React from 'react';
import {ErrorBoundary} from '@/shared/components/errors/ErrorBoundary';
import {OfflineBanner} from '@/shared/components/OfflineBanner';
import * as NetworkContextModule from '@/shared/context/NetworkContext';

jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(() => jest.fn()),
  configure: jest.fn(),
}));

jest.mock('@/shared/context/theme.context', () => ({
  useTheme: () => ({
    theme: {
      warning: '#F59E0B',
      text: '#FFFFFF',
      card: '#1E293B',
      borderSubtle: '#334155',
      primary: '#00D4AA',
    },
    isDark: true,
  }),
}));

describe('Phase 5: ErrorBoundary WIF/Hex Redaction & Subtree Reset Key', () => {
  it('redacts WIF private keys and 64-char hex keys in getDerivedStateFromError', () => {
    const rawError = new Error(
      'Failed signing with key 5K6xENokWSsJ2QZXesVdMMAjRYMHnEEK6rkH9coWtVSgVYZSHZZ and hex aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899',
    );
    const derived = ErrorBoundary.getDerivedStateFromError(rawError);
    expect(derived.hasError).toBe(true);
    expect(derived.error?.message).toContain('[REDACTED_WIF]');
    expect(derived.error?.message).toContain('[REDACTED_HEX]');
    expect(derived.error?.message).not.toContain(
      '5K6xENokWSsJ2QZXesVdMMAjRYMHnEEK6rkH9coWtVSgVYZSHZZ',
    );
  });

  it('increments resetKey when handleRetry is invoked so crashed subtrees remount cleanly', () => {
    const instance = new ErrorBoundary({children: <React.Fragment />});
    expect(instance.state.resetKey).toBe(0);

    // Simulate setState updater execution
    let nextState = instance.state;
    instance.setState = (updater: unknown) => {
      if (typeof updater === 'function') {
        nextState = (updater as (prev: typeof instance.state) => typeof instance.state)(
          instance.state,
        );
      }
    };

    instance.handleRetry();
    expect(nextState.hasError).toBe(false);
    expect(nextState.error).toBeNull();
    expect(nextState.resetKey).toBe(1);
  });
});

describe('Phase 5: OfflineBanner Reachability Detection', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns null when both connected and internet is reachable', () => {
    jest.spyOn(NetworkContextModule, 'useNetwork').mockReturnValue({
      isConnected: true,
      isInternetReachable: true,
      connectionType: 'wifi',
    });

    const rendered = OfflineBanner({});
    expect(rendered).toBeNull();
  });

  it('renders banner when connected to captive Wi-Fi with isInternetReachable === false', () => {
    jest.spyOn(NetworkContextModule, 'useNetwork').mockReturnValue({
      isConnected: true,
      isInternetReachable: false,
      connectionType: 'wifi',
    });

    const rendered = OfflineBanner({});
    expect(rendered).not.toBeNull();
  });

  it('renders banner when isConnected is false', () => {
    jest.spyOn(NetworkContextModule, 'useNetwork').mockReturnValue({
      isConnected: false,
      isInternetReachable: null,
      connectionType: 'none',
    });

    const rendered = OfflineBanner({});
    expect(rendered).not.toBeNull();
  });
});
