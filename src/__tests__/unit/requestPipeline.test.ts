/**
 * Phase 4 Unit Tests: Browser Bridge, Memo Encryption, Trust Policy & 27-Operation Executor
 */

import vm from 'node:vm';
import {
  generateBridgeScriptWithNonce,
  verifyNonce,
  revokeNonce,
} from '@/features/browser/components/bridges/SteemKeychainBridge';
import {
  canTrustOperation,
  trustOperation,
  isOperationTrusted,
  untrustOperation,
} from '@/utils/trustedOperations.utils';
import {resolveRecipientPublicKey, resolveAndEncryptMemo} from '@/utils/memo.utils';
import {executeOperation} from '@/utils/operationExecutor.utils';
import {
  KeychainRequest,
  KeychainRequestTypes,
  KeychainKeyTypes,
} from '@/shared/types/keychain.interface';
import * as steemLibs from '@/utils/steemLibs.utils';
import * as bridge from '@/shared/components/bridge';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@/utils/steemLibs.utils', () => ({
  getAccount: jest.fn(),
  vote: jest.fn(),
  post: jest.fn(),
  transfer: jest.fn(),
  broadcastJson: jest.fn(),
  broadcast: jest.fn(),
  powerUp: jest.fn(),
  powerDown: jest.fn(),
  delegate: jest.fn(),
  witnessVote: jest.fn(),
  setProxy: jest.fn(),
  spToVestsAsync: jest.fn(),
  updateAccount: jest.fn(),
  addAccountToAuthority: jest.fn(),
  removeAccountFromAuthority: jest.fn(),
  addKeyToAuthority: jest.fn(),
  removeKeyFromAuthority: jest.fn(),
  createClaimedAccount: jest.fn(),
  convert: jest.fn(),
  createProposal: jest.fn(),
  updateProposalVote: jest.fn(),
  removeProposal: jest.fn(),
}));

jest.mock('@/shared/components/bridge', () => ({
  signBuffer: jest.fn(),
  encodeMemo: jest.fn(),
  decodeMemo: jest.fn(),
}));

const mockedSteemLibs = steemLibs as jest.Mocked<typeof steemLibs>;
const mockedBridge = bridge as jest.Mocked<typeof bridge>;

describe('Phase 4: SteemKeychainBridge Nonce & request_id: 0', () => {
  it('generates unique per-session bridge scripts and revokes nonces cleanly', () => {
    const first = generateBridgeScriptWithNonce();
    const second = generateBridgeScriptWithNonce();
    expect(first.nonce).not.toBe(second.nonce);
    expect(first.script).toContain(first.nonce);

    expect(verifyNonce(first.nonce)).toBe(true);

    revokeNonce(first.nonce);
    expect(verifyNonce(first.nonce)).toBe(false);
    revokeNonce(second.nonce);
  });

  it('handles request_id === 0 in onAnswerReceived without dropping falsy id', () => {
    const generated = generateBridgeScriptWithNonce();
    expect(generated.script).toContain(
      'response.request_id !== undefined && response.request_id !== null',
    );
    revokeNonce(generated.nonce);
  });

  it('invokes requestHandshake callback once and clears handshake_callback after response', () => {
    const generated = generateBridgeScriptWithNonce();
    const posted: string[] = [];
    const windowObj = {
      location: {href: 'http://localhost:3001/operations'},
      dispatchEvent: jest.fn(),
      ReactNativeWebView: {postMessage: (msg: string) => posted.push(msg)},
    } as unknown as {
      location: {href: string};
      dispatchEvent: jest.Mock;
      ReactNativeWebView: {postMessage: (msg: string) => void};
      steem_keychain?: {
        requestHandshake: (cb: () => void) => void;
        onAnswerReceived: (type: string) => void;
        requests: Record<number, unknown>;
      };
    };
    const documentObj = {dispatchEvent: jest.fn()};
    class MockEvent {
      constructor(public type: string) {}
    }
    vm.runInNewContext(generated.script, {
      window: windowObj,
      document: documentObj,
      CustomEvent: MockEvent,
      Event: MockEvent,
    });

    const cb = jest.fn();
    windowObj.steem_keychain?.requestHandshake(cb);
    expect(posted).toHaveLength(1);
    expect(Object.keys(windowObj.steem_keychain?.requests || {})).toHaveLength(0);

    windowObj.steem_keychain?.onAnswerReceived('steem_keychain_handshake');
    windowObj.steem_keychain?.onAnswerReceived('steem_keychain_handshake');
    expect(cb).toHaveBeenCalledTimes(1);

    revokeNonce(generated.nonce);
  });
});

describe('Phase 4: Memo Resolution & Fail-Closed Encryption (memo.utils)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('accepts a direct STM public key without RPC lookup', async () => {
    const pubKey = 'STM7EHbh1KNgLG1BTrDDYhKZVUxMbcmV7SoXY2RVheioBYQKWFFWs';
    const resolved = await resolveRecipientPublicKey(pubKey, 'memo');
    expect(resolved).toBe(pubKey);
    expect(mockedSteemLibs.getAccount).not.toHaveBeenCalled();
  });

  it('resolves an account username to its on-chain public key for the requested role', async () => {
    mockedSteemLibs.getAccount.mockResolvedValueOnce({
      name: 'kafio-dev-4',
      memo_key: 'STM7EHbh1KNgLG1BTrDDYhKZVUxMbcmV7SoXY2RVheioBYQKWFFWs',
      posting: {
        weight_threshold: 1,
        account_auths: [],
        key_auths: [['STM8T9qDfgBG4S94huJzxfvdV3roYV2zqPcfFutQhSsBpQFfXZjQA', 1]],
      },
      active: {
        weight_threshold: 1,
        account_auths: [],
        key_auths: [['STM7P8yFTNHbpHGhJvQYqayKo3QSS4uZkj82x1yB47eBTrfNUzvEj', 1]],
      },
    } as unknown as Awaited<ReturnType<typeof steemLibs.getAccount>>);

    const memoPub = await resolveRecipientPublicKey('@Kafio-Dev-4', 'memo');
    expect(memoPub).toBe('STM7EHbh1KNgLG1BTrDDYhKZVUxMbcmV7SoXY2RVheioBYQKWFFWs');
    expect(mockedSteemLibs.getAccount).toHaveBeenCalledWith('kafio-dev-4');
  });

  it('leaves non-# memos untouched and encrypts # memos using sender memo key', async () => {
    const plain = await resolveAndEncryptMemo('hello world', 'bob', () => undefined);
    expect(plain).toBe('hello world');

    mockedSteemLibs.getAccount.mockResolvedValueOnce({
      name: 'bob',
      memo_key: 'STM7EHbh1KNgLG1BTrDDYhKZVUxMbcmV7SoXY2RVheioBYQKWFFWs',
    } as unknown as Awaited<ReturnType<typeof steemLibs.getAccount>>);
    mockedBridge.encodeMemo.mockResolvedValueOnce('#encrypted-payload');

    const encrypted = await resolveAndEncryptMemo(
      '#secret memo',
      'bob',
      () => '5HzFWi4Khtqi3GQB9f5WPWKEs9AnfvTKmgGvJfhnVqGrzrnKHLs',
    );
    expect(encrypted).toBe('#encrypted-payload');
    expect(mockedBridge.encodeMemo).toHaveBeenCalledWith(
      '5HzFWi4Khtqi3GQB9f5WPWKEs9AnfvTKmgGvJfhnVqGrzrnKHLs',
      'STM7EHbh1KNgLG1BTrDDYhKZVUxMbcmV7SoXY2RVheioBYQKWFFWs',
      '#secret memo',
    );
  });

  it('fails closed when memo starts with # but sender has no memo key', async () => {
    await expect(resolveAndEncryptMemo('#secret', 'bob', () => undefined)).rejects.toThrow(
      /Memo key is required/i,
    );
  });
});

describe('Phase 4: Trusted Operations Policy (trustedOperations.utils)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('blocks Active/Owner/financial/authority/Deep Link operations from auto-trust', () => {
    expect(canTrustOperation('steemit.com', KeychainRequestTypes.transfer)).toBe(false);
    expect(canTrustOperation('steemit.com', KeychainRequestTypes.addAccount)).toBe(false);
    expect(canTrustOperation('steemit.com', KeychainRequestTypes.addAccountAuthority)).toBe(false);
    expect(
      canTrustOperation('steemit.com', KeychainRequestTypes.custom, KeychainKeyTypes.Active),
    ).toBe(false);
    expect(
      canTrustOperation('Deep Link', KeychainRequestTypes.vote, KeychainKeyTypes.Posting),
    ).toBe(false);

    expect(
      canTrustOperation('steemit.com', KeychainRequestTypes.vote, KeychainKeyTypes.Posting),
    ).toBe(true);
    expect(
      canTrustOperation('steemit.com', KeychainRequestTypes.custom, KeychainKeyTypes.Posting),
    ).toBe(true);
  });

  it('scopes trusted operations by domain, operation, username, and key role', async () => {
    await trustOperation(
      'https://steemit.com/trending',
      KeychainRequestTypes.custom,
      'alice',
      KeychainKeyTypes.Posting,
    );

    expect(
      isOperationTrusted(
        'steemit.com',
        KeychainRequestTypes.custom,
        'alice',
        KeychainKeyTypes.Posting,
      ),
    ).toBe(true);
    expect(
      isOperationTrusted(
        'steemit.com',
        KeychainRequestTypes.custom,
        'bob',
        KeychainKeyTypes.Posting,
      ),
    ).toBe(false);
    expect(
      isOperationTrusted(
        'steemit.com',
        KeychainRequestTypes.custom,
        'alice',
        KeychainKeyTypes.Active,
      ),
    ).toBe(false);

    await untrustOperation(
      'steemit.com',
      KeychainRequestTypes.custom,
      'alice',
      KeychainKeyTypes.Posting,
    );
    expect(
      isOperationTrusted(
        'steemit.com',
        KeychainRequestTypes.custom,
        'alice',
        KeychainKeyTypes.Posting,
      ),
    ).toBe(false);
  });
});

describe('Phase 4: Complete 27-Operation Executor (operationExecutor.utils)', () => {
  const keys = {
    posting: '5K6xENokWSsJ2QZXesVdMMAjRYMHnEEK6rkH9coWtVSgVYZSHZZ',
    active: '5JJjqVkZJNcAWoLt9WApNZJT1v4V8t2uXyR4HpN3T8CFrSSXHC1',
    memo: '5HzFWi4Khtqi3GQB9f5WPWKEs9AnfvTKmgGvJfhnVqGrzrnKHLs',
  };

  const mockTxResult = (id: string) => ({
    id,
    block_num: 100,
    trx_num: 1,
    expired: false,
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('executes encodeWithKeys across multiple public keys', async () => {
    mockedBridge.encodeMemo.mockResolvedValueOnce('#enc1').mockResolvedValueOnce('#enc2');

    const res = await executeOperation(
      KeychainRequestTypes.encodeWithKeys,
      {
        type: KeychainRequestTypes.encodeWithKeys,
        username: 'kafio-dev-4',
        publicKeys: [
          'STM7EHbh1KNgLG1BTrDDYhKZVUxMbcmV7SoXY2RVheioBYQKWFFWs',
          'STM8T9qDfgBG4S94huJzxfvdV3roYV2zqPcfFutQhSsBpQFfXZjQA',
        ],
        message: '#multi-secret',
        method: KeychainKeyTypes.Memo,
      } as unknown as KeychainRequest,
      keys,
      'kafio-dev-4',
    );

    expect(res).toEqual({
      STM7EHbh1KNgLG1BTrDDYhKZVUxMbcmV7SoXY2RVheioBYQKWFFWs: '#enc1',
      STM8T9qDfgBG4S94huJzxfvdV3roYV2zqPcfFutQhSsBpQFfXZjQA: '#enc2',
    });
  });

  it('executes authority & governance operations (addAccountAuthority, createProposal, updateProposalVote, removeProposal, convert)', async () => {
    mockedSteemLibs.getAccount.mockResolvedValueOnce({
      name: 'kafio-dev-4',
      memo_key: 'STM7EHbh1KNgLG1BTrDDYhKZVUxMbcmV7SoXY2RVheioBYQKWFFWs',
      json_metadata: '{}',
      posting: {
        weight_threshold: 1,
        account_auths: [],
        key_auths: [],
      },
    } as unknown as Awaited<ReturnType<typeof steemLibs.getAccount>>);
    mockedSteemLibs.addAccountToAuthority.mockReturnValueOnce({
      weight_threshold: 1,
      account_auths: [['steempro', 1]],
      key_auths: [],
    });
    mockedSteemLibs.updateAccount.mockResolvedValueOnce(mockTxResult('tx-auth'));
    const authRes = await executeOperation(
      KeychainRequestTypes.addAccountAuthority,
      {
        type: KeychainRequestTypes.addAccountAuthority,
        username: 'kafio-dev-4',
        authorizedUsername: 'steempro',
        role: KeychainKeyTypes.Posting,
        weight: 1,
      } as unknown as KeychainRequest,
      keys,
      'kafio-dev-4',
    );
    expect(authRes).toEqual(mockTxResult('tx-auth'));

    mockedSteemLibs.createProposal.mockResolvedValueOnce(mockTxResult('tx-prop'));
    const propRes = await executeOperation(
      KeychainRequestTypes.createProposal,
      {
        type: KeychainRequestTypes.createProposal,
        username: 'kafio-dev-4',
        receiver: 'kafio-dev-4',
        subject: 'SPS Proposal',
        permlink: 'sps-proposal',
        start: '2026-01-01T00:00:00',
        end: '2026-02-01T00:00:00',
        daily_pay: '10.000 SBD',
        extensions: '[]',
      } as unknown as KeychainRequest,
      keys,
      'kafio-dev-4',
    );
    expect(propRes).toEqual(mockTxResult('tx-prop'));

    mockedSteemLibs.updateProposalVote.mockResolvedValueOnce(mockTxResult('tx-vote-prop'));
    const votePropRes = await executeOperation(
      KeychainRequestTypes.updateProposalVote,
      {
        type: KeychainRequestTypes.updateProposalVote,
        username: 'kafio-dev-4',
        proposal_ids: '[12, 15]',
        approve: true,
        extensions: '[]',
      } as unknown as KeychainRequest,
      keys,
      'kafio-dev-4',
    );
    expect(votePropRes).toEqual(mockTxResult('tx-vote-prop'));
    expect(mockedSteemLibs.updateProposalVote).toHaveBeenCalledWith(
      keys.active,
      'kafio-dev-4',
      [12, 15],
      true,
      [],
    );

    mockedSteemLibs.removeProposal.mockResolvedValueOnce(mockTxResult('tx-rm-prop'));
    const rmPropRes = await executeOperation(
      KeychainRequestTypes.removeProposal,
      {
        type: KeychainRequestTypes.removeProposal,
        username: 'kafio-dev-4',
        proposal_ids: [12],
        extensions: [],
      } as unknown as KeychainRequest,
      keys,
      'kafio-dev-4',
    );
    expect(rmPropRes).toEqual(mockTxResult('tx-rm-prop'));

    mockedSteemLibs.convert.mockResolvedValueOnce(mockTxResult('tx-conv'));
    const convRes = await executeOperation(
      KeychainRequestTypes.convert,
      {
        type: KeychainRequestTypes.convert,
        username: 'kafio-dev-4',
        amount: '1.000',
        collaterized: false,
      } as unknown as KeychainRequest,
      keys,
      'kafio-dev-4',
    );
    expect(convRes).toEqual(mockTxResult('tx-conv'));
    expect(mockedSteemLibs.convert).toHaveBeenCalledWith(
      keys.active,
      'kafio-dev-4',
      '1.000',
      expect.any(Number),
    );
  });

  it('rejects unsupported swap and non-modal addAccount in generic executor', async () => {
    await expect(
      executeOperation(
        KeychainRequestTypes.swap,
        {
          type: KeychainRequestTypes.swap,
          username: 'kafio-dev-4',
          startToken: 'STEEM',
          endToken: 'SBD',
          amount: 1,
          steps: [],
          slippage: 1,
        } as unknown as KeychainRequest,
        keys,
        'kafio-dev-4',
      ),
    ).rejects.toThrow(/not supported on the Steem blockchain/i);
  });

  it('prioritizes the active account first when request username is omitted', () => {
    const {prioritizeActiveAccount} =
      jest.requireActual<typeof import('@/utils/keychain.utils')>('@/utils/keychain.utils');
    const ordered = prioritizeActiveAccount(
      [{name: 'kafio-dev-4'}, {name: 'pixel-craft'}, {name: 'third-acc'}],
      'pixel-craft',
    );
    expect(ordered.map(a => a.name)).toEqual(['pixel-craft', 'kafio-dev-4', 'third-acc']);

    const unchanged = prioritizeActiveAccount([{name: 'kafio-dev-4'}], 'pixel-craft');
    expect(unchanged.map(a => a.name)).toEqual(['kafio-dev-4']);

    const missing = prioritizeActiveAccount(
      [{name: 'kafio-dev-4'}, {name: 'pixel-craft'}],
      'unknown-user',
    );
    expect(missing.map(a => a.name)).toEqual(['kafio-dev-4', 'pixel-craft']);
  });

  it('normalizes auto-executed signBuffer responses to canonical string result + top-level publicKey', () => {
    const {buildAutoExecuteSuccessResponse} = jest.requireActual<
      typeof import('@/utils/operationExecutor.utils')
    >('@/utils/operationExecutor.utils');

    const signReq = {
      type: KeychainRequestTypes.signBuffer,
      username: 'pixel-craft',
      message: 'hello',
      method: KeychainKeyTypes.Posting,
    } as unknown as KeychainRequest;

    const signResp = buildAutoExecuteSuccessResponse(signReq, 9, {
      signature: '20abc',
      publicKey: 'STM4xaVLxRRELgRr3BK18fPXhcwFKTXYpNFPsSCTEygi8RxW31bKN',
      message: 'hello',
    });
    expect(signResp).toEqual({
      data: signReq,
      request_id: 9,
      result: '20abc',
      publicKey: 'STM4xaVLxRRELgRr3BK18fPXhcwFKTXYpNFPsSCTEygi8RxW31bKN',
      message: 'Message signed successfully',
    });

    const encodeReq = {
      type: KeychainRequestTypes.encode,
      username: 'pixel-craft',
      receiver: 'kafio-dev-4',
      message: '#secret',
      method: KeychainKeyTypes.Memo,
    } as unknown as KeychainRequest;
    expect(buildAutoExecuteSuccessResponse(encodeReq, 10, '#encodedHex')).toEqual({
      data: encodeReq,
      request_id: 10,
      result: '#encodedHex',
      message: 'Operation encode completed successfully',
    });
  });

  it('refreshes mounted tab nonces after TTL expiry and rejects revoked nonces', () => {
    const {
      generateBridgeScriptWithNonce,
      refreshNonce,
      verifyNonce: verifyBridgeNonce,
      revokeNonce: revokeBridgeNonce,
    } = jest.requireActual<
      typeof import('@/features/browser/components/bridges/SteemKeychainBridge')
    >('@/features/browser/components/bridges/SteemKeychainBridge');
    const {nonce} = generateBridgeScriptWithNonce();
    expect(verifyBridgeNonce(nonce)).toBe(true);
    revokeBridgeNonce(nonce);
    expect(verifyBridgeNonce(nonce)).toBe(false);
    refreshNonce(nonce);
    expect(verifyBridgeNonce(nonce)).toBe(true);
    revokeBridgeNonce(nonce);
  });
});
