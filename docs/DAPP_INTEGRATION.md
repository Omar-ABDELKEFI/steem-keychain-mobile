# Steem Keychain Mobile - dApp Integration Guide

## Introduction

This guide is for **dApp developers** who want their applications to work with both the **Steem Keychain Browser Extension** and **Steem Keychain Mobile**.

**Good news: If your dApp already works with the browser extension, it will work with the mobile app with ZERO code changes!**

---

## Extension vs Mobile: What's the Same?

| Feature           | Browser Extension                    | Mobile App                           |
| ----------------- | ------------------------------------ | ------------------------------------ |
| API Object        | `window.steem_keychain`              | `window.steem_keychain`              |
| All Methods       | ✅ Supported                         | ✅ Supported                         |
| Method Signatures | Same                                 | Same                                 |
| Response Format   | Same                                 | Same                                 |
| Handshake Event   | `steem_keychain_extension_handshake` | `steem_keychain_extension_handshake` |

### Identical API

Both platforms inject the **exact same** `window.steem_keychain` object with identical methods:

```javascript
// This code works on BOTH extension AND mobile
if (window.steem_keychain) {
  window.steem_keychain.requestSignBuffer(username, message, 'Posting', response => {
    if (response.success) {
      console.log('Signed!', response.result);
    }
  });
}
```

---

## Extension vs Mobile: What's Different?

| Feature              | Browser Extension         | Mobile App                                            |
| -------------------- | ------------------------- | ----------------------------------------------------- |
| **Platform**         | Chrome/Firefox/Brave      | iOS/Android App                                       |
| **Browser**          | User's browser            | Built-in WebView                                      |
| **UI Confirmation**  | Browser popup window      | Native modal overlay                                  |
| **Key Storage**      | Browser encrypted storage | Device secure storage + biometrics                    |
| **Detection**        | `window.steem_keychain`   | `window.steem_keychain` + `window.ReactNativeWebView` |
| **Handshake Events** | `swHandshake`             | `swHandshake_steem`                                   |
| **Request Events**   | `swRequest`               | `swRequest_steem`                                     |
| **Active Account**   | N/A                       | `getActiveAccount()` method                           |
| **Account Change**   | N/A                       | `steem_keychain_active_account` event                 |

### Key Differences Explained

#### 1. Event Names (Internal Only)

The mobile app uses slightly different internal event names, but **this doesn't affect your code** because the `window.steem_keychain` object handles it automatically.

```javascript
// Extension internal events
document.addEventListener('swHandshake', ...);
document.addEventListener('swRequest', ...);

// Mobile internal events
document.addEventListener('swHandshake_steem', ...);
document.addEventListener('swRequest_steem', ...);

// YOU DON'T NEED TO KNOW THIS!
// Just use window.steem_keychain methods - they work on both!
```

#### 2. Mobile-Only Features

The mobile app provides extra features that don't exist in the extension:

```javascript
// Get active account (mobile only)
if (window.steem_keychain.getActiveAccount) {
  const account = window.steem_keychain.getActiveAccount();
  console.log('Active account:', account?.name);
}

// Listen for account changes (mobile only)
document.addEventListener('steem_keychain_active_account', event => {
  console.log('User switched to:', event.detail.name);
});
```

#### 3. Platform Detection

```javascript
// Detect browser extension
const hasExtension = !!window.steem_keychain && !window.ReactNativeWebView;

// Detect mobile app
const hasMobile = !!window.steem_keychain && !!window.ReactNativeWebView;

// Detect any keychain
const hasKeychain = !!window.steem_keychain;
```

---

## Migration Guide: Extension → Mobile Compatibility

### Step 1: Check Your Current Code

If you're using any of these methods, **NO CHANGES NEEDED**:

| Method                            | Works on Mobile? |
| --------------------------------- | ---------------- |
| `requestHandshake()`              | ✅ Yes           |
| `requestSignBuffer()`             | ✅ Yes           |
| `requestBroadcast()`              | ✅ Yes           |
| `requestCustomJson()`             | ✅ Yes           |
| `requestTransfer()`               | ✅ Yes           |
| `requestPost()`                   | ✅ Yes           |
| `requestVote()`                   | ✅ Yes           |
| `requestDelegation()`             | ✅ Yes           |
| `requestWitnessVote()`            | ✅ Yes           |
| `requestProxy()`                  | ✅ Yes           |
| `requestPowerUp()`                | ✅ Yes           |
| `requestPowerDown()`              | ✅ Yes           |
| `requestVerifyKey()`              | ✅ Yes           |
| `requestEncodeMessage()`          | ✅ Yes           |
| `requestEncodeWithKeys()`         | ✅ Yes           |
| `requestSignTx()`                 | ✅ Yes           |
| `requestAddAccountAuthority()`    | ✅ Yes           |
| `requestRemoveAccountAuthority()` | ✅ Yes           |
| `requestAddKeyAuthority()`        | ✅ Yes           |
| `requestRemoveKeyAuthority()`     | ✅ Yes           |
| `requestCreateClaimedAccount()`   | ✅ Yes           |
| `requestConversion()`             | ✅ Yes           |
| `requestCreateProposal()`         | ✅ Yes           |
| `requestRemoveProposal()`         | ✅ Yes           |
| `requestUpdateProposalVote()`     | ✅ Yes           |
| `requestAddAccount()`             | ✅ Yes           |
| `requestSwap()`                   | ✅ Yes           |

### Step 2: Improve Keychain Detection (Optional)

Your current detection probably works, but here's a more robust version:

```javascript
// BEFORE: Simple detection
if (window.steem_keychain) {
  // Use keychain
}

// AFTER: Robust detection with wait
async function waitForKeychain(timeout = 3000) {
  return new Promise(resolve => {
    // Already available
    if (window.steem_keychain) {
      resolve(true);
      return;
    }

    // Wait for handshake event
    const handler = () => {
      cleanup();
      resolve(true);
    };

    window.addEventListener('steem_keychain_extension_handshake', handler);

    // Poll as fallback
    const interval = setInterval(() => {
      if (window.steem_keychain) {
        cleanup();
        resolve(true);
      }
    }, 100);

    // Timeout
    const timeoutId = setTimeout(() => {
      cleanup();
      resolve(!!window.steem_keychain);
    }, timeout);

    function cleanup() {
      clearInterval(interval);
      clearTimeout(timeoutId);
      window.removeEventListener('steem_keychain_extension_handshake', handler);
    }
  });
}

// Usage
await waitForKeychain();
if (window.steem_keychain) {
  // Now safe to use
}
```

### Step 3: Add Mobile-Specific Enhancements (Optional)

Take advantage of mobile-only features:

```javascript
// Utility to detect environment
const KeychainUtils = {
  isAvailable: () => !!window.steem_keychain,

  isMobile: () => !!window.ReactNativeWebView,

  isExtension: () => !!window.steem_keychain && !window.ReactNativeWebView,

  getActiveAccount: () => {
    if (window.steem_keychain?.getActiveAccount) {
      return window.steem_keychain.getActiveAccount();
    }
    return null;
  },

  onAccountChange: callback => {
    const handler = event => callback(event.detail);
    document.addEventListener('steem_keychain_active_account', handler);
    return () => document.removeEventListener('steem_keychain_active_account', handler);
  },
};

// Auto-login in mobile app
if (KeychainUtils.isMobile()) {
  const account = KeychainUtils.getActiveAccount();
  if (account) {
    // User is already logged into the mobile app
    loginUser(account.name);
  }

  // Handle account switches
  KeychainUtils.onAccountChange(newAccount => {
    switchUser(newAccount.name);
  });
}
```

### Step 4: UI Adjustments (Optional)

Consider hiding unnecessary UI elements in the mobile app:

```javascript
function renderLoginForm() {
  const isMobile = KeychainUtils.isMobile();

  return (
    <div>
      {/* Always show Keychain login option */}
      <button onClick={loginWithKeychain}>Login with Steem Keychain</button>

      {/* Hide private key option in mobile app */}
      {!isMobile && (
        <div>
          <input type="password" placeholder="Private Key" />
          <button onClick={loginWithPrivateKey}>Login with Private Key</button>
        </div>
      )}

      {/* Show mobile-specific message */}
      {isMobile && <p>Connected via Steem Keychain Mobile</p>}
    </div>
  );
}
```

---

## Complete Code Examples

### Example 1: Login with Keychain

```javascript
async function login(username) {
  // Wait for keychain
  await waitForKeychain();

  if (!window.steem_keychain) {
    throw new Error('Steem Keychain not available');
  }

  return new Promise((resolve, reject) => {
    const message = `Login to MyApp: ${Date.now()}`;

    window.steem_keychain.requestSignBuffer(username, message, 'Posting', response => {
      if (response.success) {
        resolve({
          username,
          signature: response.result,
          publicKey: response.publicKey,
        });
      } else {
        reject(new Error(response.message || 'Login failed'));
      }
    });
  });
}
```

### Example 2: Submit Game Score

```javascript
async function submitScore(username, score, gameId) {
  if (!window.steem_keychain) {
    throw new Error('Steem Keychain required');
  }

  const gameData = {
    app: 'mygame/1.0',
    action: 'submit_score',
    game_id: gameId,
    score: score,
    timestamp: new Date().toISOString(),
  };

  return new Promise((resolve, reject) => {
    window.steem_keychain.requestCustomJson(
      username,
      'mygame',
      'Posting',
      JSON.stringify(gameData),
      `Submit score: ${score} points`,
      response => {
        if (response.success) {
          resolve(response.result);
        } else {
          reject(new Error(response.message));
        }
      },
    );
  });
}
```

### Example 3: Transfer with Confirmation

```javascript
async function sendTip(from, to, amount, memo = '') {
  if (!window.steem_keychain) {
    throw new Error('Steem Keychain required');
  }

  // Format amount to 3 decimal places
  const formattedAmount = parseFloat(amount).toFixed(3);

  return new Promise((resolve, reject) => {
    window.steem_keychain.requestTransfer(
      from,
      to,
      formattedAmount,
      memo,
      'STEEM',
      response => {
        if (response.success) {
          resolve({
            txId: response.result.id,
            blockNum: response.result.block_num,
          });
        } else if (response.error === 'user_cancel') {
          reject(new Error('Transfer cancelled by user'));
        } else {
          reject(new Error(response.message));
        }
      },
      true, // enforce: don't allow account switching
    );
  });
}
```

### Example 4: Platform-Aware Component

```javascript
class SteemConnector {
  constructor() {
    this.platform = this.detectPlatform();
    this.activeAccount = null;

    // Auto-setup for mobile
    if (this.platform === 'mobile') {
      this.setupMobileListeners();
    }
  }

  detectPlatform() {
    if (!window.steem_keychain) return 'none';
    if (window.ReactNativeWebView) return 'mobile';
    return 'extension';
  }

  setupMobileListeners() {
    // Get initial account
    if (window.steem_keychain.getActiveAccount) {
      this.activeAccount = window.steem_keychain.getActiveAccount();
    }

    // Listen for changes
    document.addEventListener('steem_keychain_active_account', event => {
      this.activeAccount = event.detail;
      this.onAccountChange?.(this.activeAccount);
    });
  }

  isAvailable() {
    return !!window.steem_keychain;
  }

  isMobile() {
    return this.platform === 'mobile';
  }

  getAccount() {
    return this.activeAccount;
  }

  async signBuffer(username, message, keyType = 'Posting') {
    return new Promise((resolve, reject) => {
      window.steem_keychain.requestSignBuffer(username, message, keyType, response => {
        if (response.success) resolve(response);
        else reject(new Error(response.message));
      });
    });
  }

  async broadcast(username, operations, keyType = 'Posting') {
    return new Promise((resolve, reject) => {
      window.steem_keychain.requestBroadcast(username, operations, keyType, response => {
        if (response.success) resolve(response);
        else reject(new Error(response.message));
      });
    });
  }

  async customJson(username, id, json, displayMsg, keyType = 'Posting') {
    return new Promise((resolve, reject) => {
      window.steem_keychain.requestCustomJson(
        username,
        id,
        keyType,
        JSON.stringify(json),
        displayMsg,
        response => {
          if (response.success) resolve(response);
          else reject(new Error(response.message));
        },
      );
    });
  }

  async transfer(from, to, amount, memo, currency = 'STEEM') {
    return new Promise((resolve, reject) => {
      window.steem_keychain.requestTransfer(from, to, amount, memo, currency, response => {
        if (response.success) resolve(response);
        else reject(new Error(response.message));
      });
    });
  }
}

// Usage
const steem = new SteemConnector();

if (steem.isAvailable()) {
  console.log('Platform:', steem.isMobile() ? 'Mobile App' : 'Browser Extension');

  if (steem.isMobile()) {
    const account = steem.getAccount();
    if (account) {
      console.log('Already logged in as:', account.name);
    }
  }
}
```

---

## Testing Checklist

### Before Deployment

- [ ] Test with Steem Keychain browser extension (Chrome/Firefox)
- [ ] Test with Steem Keychain Mobile (iOS)
- [ ] Test with Steem Keychain Mobile (Android)
- [ ] Verify all keychain operations work on both platforms
- [ ] Test error handling (user cancel, missing keys, etc.)
- [ ] Test with different accounts

### Testing in Mobile App

1. Open Steem Keychain Mobile app
2. Go to **Browser** tab
3. Enter your dApp URL
4. Test all features
5. Verify confirmation modals appear correctly

---

## Common Issues & Solutions

### Issue: Keychain Not Detected in Mobile

**Cause:** Checking too early before injection

**Solution:** Use `waitForKeychain()` function

```javascript
// Wait for injection
await waitForKeychain(3000);
if (window.steem_keychain) {
  // Now it's available
}
```

### Issue: "Keychain not installed" message in Mobile App

**Cause:** Checking synchronously on page load

**Solution:** Wait for handshake event

```javascript
window.addEventListener('steem_keychain_extension_handshake', () => {
  // Keychain is definitely ready
  initializeApp();
});
```

### Issue: Different Behavior on Mobile

**Cause:** Mobile uses native modals instead of popups

**Solution:** This is expected - no fix needed. The native modals provide better UX on mobile.

---

## Deep Linking: External Browser Support

When users access your dApp from a **mobile browser** (Safari, Chrome) instead of the in-app browser, there's no extension or injected API. Use **deep links** to open Steem Keychain Mobile.

### URL Schemes

| Scheme              | Description                        |
| ------------------- | ---------------------------------- |
| `steem://`          | Standard Steem protocol operations |
| `steem-keychain://` | App-specific commands              |

### Deep Link Format

```
steem://<operation>?param1=value1&param2=value2&callback=<return_url>
```

### Supported Operations

#### Transfer

```
steem://transfer?to=receiver&amount=1.000&currency=STEEM&memo=Hello&callback=https://your-app.com
```

#### Vote

```
steem://vote?author=postauthor&permlink=post-url&weight=10000&callback=https://your-app.com
```

#### Custom JSON

```
steem://custom_json?id=my-app&json={"action":"test"}&keyType=Posting&callback=https://your-app.com
```

#### Delegation

```
steem://delegate?to=delegatee&amount=100.000&unit=SP&callback=https://your-app.com
```

#### Sign Buffer (Login)

```
steem://sign?username=user&message=Login+message&keyType=Posting&callback=https://your-app.com
```

### Implementation Example

```javascript
function detectDevice() {
  const ua = navigator.userAgent.toLowerCase();
  return {
    isMobile: /mobile|android|iphone|ipad/.test(ua),
    hasExtension: !!window.steem_keychain,
  };
}

function requestTransfer({to, amount, memo}) {
  const device = detectDevice();

  // Desktop with extension
  if (device.hasExtension) {
    window.steem_keychain.requestTransfer('', to, amount, memo, 'STEEM', response =>
      console.log(response),
    );
    return;
  }

  // Mobile - use deep link
  if (device.isMobile) {
    const callback = encodeURIComponent(window.location.href);
    const deepLink = `steem://transfer?to=${to}&amount=${amount}&currency=STEEM&memo=${encodeURIComponent(memo)}&callback=${callback}`;
    window.location.href = deepLink;
    return;
  }

  // Desktop without extension
  alert('Please install Steem Keychain extension');
}
```

### Handling Callbacks

When the user returns from Steem Keychain Mobile, your callback URL receives result parameters:

```
https://your-app.com?success=true&type=transfer&txId=abc123
```

Parse the result:

```javascript
function handleCallback() {
  const params = new URLSearchParams(window.location.search);
  const success = params.get('success') === 'true';
  const txId = params.get('txId');

  if (success) {
    console.log('Transaction successful:', txId);
    // Clean up URL
    window.history.replaceState({}, '', window.location.pathname);
  }
}

// Check on page load
handleCallback();
```

---

## Summary

| If you currently...                 | Do you need to change anything? |
| ----------------------------------- | ------------------------------- |
| Use `window.steem_keychain` methods | **NO** - works as-is            |
| Check `if (window.steem_keychain)`  | **NO** - works as-is            |
| Use standard callbacks              | **NO** - works as-is            |
| Want mobile-only features           | **OPTIONAL** - add detection    |
| Use private key fallback            | **OPTIONAL** - hide on mobile   |
| Want external browser support       | **OPTIONAL** - add deep links   |
