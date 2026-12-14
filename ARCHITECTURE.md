# Steem Keychain Mobile - Architecture

## 1. Overview

Steem Keychain Mobile follows a **Feature-Driven Architecture** (Feature-Sliced Design principles). The codebase is explicitly modular, prioritizing isolated business domains (Features) over pure technical file types. This promotes high cohesion, easy discoverability for open-source contributors, and prevents "god files".

## 2. Directory Structure

```
src/
├── features/                    # Independent, self-contained business domains
│   ├── accounts/                # Account switching, QR/key import, active account state
│   ├── auth/                    # Master password, PIN, biometrics, auto-lock
│   ├── browser/                 # Web3 dApp browser, bridge request prompts, tabs
│   ├── governance/              # Witnesses, proposals, savings, voting proxy
│   ├── notifications/           # Push and social notifications (SDS)
│   ├── operations/              # Native transfer, delegation, power up/down flows
│   ├── scanner/                 # QR code scanner
│   ├── settings/                # App preferences, security controls, RPC nodes
│   └── wallet/                  # Balances, transaction history, account stats
│
├── services/                    # Application-wide singletons & domain services
│   ├── crypto/                  # MasterKeyService, AES-256-CBC/PBKDF2 encryption utilities
│   ├── logging/                 # Structured Logger (replaces console.*)
│   ├── notifications/           # Expo push notification registration & polling
│   ├── steem/                   # SteemClient (RPC failover), SteemDataService (SDS), TransactionBuilder
│   ├── storage/                 # EncryptedStorageService & native Keychain/KeyStore adapters
│   ├── CurrencyService.ts       # Fiat exchange rate resolution
│   └── PriceService.ts          # Public market price aggregation
│
├── shared/                      # Reusable, cross-feature code
│   ├── components/              # Primitives, dialogs, and WebView crypto Bridge
│   ├── context/                 # Theme, Dialog, and Network providers
│   ├── hooks/                   # Redux and UI helper hooks
│   ├── styles/                  # Design tokens & palettes
│   └── types/                   # Steem & Keychain TypeScript interfaces
│
├── store/                       # Redux store, persist config, and state transforms
├── config/                      # Endpoints, Steem config, feature flags
├── navigators/                  # React Navigation stacks and tab navigator
└── SteemApp.tsx                 # Root provider tree & device integrity gate
```

## 3. Feature Modules

Every feature module acts as a "mini-app" containing its own components, hooks, stores, and utils.

- **Rule:** A feature communicates with other features **only** through its `index.ts` barrel export.
- **Rule:** Features depend on `shared/` and `services/`, but never the other way around.

### Core Features

- **Wallet (`features/wallet`)**: Manages STEEM, SBD, STEEM POWER balances, delegation/savings views, and transaction history.
- **Browser (`features/browser`)**: The Web3 dApp browser and `steem_keychain` JS injection bridge, routing dApp approval requests to components in `features/browser/components/requestOperations/`.
- **Operations (`features/operations`)**: Native user-initiated wallet transaction screens (Transfer, Delegate, Power Up, Power Down).

## 4. Service Layer

The service layer (`src/services/`) abstracts all asynchronous logic, cryptography, and persistence away from React components.

- **`steem/SteemClient`**: Handles JSON-RPC POST requests to Steem RPC nodes with automatic failover.
- **`steem/SteemDataService`**: Queries SteemWorld's SDS API for transaction history, delegations, and notifications.
- **`logging/Logger`**: The unified logging interface. Replaces direct `console.*` usage outside `Logger.ts`.
- **`crypto/encrypt.utils.ts` & `crypto/MasterKeyService`**: AES-256-CBC + PBKDF2 encryption/key-derivation and in-memory key management.
- **`storage/EncryptedStorageService` & `storage/secureStore.utils.ts`**: Hardware-backed encrypted storage adapters (iOS Keychain / Android Keystore).

## 5. Dependency Graph

```mermaid
graph TB
    subgraph UI["UI Layer"]
        Features["Feature Modules"]
        Shared["Shared Components"]
    end
    subgraph Logic["Business Logic"]
        Store["Redux Store"]
        Services["Service Layer"]
    end
    subgraph External["External"]
        RPC["Steem RPC"]
        SDS["Steem Data Service"]
        Storage["Secure Storage"]
    end
    Features --> Store
    Features --> Shared
    Features --> Services
    Store --> Services
    Services --> RPC
    Services --> SDS
    Services --> Storage
```

## 6. Data Flow Example: Transfer Operation

```mermaid
sequenceDiagram
    participant User
    participant WalletScreen
    participant WalletRedux
    participant SteemClient
    participant RPC as Steem RPC Node

    User->>WalletScreen: Enters amount and destination, presses "Send"
    WalletScreen->>WalletRedux: dispatch(transferAction({to, amount}))
    WalletRedux->>SteemClient: call('broadcast_transaction', [tx])
    SteemClient->>RPC: POST /broadcast_transaction
    RPC-->>SteemClient: TransactionResult
    SteemClient-->>WalletRedux: success = true
    WalletRedux-->>WalletScreen: Updates State
    WalletScreen-->>User: Displays Toast "Transfer Successful"
```

## 7. Navigation

The navigation hierarchy in `src/navigators/` is split primarily into:

- **`RootNavigator`**: Switches cleanly between authenticated routes, unlock/signup flows, and modal/deep-link flows.
- **`MainTabNavigator` / `MainDrawerNavigator`**: Core tabs and drawer navigation (Wallet, Browser, Governance, Settings).
- **`Linking` (`src/utils/linking.utils.ts`)**: Handles `steem://`, `steem-keychain://`, and universal link deep links with schema validation.
