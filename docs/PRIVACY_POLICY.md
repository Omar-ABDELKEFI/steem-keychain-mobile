# Privacy Policy — Steem Keychain Mobile

**Last updated:** November 2026
**Effective date:** May 2026

## Summary

Steem Keychain Mobile does NOT collect, track, monetize, or sell any personal data. All private keys and preferences remain encrypted locally on your device.

## Data We Collect

**None.** Steem Keychain Mobile is a non-custodial wallet. We do not operate central analytics servers that track users or store private keys.

### Private Keys

- Your private keys are encrypted locally using AES-256-CBC with PBKDF2 key derivation and stored ONLY in your device's hardware-backed secure storage (Android KeyStore / iOS Keychain)
- Keys NEVER leave your device
- Keys are NEVER transmitted over the network
- Keys are NEVER accessible to the maintainers or any third party

### Account Data

- Public account information (balances, transaction history, witness lists, delegations) is queried directly from public Steem blockchain RPC nodes and SteemWorld SDS
- This blockchain state is public by protocol design and does not include your private keys or wallet password

## Analytics & Tracking

**None.** We do not use:

- Google Analytics or Firebase Analytics
- Firebase Crashlytics or remote kill-switches
- Advertising SDKs or third-party behavioral telemetry

## Network Communications & External Services

To function as a wallet and dApp browser, the app communicates directly with:

- **Steem RPC nodes** (`api.steemit.com` and configured failover/user-selected nodes) — to query blockchain state and broadcast signed transactions
- **SteemWorld SDS (`sds0.steemworld.org`, `sds.steemworld.org`)** — to retrieve account history, delegations, notifications, and exchange rates
- **Public cryptocurrency market APIs** (CoinGecko, Binance, Huobi, Upbit, ProBit, Poloniex, MEXC) — to display public STEEM/SBD market prices
- **Public Steem image proxies/CDNs** (`images.ecency.com`, `steemitimages.com`) — to display public profile avatars
- **Optional Push Notification Service** (only if push notifications are explicitly enabled and configured with `EXPO_PUBLIC_NOTIFICATION_SERVER_URL`) — sends only your Steem account name and Expo push token, never private keys
- **User-Opened dApps** — when you visit websites in the built-in browser, your device connects directly to those third-party sites

## Local Preferences & Trusted Operations

When you choose to trust specific operations for a dApp, those preferences (along with saved RPC settings and browser bookmarks/tabs) are persisted locally on your device and can be cleared at any time in Settings.

## Children's Privacy

We do not knowingly collect personal information from children under 13.

## Changes to This Policy

Any changes will be posted in the project's GitHub repository and reflected in app updates.

## Contact

For privacy or support questions:

- **Email:** omarleoni20004@gmail.com
- **Web:** https://keychain.steemhub.tech/privacy
