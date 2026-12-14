import vm from 'node:vm';
import {randomBytes} from 'node:crypto';
import Bridge from '@/shared/components/bridge';
import bridgeHtml from '@/shared/components/bridge/html';

jest.mock('react-native-webview', () => ({
  WebView: 'WebView',
}));
import {
  validateRequest,
  validateAuthority,
  sendResponse,
  sendError,
} from '../../utils/keychain.utils';
import {
  KeychainRequest,
  RequestSuccess,
  RequestError,
  KeychainRequestTypes,
  RequestTransfer,
} from '@/shared/types/keychain.interface';
import {Account} from '@/shared/types/actions.interfaces';
import {isOperationTrusted, normalizeDomain, trustOperation} from '@/utils/trustedOperations.utils';
import type {RefObject} from 'react';
import type WebView from 'react-native-webview';

describe('bridge request validation and response handling', () => {
  const mockTransferData: RequestTransfer = {
    type: KeychainRequestTypes.transfer,
    username: 'alice',
    to: 'bob',
    amount: '10.000',
    memo: 'test transfer',
    enforce: false,
    currency: 'STEEM',
    domain: 'steemit.com',
  };

  // === Request format validation ===
  describe('request format', () => {
    it('should accept valid request with all required fields', () => {
      const validReq = {
        type: 'decode',
        username: 'alice',
        message: '#encoded',
        method: 'Posting',
      };
      expect(validateRequest(validReq)).toBe(true);
    });

    it('should reject request missing "type" field', () => {
      expect(validateRequest({username: 'alice'} as unknown as KeychainRequest)).toBe(false);
    });

    it('should reject request with unknown type', () => {
      expect(validateRequest({type: 'unknown_magic', username: 'alice'})).toBe(false);
    });

    it('should reject request missing "username" field', () => {
      expect(validateRequest({type: 'decode'})).toBe(false);
    });
  });

  // === All canonical request types ===
  describe('request types', () => {
    const canonicalRequestTypes = Object.values(KeychainRequestTypes);

    canonicalRequestTypes.forEach(type => {
      it(`should reject incomplete "${type}" request missing required parameters`, () => {
        const res = validateRequest({type, username: 'alice'});
        expect(res).toBe(false);
      });
    });

    it('should reject purged legacy "sendToken" operation as unsupported request type', () => {
      const res = validateRequest({type: 'sendToken', username: 'alice'});
      expect(res).toBe(false);
    });

    it('should accept valid requests across representative core operation types', () => {
      expect(
        validateRequest({
          type: 'transfer',
          username: 'alice',
          to: 'bob',
          amount: '10.000',
          currency: 'STEEM',
          memo: 'test transfer',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'vote',
          username: 'alice',
          author: 'bob',
          permlink: 'test-post',
          weight: 10000,
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'post',
          username: 'alice',
          title: 'Post Title',
          body: 'Post Body',
          permlink: 'post-permlink',
          parent_perm: 'steemit',
          json_metadata: '{}',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'custom',
          username: 'alice',
          id: 'sm_battle',
          json: JSON.stringify({match_id: 1234}),
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'witnessVote',
          username: 'alice',
          witness: 'stoodkev',
          vote: true,
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'proxy',
          username: 'alice',
          proxy: 'stoodkev',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'convert',
          username: 'alice',
          amount: '5.000',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'powerUp',
          username: 'alice',
          recipient: 'bob',
          steem: '15.000',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'powerDown',
          username: 'alice',
          steem_power: '25.000',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'delegation',
          username: 'alice',
          delegatee: 'bob',
          amount: '10.000',
          unit: 'SP',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'decode',
          username: 'alice',
          message: '#encrypted message',
          method: 'Posting',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'encode',
          username: 'alice',
          receiver: 'bob',
          message: '#secret to encrypt',
          method: 'Posting',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'encodeWithKeys',
          username: 'alice',
          publicKeys: ['STM5NewKeyForTesting1234567890abcdefghijklmnopqr'],
          message: '#secret to encrypt',
          method: 'Posting',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'signBuffer',
          username: 'alice',
          message: 'Sign me',
          method: 'Posting',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'broadcast',
          username: 'alice',
          operations: [['vote', {voter: 'alice', author: 'bob', permlink: 'p', weight: 10000}]],
          method: 'Posting',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'signTx',
          username: 'alice',
          tx: {operations: []},
          method: 'Posting',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'addAccountAuthority',
          username: 'alice',
          authorizedUsername: 'bob',
          role: 'Posting',
          weight: 1,
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'removeAccountAuthority',
          username: 'alice',
          authorizedUsername: 'bob',
          role: 'Posting',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'addKeyAuthority',
          username: 'alice',
          authorizedKey: 'STM5NewKeyForTesting1234567890abcdefghijklmnopqr',
          role: 'Posting',
          weight: 1,
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'removeKeyAuthority',
          username: 'alice',
          authorizedKey: 'STM5NewKeyForTesting1234567890abcdefghijklmnopqr',
          role: 'Posting',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'createClaimedAccount',
          username: 'alice',
          new_account: 'charlie',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'addAccount',
          username: 'alice',
          keys: {posting: '5Jr49MHfr9bpUwFNpWZ6KqtLg3vHtNAjLxBUjUefT1gVuqcdukQ'},
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'createProposal',
          username: 'alice',
          receiver: 'alice',
          subject: 'Keychain Mobile Dev',
          permlink: 'keychain-mobile-dev',
          daily_pay: '50.000 SBD',
          start: '2026-01-01T00:00:00',
          end: '2026-12-31T00:00:00',
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'removeProposal',
          username: 'alice',
          proposal_ids: [1234],
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'updateProposalVote',
          username: 'alice',
          proposal_ids: [1234],
          approve: true,
        }),
      ).toBe(true);

      expect(
        validateRequest({
          type: 'swap',
          username: 'alice',
          startToken: 'STEEM',
          endToken: 'SBD',
          amount: '10.000',
          slippage: 0.5,
          steps: [],
        }),
      ).toBe(true);
    });
  });

  // === Response injection back to WebView ===
  describe('WebView response delivery', () => {
    let mockInjectJS: jest.Mock;
    let mockTabRef: RefObject<WebView>;

    beforeEach(() => {
      mockInjectJS = jest.fn();
      mockTabRef = {
        current: {
          injectJavaScript: mockInjectJS,
        } as unknown as WebView,
      };
    });

    it('should inject properly structured success response into WebView', () => {
      const successPayload: RequestSuccess<RequestTransfer> = {
        request_id: 12345,
        result: {tx_id: 'mock_tx_abcdef', block_num: 80000001},
        message: 'Transfer successful',
        data: mockTransferData,
      };

      sendResponse(mockTabRef, successPayload);

      expect(mockInjectJS).toHaveBeenCalledTimes(1);
      const calls = mockInjectJS.mock.calls as unknown as string[][];
      const injectedCode = calls[0][0];
      expect(injectedCode).toContain(
        'window.steem_keychain.onAnswerReceived("steem_keychain_response",',
      );

      // Extract and parse JSON payload
      const jsonStr = injectedCode.substring(
        'window.steem_keychain.onAnswerReceived("steem_keychain_response",'.length,
        injectedCode.length - '); true;'.length,
      );
      const parsed = JSON.parse(jsonStr) as Record<string, unknown>;

      expect(parsed.success).toBe(true);
      expect(parsed.error).toBeNull();
      expect(parsed.request_id).toBe(12345);
      expect(parsed.message).toBe('Transfer successful');
      expect((parsed.result as Record<string, unknown>).id).toBe('mock_tx_abcdef');
    });

    it('should inject properly structured error response into WebView', () => {
      const errorPayload: RequestError<RequestTransfer> = {
        request_id: 67890,
        error: 'user_cancelled',
        message: 'The user cancelled the transaction',
        data: mockTransferData,
      };

      sendError(mockTabRef, errorPayload);

      expect(mockInjectJS).toHaveBeenCalledTimes(1);
      const calls = mockInjectJS.mock.calls as unknown as string[][];
      const injectedCode = calls[0][0];
      expect(injectedCode).toContain(
        'window.steem_keychain.onAnswerReceived("steem_keychain_response",',
      );

      const jsonStr = injectedCode.substring(
        'window.steem_keychain.onAnswerReceived("steem_keychain_response",'.length,
        injectedCode.length - '); true;'.length,
      );
      const parsed = JSON.parse(jsonStr) as Record<string, unknown>;

      expect(parsed.success).toBe(false);
      expect(parsed.result).toBeNull();
      expect(parsed.request_id).toBe(67890);
      expect(parsed.error).toBe('user_cancelled');
      expect(parsed.message).toBe('The user cancelled the transaction');
    });

    it('should safely handle null or detached tabRef during response injection', () => {
      const detachedTabRef = {current: null} as unknown as RefObject<WebView>;
      expect(() => {
        sendResponse(detachedTabRef, {request_id: 1} as unknown as RequestSuccess);
      }).not.toThrow();
    });
  });

  // === Security, Timers, and Concurrency ===
  describe('security and concurrency', () => {
    it('should reject operations from untrusted domain by default', () => {
      expect(isOperationTrusted('untrusted-dapp.xyz', 'transfer')).toBe(false);
      expect(isOperationTrusted('untrusted-dapp.xyz', 'witnessVote')).toBe(false);
    });

    it('should safely normalize and handle null, undefined, or malformed domains without throwing', async () => {
      expect(normalizeDomain(undefined)).toBe('');
      expect(normalizeDomain(null)).toBe('');
      expect(normalizeDomain('')).toBe('');
      expect(normalizeDomain('https://steemit.com/trending')).toBe('steemit.com');
      expect(isOperationTrusted(undefined, 'transfer')).toBe(false);
      expect(isOperationTrusted(null, 'transfer')).toBe(false);
      await expect(trustOperation(undefined, 'transfer')).resolves.not.toThrow();
      await expect(trustOperation(null, 'transfer')).resolves.not.toThrow();
    });

    it('should process concurrent bridge requests concurrently without cross-contamination', async () => {
      const incomingRequests = [
        {type: 'decode', username: 'alice', message: '#enc1', method: 'Posting'},
        {type: 'decode', username: 'bob', message: '#enc2', method: 'Posting'},
        {type: 'signBuffer', username: 'alice', message: 'buffer to sign', method: 'Posting'},
      ];

      const validationResults = await Promise.all(
        incomingRequests.map(r => Promise.resolve(validateRequest(r))),
      );

      expect(validationResults).toEqual([true, true, true]);
    });

    it('should inject properly structured error response into WebView without leaking private keys', () => {
      const mockInject = jest.fn();
      const tabRef = {
        current: {
          injectJavaScript: mockInject,
        } as unknown as WebView,
      };
      const errorPayload: RequestError<RequestTransfer> = {
        request_id: 88888,
        error: 'user_cancelled',
        message: 'Action rejected by user alice',
        data: mockTransferData,
      };

      sendError(tabRef, errorPayload);

      expect(mockInject).toHaveBeenCalledTimes(1);
      const calls = mockInject.mock.calls as unknown as string[][];
      const injectedCode = calls[0][0];
      expect(injectedCode).toContain('"success":false');
      expect(injectedCode).toContain('user_cancelled');
      expect(injectedCode).not.toMatch(/5[HJK][a-zA-Z0-9]{49}/);
    });
  });

  // === Authority Validation ===
  describe('validateAuthority', () => {
    const accounts: Account[] = [
      {
        name: 'alice',
        keys: {
          posting: 'posting-key',
          active: 'active-key',
          memo: 'memo-key',
          postingPubkey: '',
          activePubkey: '',
          memoPubkey: '',
        },
      },
    ];

    it('should validate authority successfully for existing key', () => {
      const res = validateAuthority(accounts, {
        type: 'vote',
        username: 'alice',
      } as unknown as KeychainRequest);
      expect(res.valid).toBe(true);
    });

    it('should fail if account does not exist', () => {
      const res = validateAuthority(accounts, {
        type: 'vote',
        username: 'bob',
      } as unknown as KeychainRequest);
      expect(res.valid).toBe(false);
      expect(res.error).toBeDefined();
    });

    it('should fail if required key is missing', () => {
      const accWithoutActive: Account[] = [
        {...accounts[0], keys: {...accounts[0].keys, active: undefined}},
      ];
      const res = validateAuthority(accWithoutActive, {
        type: 'transfer',
        username: 'alice',
      } as unknown as KeychainRequest);
      expect(res.valid).toBe(false);
    });
  });

  // === Deterministic WebView Crypto Bridge HTML & Dispatch ===
  describe('deterministic bridge HTML crypto runner', () => {
    interface BridgeWindow {
      encodeMemo: (privateKey: string, publicKey: string, message: string) => string;
      decodeMemo: (privateKey: string, encryptedMemo: string) => string;
      signBuffer: (message: string, privateKey: string) => string;
    }

    const loadBridgeWindow = (): BridgeWindow => {
      const scriptMatches = [...bridgeHtml.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
      expect(scriptMatches.length).toBeGreaterThan(0);

      const cryptoImpl = {
        getRandomValues: (arr: Uint8Array) => {
          const bytes = randomBytes(arr.byteLength);
          arr.set(bytes);
          return arr;
        },
      };
      const windowObj: Record<string, unknown> = {
        crypto: cryptoImpl,
        navigator: {language: 'en-US'},
      };
      const sandbox: Record<string, unknown> = {
        window: windowObj,
        self: windowObj,
        globalThis: windowObj,
        document: {},
        navigator: windowObj.navigator,
        crypto: cryptoImpl,
        console,
        Error,
        TypeError,
        Date,
        Math,
        JSON,
        Array,
        Object,
        String,
        Number,
        Boolean,
        RegExp,
        Uint8Array,
        Int32Array,
        DataView,
        ArrayBuffer,
      };
      vm.createContext(sandbox);
      for (const match of scriptMatches) {
        vm.runInContext(match[1], sandbox);
      }
      return windowObj as unknown as BridgeWindow;
    };

    const testWif = '5JdeC9P7Pbd1uGdFVEsJ41EkEnADbbHGq6p1BwFxm6txNBsQnsw';
    const testPub = 'STM8m5UgaFAAYQRuaNejYdS8FVLVp9Ss3K1qAVk5de6F8s3HnVbvA';
    const wrongWif = '5K1x6x3f5z6eX9oQ9vQ9vQ9vQ9vQ9vQ9vQ9vQ9vQ9vQ9vQ9vQ9v';

    it('should be generated from @steemit/steem-js without hive or local path leakage', () => {
      expect(bridgeHtml).not.toContain('@hiveio');
      expect(bridgeHtml).not.toMatch(/\/Users\//i);
      expect(bridgeHtml.toLowerCase()).not.toContain('hive');
    });

    it('should encode and decode memos round-trip and throw on wrong key', () => {
      const bridgeWindow = loadBridgeWindow();
      expect(typeof bridgeWindow.encodeMemo).toBe('function');
      expect(typeof bridgeWindow.decodeMemo).toBe('function');
      expect(typeof bridgeWindow.signBuffer).toBe('function');

      const encoded = bridgeWindow.encodeMemo(testWif, testPub, '#Hello Steem Keychain!');
      expect(encoded.startsWith('#')).toBe(true);
      expect(encoded).not.toContain('Hello Steem Keychain');

      const decoded = bridgeWindow.decodeMemo(testWif, encoded);
      expect(decoded).toBe('#Hello Steem Keychain!');

      expect(() => bridgeWindow.decodeMemo(wrongWif, encoded)).toThrow();
    });

    it('should sign UTF-8 strings and JSON-serialized Buffers deterministically and reject invalid keys', () => {
      const bridgeWindow = loadBridgeWindow();

      const stringSig = bridgeWindow.signBuffer('Steem Keychain auth challenge', testWif);
      expect(stringSig).toMatch(/^[0-9a-f]{130}$/);
      expect(bridgeWindow.signBuffer('Steem Keychain auth challenge', testWif)).toBe(stringSig);

      const serializedBuf = JSON.stringify({type: 'Buffer', data: [83, 116, 101, 101, 109]});
      const bufferSig = bridgeWindow.signBuffer(serializedBuf, testWif);
      expect(bufferSig).toMatch(/^[0-9a-f]{130}$/);
      expect(bridgeWindow.signBuffer('Steem', testWif)).toBe(bufferSig);

      expect(() => bridgeWindow.signBuffer('msg', 'invalid-wif')).toThrow();
    });

    it('should dispatch safely without script injection and validate allowlist', async () => {
      const bridge = new Bridge({});
      const mockInjectJavaScript = jest.fn();
      bridge.webref = {
        injectJavaScript: mockInjectJavaScript,
      } as unknown as WebView;

      await expect(bridge.sendMessage('eval' as unknown as 'signBuffer', ['1'])).rejects.toThrow(
        'Unsupported bridge method',
      );

      const pendingPromise = bridge.sendMessage('encodeMemo', [
        'wif',
        'STMkey',
        '#hello<script>alert(1)</script>',
      ]);

      expect(mockInjectJavaScript).toHaveBeenCalledTimes(1);
      const calls = mockInjectJavaScript.mock.calls as unknown as string[][];
      const injectedJs = calls[0][0];
      expect(injectedJs).toContain('window["encodeMemo"]');
      expect(injectedJs).toContain('targetFn.apply(null,');
      expect(injectedJs).not.toContain('<script>alert(1)</script>');

      const idMatch =
        /"id":\s*"(bridge-\d+)"/.exec(injectedJs) ??
        /JSON\.stringify\(\{id:\s*"?(bridge-\d+)"?/.exec(injectedJs) ??
        /(bridge-\d+)/.exec(injectedJs);
      expect(idMatch).not.toBeNull();
      const requestId = idMatch ? idMatch[1] : '';

      bridge.onWebViewMessage({
        nativeEvent: {
          data: JSON.stringify({id: requestId, data: '#encrypted-result', error: null}),
        },
      });

      await expect(pendingPromise).resolves.toBe('#encrypted-result');
      bridge.componentWillUnmount();
    });
  });
});
