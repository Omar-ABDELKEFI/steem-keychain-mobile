# Steem Keychain Mobile Documentation

Welcome to the Steem Keychain Mobile documentation. This folder contains guides for developers who want to integrate their dApps with Steem Keychain.

## Documentation Index

| Document                                                           | Description                                                               |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| [DAPP_INTEGRATION.md](DAPP_INTEGRATION.md)                         | Guide for dApp developers - Extension vs Mobile differences and migration |
| [API_REFERENCE.md](API_REFERENCE.md)                               | Complete API reference with all methods and examples                      |
| [DEEP_LINK_INTEGRATION.md](DEEP_LINK_INTEGRATION.md)               | Deep link request format and mobile callback guide                        |
| [NOTIFICATION_SYSTEM.md](NOTIFICATION_SYSTEM.md)                   | Push notification architecture and polling design                         |
| [IOS_PUSH_NOTIFICATIONS_SETUP.md](IOS_PUSH_NOTIFICATIONS_SETUP.md) | iOS EAS and push notification setup guide                                 |
| [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md)                       | Pre-release, signing, and store submission checklist                      |
| [PRIVACY_POLICY.md](PRIVACY_POLICY.md)                             | Application privacy policy                                                |

---

## Quick Start for dApp Developers

### 1. Check if Keychain is Available

```javascript
if (window.steem_keychain) {
  console.log('Keychain is ready!');
}
```

### 2. Use Any Keychain Method

```javascript
// This works on BOTH browser extension AND mobile app
window.steem_keychain.requestSignBuffer('username', 'Hello World', 'Posting', response => {
  if (response.success) {
    console.log('Signed:', response.result);
  } else {
    console.error('Error:', response.message);
  }
});
```

### 3. That's It!

If your dApp works with the Steem Keychain browser extension, it **automatically works** with Steem Keychain Mobile. No code changes needed!

---

## Key Points

| Feature    | Browser Extension       | Mobile App              |
| ---------- | ----------------------- | ----------------------- |
| API        | `window.steem_keychain` | `window.steem_keychain` |
| Methods    | All supported           | All supported           |
| Signatures | Same                    | Same                    |
| Migration  | -                       | **None required**       |

---

## Support

- **GitHub Issues:** Report bugs or request features
- **Steem Discord:** Ask questions in #dev channel
