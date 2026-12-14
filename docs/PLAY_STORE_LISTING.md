# Google Play Store Listing — Enterprise Submission Package

## App Identity & Store Settings

- **App name (30 chars max):** `Steem Keychain`
- **Package name (`applicationId`):** `tech.steemhub.keychain`
- **Category:** `Finance`
- **Pricing:** `Free` (no ads, no in-app purchases)
- **Privacy Policy URL:** `https://keychain.steemhub.tech/privacy`
- **Website:** `https://keychain.steemhub.tech`
- **Support Email:** `omarleoni20004@gmail.com` _(or `support@steemhub.tech` once Cloudflare Email Routing is enabled)_

---

## Store Descriptions

### Short Description (80 characters max)

```text
Non-custodial Steem wallet with local AES-256 vault, dApp browser & governance.
```

### Full Description (4000 characters max — Android Policy Compliant)

```text
Steem Keychain Mobile is a non-custodial mobile wallet, transaction signer, and Web3 dApp browser engineered for the Steem blockchain.

You retain exclusive custody and control over your cryptographic keys at all times. Private keys are encrypted locally on your device, never transmitted to developer servers, and never accessible to any third party.

CRYPTOGRAPHIC & DEVICE SECURITY ARCHITECTURE
• Authenticated Local Vault: Account keys are encrypted at rest with versioned PBKDF2-HMAC-SHA256 key derivation (60,000 vault iterations), AES-256-CBC encryption, and HMAC-SHA256 Encrypt-then-MAC integrity verification.
• Hardware-Backed Key Protection: Master unlock keys can be sealed using Android Keystore and unlocked via Android BiometricPrompt authentication.
• Defense-in-Depth Controls: Strict TLS certificate validation (cleartext network traffic disabled in production), automatic inactivity vault lock, in-memory key zeroization after signing, screen-capture protection on sensitive screens, device integrity verification, and Android backup exclusion (`allowBackup="false"`).
• Zero Telemetry: No behavioral analytics, no third-party ad SDKs, and no remote custody or telemetry servers.

COMPLETE ASSET & ACCOUNT MANAGEMENT
• Multi-Account Custody: Manage multiple Steem accounts from a single encrypted vault with granular key role support (Posting, Active, Memo, and Owner import).
• Balances & Transfers: Monitor liquid STEEM, SBD, STEEM POWER, Savings, and active Power Downs with recipient and balance validation before broadcasting.
• Staking & Conversions: Execute Power Up, Power Down, SP Delegation / Undelegation, Savings transfers, and SBD-to-STEEM conversions natively.
• Complete Ledger Visibility: Review confirmed account transfers, delegations, and reward history fetched directly from public Steem RPC and SteemWorld SDS endpoints.

DAPP BROWSER & TRANSACTION SIGNING
• Integrated Keychain Bridge: Interact seamlessly with Steem web applications via the injected `window.steem_keychain` interface with session-nonce validation.
• Explicit Human Approval: Every signing, encryption, or broadcast request displays full operation details for explicit user review before any key material is unlocked.
• Per-Domain Trust Controls: Optionally allow-list low-risk operations per origin and revoke or audit trusted sites anytime from Settings.

ON-CHAIN GOVERNANCE & DEEP LINKS
• Witness Voting & Proxies: Rank, inspect, vote for Steem witnesses, or delegate governance via a voting proxy.
• Steem Proposals (SPS): Browse, inspect, and vote on ecosystem funding proposals directly from your wallet.
• Protocol & Universal Links: Process `steem://`, `steem-keychain://`, QR code scan payloads, and scoped app links safely with strict schema validation before execution.

OPEN-SOURCE & SELF-CUSTODY NOTICE
• Open source under the MIT License for public security inspection.
• Blockchain transactions are irreversible, and Steem Keychain maintainers cannot recover lost passwords or forgotten keys. Always store secure offline backups of your Steem keys and vault password.
```

---

## Initial Release Notes (`1.0.0` / `versionCode 2`, 500 chars max)

```text
Initial release of Steem Keychain Mobile (v1.0.0) for Android:
• Non-custodial local wallet secured with PBKDF2-SHA256, AES-256-CBC, HMAC-SHA256, and Android Keystore biometrics
• Full STEEM, SBD, STEEM POWER, Delegations, Savings & Witness/Proposal governance
• Integrated dApp browser with explicit transaction review and Keychain bridge
• Secure QR scanning, deep linking, and zero tracking/telemetry
```

---

## Play Console Policy & App Content Declarations

### 1. App Access (`Policy -> App content -> App access`)

Select **"All functionality is available without special access"** and if any reviewer notes field is shown, enter:

```text
Steem Keychain Mobile is a 100% non-custodial client-side blockchain wallet with no central user accounts, no cloud database, and no server-side login credentials. On first launch, the reviewer creates any local encryption password on the device and can import a Steem account or immediately explore the built-in dApp browser, governance screens (witnesses and proposals), RPC settings, and deep-link handling.
```

### 2. Financial Features (`Policy -> App content -> Financial features`)

- Select **Cryptocurrency wallet** (or non-custodial wallet category).
- Under **Additional options**, explicitly confirm: **`I confirm that my app is a non-custodial software wallet`**.
- **Compliance Summary (if prompted for details):**
  ```text
  Steem Keychain Mobile is strictly a non-custodial self-custody software wallet and signing interface for the public Steem blockchain. The application does not operate a cryptocurrency exchange, fiat on-ramp/off-ramp, brokerage, lending service, or custodial account service, and never holds, pools, or accesses user private keys or funds.
  ```

### 3. Data Safety (`Policy -> App content -> Data safety`)

- **Does your app collect or share any of the required user data types?** → **`No`**
- **Is all of the user data collected by your app encrypted in transit?** → All external network requests to RPC nodes, SteemWorld SDS, price feeds, and image CDNs use HTTPS/TLS (cleartext network traffic is disabled globally in release builds via `network_security_config.xml`).
- **Verification Basis:** Zero analytics SDKs, zero advertising SDKs, zero Crashlytics, `allowBackup="false"`, and local-only `expo-secure-store` / encrypted storage.

### 4. Target Audience & Content Rating (`IARC`)

- **Target audience age group:** **18 and over**
- **Ads:** **No, my app does not contain ads**
- **News / Government / COVID-19:** **No**
- **IARC Content Rating:** Violence: None | Sexuality: None | Language: None | Controlled substances: None | Cryptocurrency / blockchain transactions: Yes → Expected rating: **Everyone / PEGI 3**

### 5. Android Permissions Justification (If Requested by Play Review)

| Permission                          | Justification                                                                                                                                                                              |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CAMERA`                            | Used strictly on-device when the user explicitly opens QR scanning to read Steem account import payloads, transfer recipients, or deep links. Zero images or video are stored or uploaded. |
| `USE_BIOMETRIC` / `USE_FINGERPRINT` | Delegated directly to Android `BiometricPrompt` and Keystore hardware so users can optionally unlock their locally encrypted vault without typing their password.                          |
| `POST_NOTIFICATIONS`                | Reserved for optional user-enabled blockchain activity alerts; no background push registration occurs without explicit user opt-in and a configured notification server.                   |
| `INTERNET`                          | Required to query public Steem blockchain RPC nodes, SteemWorld SDS ledger data, public market price feeds, and user-opened web dApps in the integrated browser.                           |

---

## Graphics & Screenshots Checklist (`docs/store-assets/`)

| Play Console Slot  | Required Spec      | File to Upload                                   |
| ------------------ | ------------------ | ------------------------------------------------ |
| App icon           | 512 × 512 px PNG   | `docs/store-assets/play-store-icon-512.png`      |
| Feature graphic    | 1024 × 500 px PNG  | `docs/store-assets/feature-graphic-1024x500.png` |
| Phone screenshot 1 | 1080 × 2400 px PNG | `docs/store-assets/screenshot_01_wallet.png`     |
| Phone screenshot 2 | 1080 × 2400 px PNG | `docs/store-assets/screenshot_02_send.png`       |
| Phone screenshot 3 | 1080 × 2400 px PNG | `docs/store-assets/screenshot_03_witnesses.png`  |
| Phone screenshot 4 | 1080 × 2400 px PNG | `docs/store-assets/screenshot_04_proposals.png`  |
| Phone screenshot 5 | 1080 × 2400 px PNG | `docs/store-assets/screenshot_05_browser.png`    |

## Privacy Policy

- **Primary URL:** `https://keychain.steemhub.tech/privacy` _(live Cloudflare Pages custom domain on `steemhub.tech`)_
- **Live Pages Fallback:** `https://steem-keychain-mobile.pages.dev/privacy`
- See [Privacy Policy](./PRIVACY_POLICY.md) and [docs/site/privacy.html](./site/privacy.html).
