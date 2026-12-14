# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] — 2026-09-27 — Enterprise Audit & Production Release

### Security & Hardening (7-Batch Zero-Trust Audit)

- **Batch 1 (Crypto & Key Storage)**:
  - Cryptographic key input sanitization and trimming.
  - Safe V2 UTF-8 parsing in `decryptString` preventing malformed payload crashes.
  - Defense against in-place mutation in `encryptJson`.
  - False-negative biometric presence fix in `hasSecureStoreValue`.
  - String coercion for public keys in `getPubkeyWeight`.
- **Batch 2 (Blockchain Protocol & RPC)**:
  - Authority verification before signing transactions.
  - RPC node failover and retry backoff resilience.
  - Safe error parsing for dSteem RPC exceptions.
- **Batch 3 (WebView & DApp Bridge)**:
  - Nonce security with TTL and size limits in `SteemKeychainBridge`.
  - Fixed syntax error in injected JavaScript bridge template.
  - Universal domain support blocking unsafe non-web protocols (`javascript:`, `file:`).
  - Pre-flight validation for transfer, signBuffer, and signTx operations.
- **Batch 4 (State Machine & Navigation)**:
  - Active account verification before rendering `MainDrawer` to prevent ghost account crashes.
  - Proper dispatch of `clearActiveAccount` when deleting last account.
  - Deep link query parameter parsing fixes preventing truncation.
  - Strict Zod deep link schemas for all operations.
- **Batch 5 (Wallet Operations & Financial Safety)**:
  - NaN and infinite value guards across all balance and percentage displays.
  - Safe VESTS and SP parsing handling both number and string types from SDS.
  - Timestamp parsing guards preventing `Invalid Date` and duplicate 'Z' suffixes.
  - Regex detection and warnings for unencrypted private keys (WIF) in transfer memos.
- **Batch 6 (Governance & Background Services)**:
  - Fixed critical escaped template literal bug in `useSavings.ts` that corrupted broadcast amounts.
  - Steem account format regex validation (`/^[a-z][a-z0-9\-.]{2,15}$/`) in proxy setting.
  - Witness vote formatting NaN guards and safe protocol URL validation.
  - Safe date and budget division in proposals screen.
  - Graceful HTTP error handling in `PushNotificationService` and `PriceService`.
- **Batch 7 (Shared UI Components, Scanner & Accessibility)**:
  - Universal QR code scanner with safe JSON parsing and unmount timer cleanup.
  - Default props and custom onBack support in `Header`.
  - High-contrast text and fallback configuration in `Toast`.
  - Safe variant defaults in `ConfirmDialog` preventing undefined config crashes.
  - Default sizing, username sanitization, and error reset in `Avatar`.
  - Eliminated `NaN` in `KeyboardAwareScreen` calculations and added top inset to `OfflineBanner`.

---

## [0.10.0] — Phase 10 — 2026-07

### Added

- Terms of Service and Privacy Policy screens
- Browser account selection logic improvements
- Feature flags system for progressive rollout

---

## [0.9.0] — Phase 9 — 2026-06

### Added

- Full implementation of advanced Keychain request types (R35-R38)
- Steem Keychain Tester integration in the Explore tab
- Complete purge of unsupported `sendToken` / Steem Engine layer-2 operations
- All-operations bridge support: 22 request types fully validated and routed

---

## [0.8.0] — Phase 8 — 2026-05

### Added

- Deep link support: `steem://` and `steem-keychain://` protocol handlers
- Deep link security: `zod` schema validation against injection attacks and XSS
- QR code scanner integration for account names and transfer URIs

---

## [0.7.0] — Phase 7 — 2026-04

### Added

- In-app dApp browser with full WebView Keychain bridge protocol
- Bridge request validation for all 22 operation types
- Screenshot protection on sensitive screens (key management, auth)
- SSL pinning and certificate validation for RPC connections

---

## [0.6.0] — Phase 6 — 2026-03

### Added

- Governance screens: Proposals (SPS/DAO), Witness Voting, Proxy
- Power Down with configurable withdrawal routes
- Account History with filterable transaction types
- Savings deposit / withdrawal flows

---

## [0.5.0] — Phase 5 — 2026-02

### Added

- Notification system: push notifications via Firebase Cloud Messaging
- Notification preferences screen
- SDS (Steem Data Service) API integration for account history and unread count
- RPC node failover with configurable node list

---

## [0.4.0] — Phase 4 — 2026-01

### Added

- Safe area layout fixes across all screens
- Delegation management screen with current delegations list
- Token transfer with optional memo encryption using recipient's public memo key

---

## [0.3.0] — Phase 3 — 2025-12

### Added

- STEEM Power delegation flow
- Account history screen
- Keyboard-aware layout improvements
- Performance: FlatList optimizations for transaction lists

---

## [0.2.0] — Phase 2 — 2025-11

### Added

- STEEM → SP Power Up flow
- Power Down (withdraw vesting) with week-based schedule selection
- Wallet balance display with live price data (STEEM, SBD, SP in USD)

---

## [0.1.0] — Phase 1 — 2025-10

### Added

- Multi-account wallet management with AES-256 encrypted key storage using expo-secure-store
- Master key / PIN unlock system with PBKDF2 key derivation
- Support for Posting, Active, Owner, and Memo keys
- STEEM and SBD transfer with recipient validation against the blockchain
- Account management screen (add, remove, switch)
- Biometric unlock support (FaceID / Fingerprint)
- Auto-lock on app background
