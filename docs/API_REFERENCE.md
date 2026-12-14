# Steem Keychain API Reference

## Overview

Steem Keychain provides a JavaScript API through the `window.steem_keychain` object. This API is **identical** on both the browser extension and mobile app.

---

## Quick Reference

| Method                          | Key Type       | Description                   |
| ------------------------------- | -------------- | ----------------------------- |
| `requestHandshake`              | -              | Verify keychain is available  |
| `requestSignBuffer`             | Any            | Sign a message                |
| `requestVerifyKey`              | Any            | Decode/verify a message       |
| `requestEncodeMessage`          | Any            | Encode a message              |
| `requestEncodeWithKeys`         | Any            | Encode for multiple receivers |
| `requestBroadcast`              | Any            | Broadcast operations          |
| `requestCustomJson`             | Posting/Active | Custom JSON broadcast         |
| `requestTransfer`               | Active         | Transfer STEEM/SBD            |
| `requestPost`                   | Posting        | Create post/comment           |
| `requestVote`                   | Posting        | Vote on content               |
| `requestDelegation`             | Active         | Delegate SP                   |
| `requestPowerUp`                | Active         | Power up STEEM                |
| `requestPowerDown`              | Active         | Power down SP                 |
| `requestWitnessVote`            | Active         | Vote for witness              |
| `requestProxy`                  | Active         | Set voting proxy              |
| `requestSignTx`                 | Any            | Sign transaction              |
| `requestAddAccountAuthority`    | Active         | Add account authority         |
| `requestRemoveAccountAuthority` | Active         | Remove account authority      |
| `requestAddKeyAuthority`        | Active         | Add key authority             |
| `requestRemoveKeyAuthority`     | Active         | Remove key authority          |
| `requestCreateClaimedAccount`   | Active         | Create claimed account        |
| `requestConversion`             | Active         | Convert STEEM/SBD             |
| `requestCreateProposal`         | Active         | Create SPS proposal           |
| `requestRemoveProposal`         | Active         | Remove SPS proposal           |
| `requestUpdateProposalVote`     | Active         | Vote on proposal              |
| `requestAddAccount`             | -              | Add account to keychain       |
| `requestSwap`                   | Active         | Token swap                    |

---

## Response Format

All methods use callbacks with this response format:

```typescript
interface KeychainResponse {
  success: boolean; // true if operation succeeded
  error?: string; // Error type if failed
  message?: string; // Human-readable message
  result?: any; // Operation result (transaction, signature, etc.)
  data?: any; // Original request data
  request_id?: number; // Request identifier
  publicKey?: string; // Public key used (for signing operations)
}
```

### Common Error Types

| Error         | Description                   |
| ------------- | ----------------------------- |
| `user_cancel` | User declined the request     |
| `no_account`  | Account not found in keychain |
| `missing_key` | Required key not available    |
| `incomplete`  | Missing required parameters   |
| `invalid_key` | Wrong key type for operation  |

---

## API Methods

### requestHandshake

Verify Steem Keychain is installed and available.

```javascript
steem_keychain.requestHandshake(callback);
```

**Parameters:**

- `callback` (function): Called when handshake completes

**Example:**

```javascript
window.steem_keychain.requestHandshake(() => {
  console.log('Keychain is available!');
});
```

---

### requestSignBuffer

Sign a message with a private key.

```javascript
steem_keychain.requestSignBuffer(username, message, key, callback, rpc, title);
```

**Parameters:**

- `username` (string|null): Account name (null = user chooses)
- `message` (string): Message to sign
- `key` (string): 'Posting', 'Active', or 'Memo'
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node
- `title` (string|null): Custom dialog title

**Example:**

```javascript
window.steem_keychain.requestSignBuffer(
  'myaccount',
  'Login verification: ' + Date.now(),
  'Posting',
  response => {
    if (response.success) {
      console.log('Signature:', response.result);
      console.log('Public Key:', response.publicKey);
    }
  },
);
```

---

### requestVerifyKey

Decode an encrypted message (verify key ownership).

```javascript
steem_keychain.requestVerifyKey(username, message, key, callback, rpc);
```

**Parameters:**

- `username` (string): Account name
- `message` (string): Encrypted message (starts with #)
- `key` (string): 'Posting', 'Active', or 'Memo'
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

**Example:**

```javascript
window.steem_keychain.requestVerifyKey('myaccount', '#encodedMessage...', 'Memo', response => {
  if (response.success) {
    console.log('Decoded:', response.result);
  }
});
```

---

### requestEncodeMessage

Encode a message for a specific receiver.

```javascript
steem_keychain.requestEncodeMessage(username, receiver, message, key, callback, rpc);
```

**Parameters:**

- `username` (string): Sender account
- `receiver` (string): Receiver account
- `message` (string): Message to encrypt
- `key` (string): 'Posting', 'Active', or 'Memo'
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

**Example:**

```javascript
window.steem_keychain.requestEncodeMessage(
  'sender',
  'receiver',
  'Secret message',
  'Memo',
  response => {
    if (response.success) {
      console.log('Encrypted:', response.result);
    }
  },
);
```

---

### requestEncodeWithKeys

Encode a message for multiple receivers (multisig).

```javascript
steem_keychain.requestEncodeWithKeys(username, publicKeys, message, key, callback, rpc);
```

**Parameters:**

- `username` (string): Sender account
- `publicKeys` (string[]): Array of public keys
- `message` (string): Message to encrypt
- `key` (string): 'Posting', 'Active', or 'Memo'
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

---

### requestBroadcast

Broadcast operations to the blockchain.

```javascript
steem_keychain.requestBroadcast(username, operations, key, callback, rpc);
```

**Parameters:**

- `username` (string): Account name
- `operations` (array): Array of operations
- `key` (string): 'Posting' or 'Active'
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

**Example:**

```javascript
const operations = [
  [
    'custom_json',
    {
      required_auths: [],
      required_posting_auths: ['myaccount'],
      id: 'my-app',
      json: JSON.stringify({action: 'do_something'}),
    },
  ],
];

window.steem_keychain.requestBroadcast('myaccount', operations, 'Posting', response => {
  if (response.success) {
    console.log('TX ID:', response.result.id);
  }
});
```

---

### requestCustomJson

Broadcast a custom JSON operation.

```javascript
steem_keychain.requestCustomJson(username, id, key, json, display_msg, callback, rpc);
```

**Parameters:**

- `username` (string|null): Account name (null = user chooses)
- `id` (string): Custom JSON ID
- `key` (string): 'Posting' or 'Active'
- `json` (string): Stringified JSON data
- `display_msg` (string): Message shown to user
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

**Example:**

```javascript
window.steem_keychain.requestCustomJson(
  'myaccount',
  'my-game',
  'Posting',
  JSON.stringify({score: 1500, level: 5}),
  'Submit game score',
  response => {
    if (response.success) {
      console.log('Saved to blockchain!');
    }
  },
);
```

---

### requestTransfer

Transfer STEEM or SBD.

```javascript
steem_keychain.requestTransfer(username, to, amount, memo, currency, callback, enforce, rpc);
```

**Parameters:**

- `username` (string): Sender account
- `to` (string): Recipient account
- `amount` (string): Amount with 3 decimals (e.g., '1.000')
- `memo` (string): Transfer memo (# prefix for encrypted)
- `currency` (string): 'STEEM' or 'SBD'
- `callback` (function): Response handler
- `enforce` (boolean): If true, prevent account switching
- `rpc` (string|null): Custom RPC node

**Example:**

```javascript
window.steem_keychain.requestTransfer(
  'sender',
  'receiver',
  '5.000',
  'Thanks for the service!',
  'STEEM',
  response => {
    if (response.success) {
      console.log('Transfer complete!');
    }
  },
  true, // enforce sender
);
```

---

### requestPost

Create a post or comment.

```javascript
steem_keychain.requestPost(
  username,
  title,
  body,
  parent_perm,
  parent_username,
  json_metadata,
  permlink,
  comment_options,
  callback,
  rpc,
);
```

**Parameters:**

- `username` (string): Author account
- `title` (string): Post title (empty for comments)
- `body` (string): Post content
- `parent_perm` (string): Parent permlink or main tag
- `parent_username` (string|null): Parent author (null for root post)
- `json_metadata` (object): Post metadata
- `permlink` (string): Post permlink
- `comment_options` (object|null): Beneficiaries, max payout, etc.
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

**Example:**

```javascript
window.steem_keychain.requestPost(
  'author',
  'My First Post',
  '## Hello World\n\nThis is my post content.',
  'blog',
  null,
  {tags: ['blog', 'intro'], app: 'myapp/1.0'},
  'my-first-post',
  null,
  response => {
    if (response.success) {
      console.log('Post created!');
    }
  },
);
```

---

### requestVote

Vote on a post or comment.

```javascript
steem_keychain.requestVote(username, permlink, author, weight, callback, rpc);
```

**Parameters:**

- `username` (string): Voter account
- `permlink` (string): Content permlink
- `author` (string): Content author
- `weight` (number): Vote weight (-10000 to 10000)
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

**Example:**

```javascript
window.steem_keychain.requestVote(
  'voter',
  'post-permlink',
  'author',
  10000, // 100% upvote
  response => {
    if (response.success) {
      console.log('Voted!');
    }
  },
);
```

---

### requestDelegation

Delegate Steem Power.

```javascript
steem_keychain.requestDelegation(username, delegatee, amount, unit, callback, rpc);
```

**Parameters:**

- `username` (string|null): Delegator (null = user chooses)
- `delegatee` (string): Recipient account
- `amount` (string): Amount to delegate
- `unit` (string): 'SP' or 'VESTS'
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

---

### requestPowerUp

Power up STEEM to Steem Power.

```javascript
steem_keychain.requestPowerUp(username, recipient, steem, callback, rpc);
```

**Parameters:**

- `username` (string): Account funding the power up
- `recipient` (string): Account receiving SP
- `steem` (string): Amount of STEEM
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

---

### requestPowerDown

Power down Steem Power.

```javascript
steem_keychain.requestPowerDown(username, steem_power, callback, rpc);
```

**Parameters:**

- `username` (string): Account to power down
- `steem_power` (string): Amount of SP
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

---

### requestWitnessVote

Vote or unvote for a witness.

```javascript
steem_keychain.requestWitnessVote(username, witness, vote, callback, rpc);
```

**Parameters:**

- `username` (string|null): Voter (null = user chooses)
- `witness` (string): Witness account
- `vote` (boolean): true = vote, false = unvote
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

---

### requestProxy

Set or remove a voting proxy.

```javascript
steem_keychain.requestProxy(username, proxy, callback, rpc);
```

**Parameters:**

- `username` (string|null): Account (null = user chooses)
- `proxy` (string): Proxy account (empty string to remove)
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

---

### requestSignTx

Sign a transaction without broadcasting.

```javascript
steem_keychain.requestSignTx(username, tx, key, callback, rpc);
```

**Parameters:**

- `username` (string): Signer account
- `tx` (object): Unsigned transaction
- `key` (string): 'Posting', 'Active', or 'Memo'
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

---

### requestConversion

Convert between STEEM and SBD.

```javascript
steem_keychain.requestConversion(username, amount, collaterized, callback, rpc);
```

**Parameters:**

- `username` (string): Account name
- `amount` (string): Amount to convert
- `collaterized` (boolean): true = STEEM→SBD, false = SBD→STEEM
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

---

### requestCreateProposal

Create an SPS (Steem Proposal System) proposal.

```javascript
steem_keychain.requestCreateProposal(
  username,
  receiver,
  subject,
  permlink,
  daily_pay,
  start,
  end,
  extensions,
  callback,
  rpc,
);
```

**Parameters:**

- `username` (string): Creator account
- `receiver` (string): Funding recipient
- `subject` (string): Proposal title
- `permlink` (string): Proposal description permlink
- `daily_pay` (string): Daily funding amount
- `start` (string): Start date (YYYY-MM-DD)
- `end` (string): End date (YYYY-MM-DD)
- `extensions` (string): Stringified array of extensions
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

---

### requestRemoveProposal

Remove an SPS proposal.

```javascript
steem_keychain.requestRemoveProposal(username, proposal_ids, extensions, callback, rpc);
```

**Parameters:**

- `username` (string): Account name
- `proposal_ids` (string): Stringified array of proposal IDs
- `extensions` (string): Stringified array of extensions
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

---

### requestUpdateProposalVote

Vote or unvote on SPS proposals.

```javascript
steem_keychain.requestUpdateProposalVote(
  username,
  proposal_ids,
  approve,
  extensions,
  callback,
  rpc,
);
```

**Parameters:**

- `username` (string): Voter account
- `proposal_ids` (string): Stringified array of proposal IDs
- `approve` (boolean): true = vote, false = unvote
- `extensions` (string): Stringified array of extensions
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node

---

### requestAddAccount

Add a new account to Keychain.

```javascript
steem_keychain.requestAddAccount(username, keys, callback);
```

**Parameters:**

- `username` (string): Account name to add
- `keys` (object): Private keys `{posting: '...', active: '...', memo: '...'}`
- `callback` (function): Response handler

---

### requestSwap

Perform a token swap.

```javascript
steem_keychain.requestSwap(
  username,
  startToken,
  endToken,
  amount,
  slippage,
  steps,
  callback,
  rpc,
  partnerUsername,
  partnerFee,
);
```

**Parameters:**

- `username` (string): Account name
- `startToken` (string): Token to swap from
- `endToken` (string): Token to swap to
- `amount` (number): Amount to swap
- `slippage` (number): Max slippage percentage
- `steps` (object): Swap steps from SDK
- `callback` (function): Response handler
- `rpc` (string|null): Custom RPC node
- `partnerUsername` (string|null): Partner account for fees
- `partnerFee` (number|null): Partner fee (0-1%)

---

## Mobile-Only Methods

These methods are only available in Steem Keychain Mobile:

### getActiveAccount

Get the currently active account.

```javascript
const account = steem_keychain.getActiveAccount();
// Returns: { name: 'username' } or null
```

### setActiveAccount

Set the active account (called by the app, not dApps).

---

## Mobile-Only Events

### steem_keychain_active_account

Fired when user switches accounts in the mobile app.

```javascript
document.addEventListener('steem_keychain_active_account', event => {
  console.log('New account:', event.detail.name);
});
```
