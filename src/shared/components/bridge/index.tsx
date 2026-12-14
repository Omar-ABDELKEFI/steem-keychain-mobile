/**
 * Steem Keychain Mobile - Cryptographic Isolation Bridge
 *
 * Implements an off-main-thread isolated WebView runner executing browser crypto primitives
 * (such as secp256k1 memo encryption/decryption and arbitrary buffer signatures) within a strictly bounded sandbox.
 * Enforces structured postMessage protocol boundaries, message sanitization, and request timeouts.
 */

import React, {Component} from 'react';
import {StyleSheet, View} from 'react-native';
import {WebView} from 'react-native-webview';
import html from './html';
import {Logger} from '@/services/logging';

type BridgeMethod = 'decodeMemo' | 'encodeMemo' | 'signBuffer';

const ALLOWED_BRIDGE_METHODS: ReadonlySet<BridgeMethod> = new Set<BridgeMethod>([
  'decodeMemo',
  'encodeMemo',
  'signBuffer',
]);

class Bridge extends Component<Record<string, never>, Record<string, never>> {
  static instance: Bridge | null = null;
  pendingMethods: Record<
    string,
    {resolve: (value: string) => void; reject: (reason?: Error) => void}
  > = {};
  pendingTimeouts: Record<string, ReturnType<typeof setTimeout>> = {};
  private requestSeq = 0;
  private isLoaded = false;
  private hasRenderedWebView = false;
  private pendingInjections: string[] = [];
  webref: WebView | null = null;

  constructor(props: Record<string, never>) {
    super(props);
    Bridge.instance = this;
  }

  componentWillUnmount() {
    // Clear all pending timeouts
    Object.values(this.pendingTimeouts).forEach(clearTimeout);
    // Reject all pending promises
    Object.values(this.pendingMethods).forEach(p => {
      p.reject(new Error('Bridge unmounted'));
    });
    this.pendingMethods = {};
    this.pendingTimeouts = {};
    this.pendingInjections = [];
    this.isLoaded = false;
    if (Bridge.instance === this) {
      Bridge.instance = null;
    }
  }

  /**
   * Dispatches an allowlisted method invocation across the WebView postMessage boundary
   * using JSON-encoded arguments to avoid string-interpolation injection risks.
   *
   * @param methodName - Allowlisted function name exposed by the bridge HTML runner
   * @param params - Parameter list passed to the bridge method
   * @returns Promise resolving to the bridge execution output
   */
  sendMessage(methodName: BridgeMethod, params: unknown[]): Promise<string> {
    if (!ALLOWED_BRIDGE_METHODS.has(methodName)) {
      return Promise.reject(new Error(`Unsupported bridge method: ${methodName}`));
    }

    const id = `bridge-${String(++this.requestSeq)}`;
    const serializedArgs = JSON.stringify(params)
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
    const serializedMethod = JSON.stringify(methodName);
    const serializedId = JSON.stringify(id);

    const js = `
      try {
        var targetFn = window[${serializedMethod}];
        if (typeof targetFn !== 'function') {
          throw new Error('Bridge function not loaded: ' + ${serializedMethod});
        }
        var returnValue = targetFn.apply(null, ${serializedArgs});
        window.ReactNativeWebView.postMessage(JSON.stringify({id: ${serializedId}, data: returnValue, error: null}));
      } catch(e) {
        window.ReactNativeWebView.postMessage(JSON.stringify({id: ${serializedId}, data: null, error: (e && e.message) ? e.message : String(e)}));
      }
      true;
    `;

    return this.injectAndSend(js, id);
  }

  /**
   * Evaluates a payload in the sandbox environment, tracking promise callbacks and enforcing an operation timeout.
   *
   * @param js - Serialized JavaScript code string to evaluate
   * @param id - Unique request tracking ID
   * @returns Promise resolving to the bridge execution output
   */
  private injectAndSend(js: string, id: string): Promise<string> {
    if (!this.webref) {
      return Promise.reject(new Error('Bridge WebView not ready'));
    }

    if (!this.hasRenderedWebView || this.isLoaded) {
      this.webref.injectJavaScript(js);
    } else {
      this.pendingInjections.push(js);
    }

    return new Promise((resolve, reject) => {
      Reflect.set(this.pendingMethods, id, {resolve, reject});

      // Timeout after 10 seconds
      Reflect.set(
        this.pendingTimeouts,
        id,
        setTimeout(() => {
          Reflect.deleteProperty(this.pendingTimeouts, id);
          if (Reflect.get(this.pendingMethods, id)) {
            Reflect.deleteProperty(this.pendingMethods, id);
            reject(new Error('Bridge operation timed out'));
          }
        }, 10000),
      );
    });
  }

  /**
   * Inbound postMessage event listener receiving serialized evaluation responses from the WebView runner.
   * Correlates the message payload ID with pending method promises and manages timeout lifecycle.
   *
   * @param event - Native message event containing serialized JSON data string
   */
  onWebViewMessage = (event: {nativeEvent: {data: string}}) => {
    let msgData: {id: string; data: string; error: string | null};
    try {
      msgData = JSON.parse(event.nativeEvent.data) as {
        id: string;
        data: string;
        error: string | null;
      };
    } catch (err) {
      Logger.warn('[Bridge] Failed to parse message', {error: String(err)});
      return;
    }

    const pending = this.pendingMethods[msgData.id];
    if (pending) {
      // Clear the timeout for this request
      if (this.pendingTimeouts[msgData.id]) {
        clearTimeout(this.pendingTimeouts[msgData.id]);
        Reflect.deleteProperty(this.pendingTimeouts, msgData.id);
      }
      if (msgData.error) {
        pending.reject(new Error(msgData.error));
      } else {
        pending.resolve(msgData.data);
      }
      Reflect.deleteProperty(this.pendingMethods, msgData.id);
    }
  };

  onWebViewLoadEnd = () => {
    this.isLoaded = true;
    if (this.webref && this.pendingInjections.length > 0) {
      const queued = [...this.pendingInjections];
      this.pendingInjections = [];
      queued.forEach(script => {
        this.webref?.injectJavaScript(script);
      });
    }
  };

  render() {
    this.hasRenderedWebView = true;
    return (
      <View style={styles.container}>
        <WebView
          source={{html}}
          ref={r => {
            this.webref = r;
          }}
          onLoadEnd={this.onWebViewLoadEnd}
          onMessage={this.onWebViewMessage}
          javaScriptEnabled={true}
          originWhitelist={['*']}
        />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    height: 0,
    width: 0,
    position: 'absolute',
    opacity: 0,
  },
});

/**
 * Decode an encrypted memo
 */
export const decodeMemo = async (privateKey: string, memo: string): Promise<string> => {
  if (!Bridge.instance) {
    throw new Error('Bridge not initialized');
  }
  return Bridge.instance.sendMessage('decodeMemo', [privateKey, memo]);
};

/**
 * Encode a memo for a recipient
 */
export const encodeMemo = async (
  privateKey: string,
  publicKey: string,
  memo: string,
): Promise<string> => {
  if (!Bridge.instance) {
    throw new Error('Bridge not initialized');
  }
  return Bridge.instance.sendMessage('encodeMemo', [privateKey, publicKey, memo]);
};

/**
 * Sign a message buffer
 */
export const signBuffer = async (message: string, privateKey: string): Promise<string> => {
  if (!Bridge.instance) {
    throw new Error('Bridge not initialized');
  }
  return Bridge.instance.sendMessage('signBuffer', [message, privateKey]);
};

/**
 * Check if bridge is ready
 */
export const isBridgeReady = (): boolean => {
  return Bridge.instance !== null && Bridge.instance.webref !== null;
};

export default Bridge;
