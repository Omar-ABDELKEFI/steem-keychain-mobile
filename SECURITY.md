# Security Policy

## Reporting a Vulnerability

**⚠️ Do NOT open a public GitHub issue for security vulnerabilities.**

### Contact

- **Email:** omarleoni20004@gmail.com
- **PGP Key:** [Optional — provide fingerprint if available]
- **Subject line:** `[SECURITY] steem-keychain-mobile: <brief description>`

### What to Include

- Description of the vulnerability
- Steps to reproduce
- Affected versions
- Potential impact assessment
- Suggested fix (if any)

### Response Timeline

| Stage              | Timeline          |
| ------------------ | ----------------- |
| Acknowledgment     | Within 48 hours   |
| Initial assessment | Within 7 days     |
| Fix development    | Within 30 days    |
| Public disclosure  | After fix release |

### Scope

The following are in scope:

- Private key handling and storage
- Encryption/decryption logic
- Transaction signing
- Deep link injection
- WebView bridge security
- Authentication bypass

### Out of Scope

- Steem blockchain protocol vulnerabilities (report to Steem core team)
- Third-party RPC node issues
- Social engineering attacks

## Supported Versions

| Version | Supported         |
| ------- | ----------------- |
| 1.x.x   | ✅ Active support |
| < 1.0   | ❌ No support     |

## Security Best Practices

- All private keys are stored in device Secure Store (Keychain/Keystore)
- Keys are NEVER logged, even in development mode
- Keys are zeroed from memory after use
- All external input (deep links, WebView messages) is validated and sanitized
