# Steem Keychain Mobile - Deep Link Integration Guide

## Overview

This guide explains how to integrate **deep links** into your dApp to support users who access your application from an **external browser** (Safari, Chrome, Firefox) rather than the Steem Keychain in-app browser.

---

## When Do You Need Deep Links?

| User Access Method          | API Available           | Deep Links Needed?     |
| --------------------------- | ----------------------- | ---------------------- |
| **Keychain In-App Browser** | `window.steem_keychain` | No - use extension API |
| **Desktop with Extension**  | `window.steem_keychain` | No - use extension API |
| **Mobile Safari/Chrome**    | None                    | **Yes**                |
| **External Mobile App**     | None                    | **Yes**                |

### Decision Flow

```
User visits your dApp
       │
       ▼
┌─────────────────────────┐
│ window.steem_keychain?  │
└───────────┬─────────────┘
            │
     ┌──────┴──────┐
     │             │
    Yes           No
     │             │
     ▼             ▼
┌─────────┐  ┌──────────────┐
│ Use API │  │ Is Mobile?   │
│ as-is   │  └──────┬───────┘
└─────────┘         │
              ┌─────┴─────┐
              │           │
             Yes         No
              │           │
              ▼           ▼
        ┌──────────┐  ┌────────────────┐
        │ Use Deep │  │ Show Extension │
        │ Links    │  │ Install Prompt │
        └──────────┘  └────────────────┘
```

---

## URL Schemes

Steem Keychain Mobile supports these URL schemes:

| Scheme                       | Description                    | Platform      |
| ---------------------------- | ------------------------------ | ------------- |
| `steem://`                   | Standard Steem protocol        | iOS & Android |
| `steem-keychain://`          | App-specific commands          | iOS & Android |
| `https://steem-keychain.com` | Universal links (iOS fallback) | iOS           |

---

## Deep Link Format

```
steem://<operation>?<parameters>&callback=<encoded_return_url>
```

### Important Rules

1. **URL encode all values** - Use `encodeURIComponent()`
2. **Include callback URL** - So users return to your app after signing
3. **Amounts need 3 decimals** - `1.000` not `1`

---

## Supported Operations

### 1. Transfer

Send STEEM or SBD to another account.

```
steem://transfer?to=<recipient>&amount=<value>&currency=<STEEM|SBD>&memo=<message>&callback=<url>
```

**Parameters:**

| Parameter  | Required | Description                                       |
| ---------- | -------- | ------------------------------------------------- |
| `to`       | Yes      | Recipient username                                |
| `amount`   | Yes      | Amount with 3 decimals (e.g., `1.000`)            |
| `currency` | No       | `STEEM` (default) or `SBD`                        |
| `from`     | No       | Sender username (if omitted, uses active account) |
| `memo`     | No       | Transfer memo                                     |
| `callback` | Yes      | URL to return to after signing                    |

**Example:**

```javascript
const deepLink = `steem://transfer?to=steem&amount=1.000&currency=STEEM&memo=Hello%20World&callback=${encodeURIComponent(window.location.href)}`;
window.location.href = deepLink;
```

---

### 2. Vote

Upvote or downvote a post.

```
steem://vote?author=<author>&permlink=<permlink>&weight=<-10000_to_10000>&callback=<url>
```

**Parameters:**

| Parameter  | Required | Description                                                |
| ---------- | -------- | ---------------------------------------------------------- |
| `author`   | Yes      | Post author                                                |
| `permlink` | Yes      | Post permlink                                              |
| `weight`   | No       | Vote weight: 10000 = 100%, -10000 = -100% (default: 10000) |
| `voter`    | No       | Voter username (if omitted, uses active account)           |
| `callback` | Yes      | URL to return to after signing                             |

**Example:**

```javascript
const deepLink = `steem://vote?author=steemitblog&permlink=steem-update&weight=10000&callback=${encodeURIComponent(window.location.href)}`;
window.location.href = deepLink;
```

---

### 3. Custom JSON

Broadcast custom JSON operations (for games, social apps, etc.)

```
steem://custom_json?id=<app_id>&json=<encoded_json>&keyType=<Posting|Active>&callback=<url>
```

**Parameters:**

| Parameter    | Required | Description                                |
| ------------ | -------- | ------------------------------------------ |
| `id`         | Yes      | Custom JSON ID (your app identifier)       |
| `json`       | Yes      | JSON payload (URL encoded)                 |
| `keyType`    | No       | `Posting` (default) or `Active`            |
| `username`   | No       | Username (if omitted, uses active account) |
| `displayMsg` | No       | Message to show user during confirmation   |
| `callback`   | Yes      | URL to return to after signing             |

**Example:**

```javascript
const gameData = {
  app: 'mygame/1.0',
  action: 'submit_score',
  score: 1500,
};

const deepLink = `steem://custom_json?id=mygame&json=${encodeURIComponent(JSON.stringify(gameData))}&keyType=Posting&displayMsg=${encodeURIComponent('Submit game score')}&callback=${encodeURIComponent(window.location.href)}`;
window.location.href = deepLink;
```

---

### 4. Delegation

Delegate Steem Power to another account.

```
steem://delegate?to=<delegatee>&amount=<value>&unit=<SP|VESTS>&callback=<url>
```

**Parameters:**

| Parameter  | Required | Description                                          |
| ---------- | -------- | ---------------------------------------------------- |
| `to`       | Yes      | Delegatee username                                   |
| `amount`   | Yes      | Amount to delegate                                   |
| `unit`     | No       | `SP` (default) or `VESTS`                            |
| `from`     | No       | Delegator username (if omitted, uses active account) |
| `callback` | Yes      | URL to return to after signing                       |

**Example:**

```javascript
const deepLink = `steem://delegate?to=steemit&amount=100.000&unit=SP&callback=${encodeURIComponent(window.location.href)}`;
window.location.href = deepLink;
```

---

### 5. Sign Buffer (Login/Authentication)

Sign a message for authentication.

```
steem://signBuffer?username=<optional_user>&message=<message>&keyType=<Posting|Active|Memo>&callback=<url>
```

**Parameters:**

| Parameter  | Required | Description                                |
| ---------- | -------- | ------------------------------------------ |
| `message`  | Yes      | Message to sign                            |
| `keyType`  | No       | `Posting` (default), `Active`, or `Memo`   |
| `username` | No       | Username (if omitted, uses active account) |
| `callback` | Yes      | URL to return to after signing             |

**Example:**

```javascript
const loginMessage = `Login to ${window.location.hostname}: ${Date.now()}`;
const deepLink = `steem://signBuffer?message=${encodeURIComponent(loginMessage)}&keyType=Posting&callback=${encodeURIComponent(window.location.href)}`;
window.location.href = deepLink;
```

---

### 6. Post/Comment

Create a post or reply to an existing post.

```
steem://post?username=<author>&parent_username=<parent_author>&parent_perm=<parent_permlink>&permlink=<permlink>&body=<content>&callback=<url>
```

**Parameters:**

| Parameter         | Required | Description                                                |
| ----------------- | -------- | ---------------------------------------------------------- |
| `username`        | Yes      | Author username                                            |
| `parent_username` | Yes      | Parent author (empty for root posts, author for comments)  |
| `parent_perm`     | Yes      | Parent permlink (category for root, permlink for comments) |
| `permlink`        | Yes      | Your post/comment permlink                                 |
| `body`            | Yes      | Post/comment content                                       |
| `title`           | No       | Post title (for root posts)                                |
| `json_metadata`   | No       | JSON metadata (URL encoded)                                |
| `callback`        | Yes      | URL to return to after posting                             |

**Example (Comment):**

```javascript
const deepLink = `steem://post?username=myuser&parent_username=steemitblog&parent_perm=welcome&permlink=re-welcome-${Date.now()}&body=${encodeURIComponent('Great post!')}&callback=${encodeURIComponent(window.location.href)}`;
window.location.href = deepLink;
```

---

## Complete Implementation

Here's a complete utility class for handling both extension and deep link:

```javascript
class SteemKeychainIntegration {
  /**
   * Detect the current environment
   */
  static detectEnvironment() {
    const userAgent = navigator.userAgent.toLowerCase();
    const isMobile = /mobile|android|iphone|ipad/.test(userAgent);
    const hasExtension = typeof window !== 'undefined' && !!window.steem_keychain;

    return {
      isMobile,
      hasExtension,
      method: hasExtension ? 'extension' : isMobile ? 'deeplink' : 'none',
    };
  }

  /**
   * Get callback URL for deep links
   */
  static getCallbackUrl() {
    return encodeURIComponent(window.location.href);
  }

  /**
   * Request a transfer
   */
  static async transfer({from, to, amount, currency = 'STEEM', memo = ''}) {
    const env = this.detectEnvironment();

    // Use extension API
    if (env.hasExtension) {
      return new Promise(resolve => {
        window.steem_keychain.requestTransfer(from || '', to, amount, memo, currency, response =>
          resolve(response),
        );
      });
    }

    // Use deep link
    if (env.method === 'deeplink') {
      const params = new URLSearchParams({
        to,
        amount,
        currency,
        ...(from && {from}),
        ...(memo && {memo}),
        callback: window.location.href,
      });
      window.location.href = `steem://transfer?${params}`;
      return {success: true, method: 'deeplink'};
    }

    throw new Error(
      'Steem Keychain not available. Please install the extension or use a mobile device.',
    );
  }

  /**
   * Request a vote
   */
  static async vote({voter, author, permlink, weight = 10000}) {
    const env = this.detectEnvironment();

    if (env.hasExtension) {
      return new Promise(resolve => {
        window.steem_keychain.requestVote(voter || '', permlink, author, weight, response =>
          resolve(response),
        );
      });
    }

    if (env.method === 'deeplink') {
      const params = new URLSearchParams({
        author,
        permlink,
        weight: weight.toString(),
        ...(voter && {voter}),
        callback: window.location.href,
      });
      window.location.href = `steem://vote?${params}`;
      return {success: true, method: 'deeplink'};
    }

    throw new Error('Steem Keychain not available');
  }

  /**
   * Request custom JSON broadcast
   */
  static async customJson({username, id, json, keyType = 'Posting', displayMsg}) {
    const env = this.detectEnvironment();
    const jsonStr = typeof json === 'object' ? JSON.stringify(json) : json;

    if (env.hasExtension) {
      return new Promise(resolve => {
        window.steem_keychain.requestCustomJson(
          username || '',
          id,
          keyType,
          jsonStr,
          displayMsg || '',
          response => resolve(response),
        );
      });
    }

    if (env.method === 'deeplink') {
      const params = new URLSearchParams({
        id,
        json: jsonStr,
        keyType,
        ...(username && {username}),
        ...(displayMsg && {displayMsg}),
        callback: window.location.href,
      });
      window.location.href = `steem://custom_json?${params}`;
      return {success: true, method: 'deeplink'};
    }

    throw new Error('Steem Keychain not available');
  }

  /**
   * Request login (sign buffer)
   */
  static async login(username) {
    const env = this.detectEnvironment();
    const message = `Login to ${window.location.hostname}: ${Date.now()}`;

    if (env.hasExtension) {
      return new Promise(resolve => {
        window.steem_keychain.requestSignBuffer(username || '', message, 'Posting', response =>
          resolve(response),
        );
      });
    }

    if (env.method === 'deeplink') {
      const params = new URLSearchParams({
        message,
        keyType: 'Posting',
        ...(username && {username}),
        callback: window.location.href,
      });
      window.location.href = `steem://signBuffer?${params}`;
      return {success: true, method: 'deeplink'};
    }

    throw new Error('Steem Keychain not available');
  }

  /**
   * Parse callback result when returning from Steem Keychain Mobile
   */
  static parseCallbackResult() {
    const params = new URLSearchParams(window.location.search);

    if (!params.has('success')) {
      return null;
    }

    return {
      success: params.get('success') === 'true',
      type: params.get('type'),
      txId: params.get('txId'),
      error: params.get('error'),
    };
  }

  /**
   * Clear callback parameters from URL
   */
  static clearCallbackParams() {
    const url = new URL(window.location.href);
    ['success', 'type', 'txId', 'error', 'signature', 'publicKey'].forEach(param =>
      url.searchParams.delete(param),
    );
    window.history.replaceState({}, '', url.pathname + url.search);
  }
}

export default SteemKeychainIntegration;
```

---

## Handling Callback Results

When the user returns from Steem Keychain Mobile, your callback URL receives parameters:

### Success Response

```
https://your-app.com/game?success=true&type=transfer&txId=abc123def456
```

### Error Response

```
https://your-app.com/game?success=false&type=transfer&error=user_cancelled
```

### Parsing the Result

```javascript
// On page load, check for callback results
function handleKeychainCallback() {
  const result = SteemKeychainIntegration.parseCallbackResult();

  if (result) {
    if (result.success) {
      console.log(`${result.type} successful! TX: ${result.txId}`);
      showSuccess(`Transaction confirmed: ${result.txId}`);
    } else {
      console.error(`${result.type} failed: ${result.error}`);
      showError(result.error);
    }

    // Clean up URL
    SteemKeychainIntegration.clearCallbackParams();
  }
}

// Call on app initialization
handleKeychainCallback();
```

---

## Best Practices

### 1. Always Check Environment First

```javascript
const env = SteemKeychainIntegration.detectEnvironment();

if (env.method === 'none') {
  // Show install extension prompt on desktop
  // or show "open in Steem Keychain" button on mobile
}
```

### 2. Provide Fallback for Desktop Without Extension

```javascript
if (env.method === 'none' && !env.isMobile) {
  showModal({
    title: 'Steem Keychain Required',
    message: 'Please install Steem Keychain browser extension',
    actions: [
      {
        label: 'Install for Chrome',
        url: 'https://chrome.google.com/webstore/detail/steem-keychain/...',
      },
      {
        label: 'Install for Firefox',
        url: 'https://addons.mozilla.org/firefox/addon/steem-keychain/',
      },
    ],
  });
}
```

### 3. Provide Mobile App Links

```javascript
if (env.isMobile && !env.hasExtension) {
  // User is on mobile browser without Keychain
  showModal({
    title: 'Open in Steem Keychain',
    message: 'For the best experience, use Steem Keychain Mobile',
    actions: [
      {
        label: 'Open App Store',
        url: 'https://apps.apple.com/app/steem-keychain/id...',
      },
      {
        label: 'Open Play Store',
        url: 'https://play.google.com/store/apps/details?id=tech.steemhub.keychain',
      },
    ],
  });
}
```

### 4. Handle Deep Link Timeout

The app might not be installed. Handle this gracefully:

```javascript
function openDeepLinkWithFallback(deepLinkUrl) {
  // Set timeout for app store redirect
  const timeout = setTimeout(() => {
    // App wasn't opened, redirect to app store
    const isIOS = /iphone|ipad|ipod/.test(navigator.userAgent.toLowerCase());
    if (isIOS) {
      window.location.href = 'https://apps.apple.com/app/steem-keychain/id...';
    } else {
      window.location.href = 'https://play.google.com/store/apps/details?id=tech.steemhub.keychain';
    }
  }, 2500);

  // Try opening the app
  window.location.href = deepLinkUrl;

  // If page becomes hidden, app was opened
  document.addEventListener('visibilitychange', function handler() {
    if (document.hidden) {
      clearTimeout(timeout);
      document.removeEventListener('visibilitychange', handler);
    }
  });
}
```

---

## Summary

| Integration Method | When to Use                              | User Experience           |
| ------------------ | ---------------------------------------- | ------------------------- |
| **Extension API**  | Desktop browsers with Keychain extension | Best - native popup       |
| **In-App Browser** | Users open dApp from Keychain Mobile     | Best - native modal       |
| **Deep Links**     | Mobile Safari/Chrome without app         | Good - opens Keychain app |

### Quick Reference

```
steem://transfer?to=...&amount=...&currency=...&memo=...&callback=...
steem://vote?author=...&permlink=...&weight=...&callback=...
steem://custom_json?id=...&json=...&keyType=...&callback=...
steem://delegate?to=...&amount=...&unit=...&callback=...
steem://signBuffer?message=...&keyType=...&callback=...
steem://post?username=...&parent_username=...&parent_perm=...&permlink=...&body=...&callback=...
```

---

## Need Help?

- GitHub: [Steem Keychain Mobile](https://github.com/Omar-ABDELKEFI/steem-keychain-mobile)
- Documentation: [DAPP_INTEGRATION.md](./DAPP_INTEGRATION.md)
- Example Implementation: [Memory Game Steem](https://github.com/Omar-ABDELKEFI/frontend-memoy-game-steem)
