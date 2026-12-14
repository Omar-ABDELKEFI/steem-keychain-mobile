/**
 * Regression tests for the full-app logical audit.
 * Each case pins a bug that was found and fixed so it cannot silently return.
 */
import * as fs from 'fs';
import * as path from 'path';
import {setActiveAccount} from '@/features/accounts/store/activeAccount.actions';

const mockGetAccount = jest.fn();
jest.mock('@/services/steem/SteemClient', () => ({
  SteemClient: {getInstance: () => ({getAccount: mockGetAccount})},
}));

const ROOT = path.resolve(__dirname, '../../..');
const read = (relative: string): string => fs.readFileSync(path.join(ROOT, relative), 'utf8');

describe('Audit regression: active account switching', () => {
  beforeEach(() => {
    mockGetAccount.mockReset();
  });

  it('switches the active account name immediately, before the RPC resolves', async () => {
    let resolveAccount: (value: unknown) => void = () => undefined;
    mockGetAccount.mockReturnValue(
      new Promise(resolve => {
        resolveAccount = resolve;
      }),
    );

    const dispatch = jest.fn();
    const pending = setActiveAccount('bob')(dispatch, () => ({activeAccount: {name: 'alice'}}));

    // The RPC is still in flight, yet the stale account (alice) must already be replaced.
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({payload: {name: 'bob'}}));

    resolveAccount({name: 'bob', balance: '1.000 STEEM'});
    await pending;
    expect(dispatch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        payload: {name: 'bob', account: {name: 'bob', balance: '1.000 STEEM'}},
      }),
    );
  });

  it('does not wipe the current account data when re-selecting the same account', async () => {
    mockGetAccount.mockResolvedValue({name: 'alice'});
    const dispatch = jest.fn();
    await setActiveAccount('alice')(dispatch, () => ({activeAccount: {name: 'alice'}}));

    const nameOnlyDispatches = (
      dispatch.mock.calls as [{payload?: Record<string, unknown>}][]
    ).filter(
      ([action]) =>
        action.payload !== undefined &&
        Object.keys(action.payload).length === 1 &&
        action.payload.name === 'alice',
    );
    // Only the SET_LAST_ACCOUNT persistence dispatch is name-only; no early "clear" dispatch.
    expect(nameOnlyDispatches).toHaveLength(1);
  });
});

describe('Audit regression: Android release configuration', () => {
  it('keeps DETECT_SCREEN_CAPTURE (expo-screen-capture crashes on Android 14+ without it)', () => {
    expect(read('android/app/src/main/AndroidManifest.xml')).toContain(
      'android.permission.DETECT_SCREEN_CAPTURE',
    );
    const appJson = JSON.parse(read('app.json')) as {
      expo: {android: {permissions: string[]; blockedPermissions: string[]}};
    };
    expect(appJson.expo.android.permissions).toContain('android.permission.DETECT_SCREEN_CAPTURE');
    expect(appJson.expo.android.blockedPermissions).not.toContain(
      'android.permission.DETECT_SCREEN_CAPTURE',
    );
  });

  it('excludes credentials storage from device-to-device transfer as well as cloud backup', () => {
    const rules = read('android/app/src/main/res/xml/data_extraction_rules.xml');
    const transfer = rules.slice(rules.indexOf('<device-transfer>'));
    for (const domain of ['root', 'sharedpref', 'database', 'file']) {
      expect(transfer).toContain(`<exclude domain="${domain}"`);
    }
  });

  it('keeps versionCode in app.json and build.gradle in sync', () => {
    const appJson = JSON.parse(read('app.json')) as {expo: {android: {versionCode: number}}};
    const gradle = read('android/app/build.gradle');
    const match = /versionCode\s+(\d+)/.exec(gradle);
    expect(match).not.toBeNull();
    expect(Number(match?.[1])).toBe(appJson.expo.android.versionCode);
  });

  it('uses valid Cloudflare Pages _headers comment syntax', () => {
    const headers = read('docs/site/_headers');
    expect(headers.startsWith('#')).toBe(true);
    expect(headers).not.toContain('/*\n  Security headers');
  });
});

describe('Audit regression: shared UI behaviour', () => {
  it('Input only treats secureTextEntry={true} as a password field', () => {
    expect(read('src/shared/components/Input.tsx')).toContain(
      'const isPassword = Boolean(secureTextEntry);',
    );
  });

  it('Button defaults to the primary variant so disabled styling always applies', () => {
    expect(read('src/shared/components/Button.tsx')).toMatch(/variant = 'primary'/);
  });

  it('transient overlays never swallow touches', () => {
    expect(read('src/shared/components/OfflineBanner.tsx')).toContain('pointerEvents="none"');
    expect(read('src/shared/components/Toast.tsx')).toContain('pointerEvents="none"');
  });

  it('hides internal phased-release UI in production builds', () => {
    expect(read('src/shared/components/ReleaseBanner.tsx')).toContain('if (!__DEV__)');
    expect(read('src/shared/components/FeatureGate.tsx')).toContain('__DEV__ ?');
  });

  it('protects every credential-entry screen from screenshots', () => {
    for (const file of [
      'src/features/auth/components/SignupScreen.tsx',
      'src/features/accounts/components/AddAccountByKeyScreen.tsx',
      'src/features/accounts/components/AddAccountByMasterScreen.tsx',
    ]) {
      expect(read(file)).toContain('useScreenshotProtection();');
    }
  });
});
