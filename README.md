# Steem Keychain Mobile

[![CI](https://github.com/Omar-ABDELKEFI/steem-keychain-mobile/actions/workflows/ci.yml/badge.svg)](https://github.com/Omar-ABDELKEFI/steem-keychain-mobile/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React Native](https://img.shields.io/badge/React_Native-0.81.5-61DAFB?logo=react&logoColor=black)](https://reactnative.dev/)

Steem Keychain Mobile is a secure, non-custodial wallet and Web3 dApp browser for the [Steem blockchain](https://steem.com), built with React Native and Expo (SDK 54) for iOS and Android.

## Features

- **Non-Custodial Key Storage:** Private keys are encrypted locally using AES-256 with PBKDF2 key derivation, backed by hardware-level secure storage (Keychain / KeyStore). Private keys are never transmitted over the network and are automatically zeroized in memory after cryptographic operations.
- **Web3 dApp Browser:** Seamlessly connects web applications to the Steem blockchain via an injected `steem_keychain` bridge powered by a reproducible `@steemit/steem-js` WebView crypto runner (`npm run build:bridge`), enabling users to approve transactions without exposing private keys.
- **Hierarchical Authority Management:** Full support for Steem's native authority model (`posting`, `active`, and `owner` roles), witness voting, savings management, SPS proposals, and dApp `custom_json` operations.
- **Deep Linking Protocol:** Deep link integration via `steem://` and universal links with rigorous payload validation and ReDoS-safe URI parsing.

## Documentation

- [Architecture Overview](./ARCHITECTURE.md) — System boundaries, feature modules, and data flow diagrams.
- [Security Policy](./SECURITY.md) — Threat model, reporting guidelines, and cryptographic hygiene standards.
- [Contributing Guidelines](./CONTRIBUTING.md) — Development setup, verification gates, and code conventions.
- [dApp Integration Guide](./docs/DAPP_INTEGRATION.md) — JavaScript bridge API reference for web developers.
- [Deep Link Specification](./docs/DEEP_LINK_INTEGRATION.md) — URI schemes and operation payloads for mobile deep links.

## Community

- Ask questions or discuss ideas in [GitHub Discussions](https://github.com/Omar-ABDELKEFI/steem-keychain-mobile/discussions).
- Report reproducible bugs with the [bug report template](https://github.com/Omar-ABDELKEFI/steem-keychain-mobile/issues/new?template=bug_report.md); suggest features with the [feature request template](https://github.com/Omar-ABDELKEFI/steem-keychain-mobile/issues/new?template=feature_request.md).
- Read [Contributing](./CONTRIBUTING.md) before opening a pull request.
- Report security vulnerabilities privately using the instructions in [SECURITY.md](./SECURITY.md).

Never include seed phrases, private keys, wallet passwords, or real signing data in issues, discussions, screenshots, or logs. Use a disposable test account for development.

## Getting Started

### Prerequisites

- Node.js 20+
- npm 10+
- macOS with Xcode (for iOS builds) or Android Studio with Android SDK (for Android builds)

### Installation

```bash
git clone https://github.com/Omar-ABDELKEFI/steem-keychain-mobile.git
cd steem-keychain-mobile
npm ci
```

### Development

```bash
# Start Metro bundler
npm start

# Run on iOS simulator
npm run ios

# Run on Android emulator / device
npm run android
```

### Verification & Testing

Before submitting changes, ensure all verification suites pass:

```bash
# Run complete verification gate (typecheck, tests, lint, circular deps)
npm run check

# Or run individual checks
npm run typecheck       # TypeScript strict compilation
npm test                # Jest unit test suite
npm run lint            # ESLint static analysis
npm run check:circular  # Madge circular dependency audit
npm run build:bridge    # Reproducibly build the WebView crypto bridge
```

Pull requests also run the shared quality checks and build the iOS app for the simulator on a macOS runner.

## License

This project is open-source software licensed under the [MIT License](./LICENSE).
