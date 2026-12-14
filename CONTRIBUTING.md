# Contributing to Steem Keychain Mobile

Thank you for your interest in contributing to Steem Keychain Mobile! We welcome community contributions, bug fixes, and feature improvements.

Because Steem Keychain is a non-custodial crypto wallet handling private keys and financial transactions, we maintain rigorous engineering, testing, and security standards across the entire codebase.

## Core Engineering Principles

1. **Type Safety (Zero `any`):** TypeScript strict mode is enabled across the project. Explicit interfaces, discriminated unions, or `unknown` with narrow type guards must be used instead of `any`.
2. **Cryptographic Hygiene & Memory Security:** Raw private keys must never be logged, persisted to Redux, or leaked through console statements. Use `Logger` for structured logging, and ensure ephemeral key holders are zeroized in memory via `zeroize()` or `withZeroization()`.
3. **Architectural Integrity:** Follow the established boundaries:
   - `src/features/`: Self-contained domain modules and UI screens.
   - `src/services/`: External integrations, Steem RPC (`SteemClient`), and encryption (`EncryptedStorageService`, `MasterKeyService`).
   - `src/utils/`: Pure utility functions without React or UI dependencies.
   - `src/shared/`: Reusable primitive components, hooks, and cross-cutting types.
4. **No Unjustified Linter Bypasses:** Do not bypass rules with `eslint-disable`. Resolve underlying type or architectural issues cleanly.

## Development Workflow

### 1. Setup

```bash
git clone https://github.com/Omar-ABDELKEFI/steem-keychain-mobile.git
cd steem-keychain-mobile
npm ci
```

### 2. Branching & Commit Conventions

- Create a feature branch off `main`: `git checkout -b feat/your-feature-name` or `fix/issue-description`.
- Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages (e.g., `feat: ...`, `fix: ...`, `docs: ...`, `test: ...`, `refactor: ...`).

### 3. Automated Verification Gates

Every pull request must pass the automated CI pipeline without errors before merge. Run the local verification suite prior to pushing:

```bash
# Full verification suite (types, tests, lint, circular dependencies)
npm run check
```

Or run the individual suites:

```bash
# 1. TypeScript Strict Check (0 errors required)
npm run typecheck

# 2. Automated Test Suite (100% pass rate required)
npm test

# 3. ESLint Static Analysis (0 errors required)
npm run lint

# 4. Circular Dependency Audit (0 cycles required)
npm run check:circular
```

### 4. Opening a Pull Request

- Provide a concise summary of the changes and the rationale behind them.
- Reference any relevant GitHub issues.
- Confirm all tests pass locally.

Thank you for helping us maintain the highest standard of security and reliability for the Steem community!
