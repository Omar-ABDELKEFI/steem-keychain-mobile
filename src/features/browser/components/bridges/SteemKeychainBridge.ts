/**
 * Steem Keychain Mobile - JavaScript Bridge
 *
 * This JavaScript code is injected into every WebView to provide
 * the window.steem_keychain object that dApps use to interact with
 * the Steem blockchain through Steem Keychain.
 *
 * Based on steem-keychain-extension browser integration.
 *
 * COMPATIBILITY: Dispatches both mobile and extension handshake events
 * so existing dApps work without modification.
 */

import {randomUUID, getRandomBytes} from 'expo-crypto';

const activeNonces = new Map<string, number>();
const NONCE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_ACTIVE_NONCES = 1000;

function createSecureNonce(): string {
  if (typeof randomUUID === 'function') {
    return randomUUID();
  }
  const bytes = getRandomBytes(16);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

function cleanupExpiredNonces(): void {
  const now = Date.now();
  for (const [nonce, timestamp] of activeNonces.entries()) {
    if (now - timestamp >= NONCE_TTL_MS) {
      activeNonces.delete(nonce);
    }
  }
  if (activeNonces.size > MAX_ACTIVE_NONCES) {
    const oldest = Array.from(activeNonces.entries())
      .sort((a, b) => a[1] - b[1])
      .slice(0, activeNonces.size - MAX_ACTIVE_NONCES);
    for (const [key] of oldest) {
      activeNonces.delete(key);
    }
  }
}

export function verifyNonce(nonce: string): boolean {
  if (!nonce || typeof nonce !== 'string') {
    return false;
  }
  const timestamp = activeNonces.get(nonce);
  const now = Date.now();
  if (timestamp && now - timestamp < NONCE_TTL_MS) {
    // Slide expiration while a tab remains actively used
    activeNonces.set(nonce, now);
    return true;
  }
  return false;
}

/** Keep a live mounted tab's session nonce valid across reloads or long OS sleep. */
export function refreshNonce(nonce: string): void {
  if (nonce && typeof nonce === 'string') {
    activeNonces.set(nonce, Date.now());
  }
}

export function revokeNonce(nonce: string): void {
  activeNonces.delete(nonce);
}

export const generateBridgeScriptWithNonce = (): {script: string; nonce: string} => {
  cleanupExpiredNonces();
  const nonce = createSecureNonce();
  activeNonces.set(nonce, Date.now());

  const script = `
window.steem_keychain = {
  nonce: '${nonce}',
  current_id: 1,
  requests: {},
  handshake_callback: null,
  active_account: null,

  /**
   * Verify Keychain installation
   * @param {function} callback Confirms Keychain installation with active account info
   */
  requestHandshake: function(callback) {
    this.handshake_callback = typeof callback === 'function' ? callback : null;
    this.dispatchCustomEvent('swHandshake_steem', '');
  },

  /**
   * Get the currently active account from Keychain
   * @returns {Object|null} Active account info or null
   */
  getActiveAccount: function() {
    return this.active_account;
  },

  /**
   * Set the active account (called by the app)
   * @param {Object} account Account info {name, ...}
   */
  setActiveAccount: function(account) {
    this.active_account = account;
    // Dispatch event for pages that want to listen for account changes
    try {
      document.dispatchEvent(new CustomEvent('steem_keychain_active_account', {detail: account}));
    } catch(e) {}
  },

  /**
   * Encode a message for a receiver
   * @param {String} username Steem account to perform the request
   * @param {String} receiver Account that will decode the string
   * @param {String} message Message to be encrypted (must start with #)
   * @param {String} key Type of key: 'Posting', 'Active' or 'Memo'
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestEncodeMessage: function(username, receiver, message, key, callback, rpc) {
    var request = {
      type: 'encode',
      username,
      receiver,
      message,
      method: key,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Encode a message with multiple receivers (for multisig)
   * @param {String} username Steem account to perform the request
   * @param {Array} publicKeys Array of public keys that can decode the string
   * @param {String} message Message to be encrypted
   * @param {String} key Type of key: 'Posting', 'Active' or 'Memo'
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestEncodeWithKeys: function(username, publicKeys, message, key, callback, rpc) {
    var request = {
      type: 'encodeWithKeys',
      username,
      publicKeys,
      message,
      method: key,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Verify authority by decoding a message
   * @param {String} username Steem account to perform the request
   * @param {String} message Message to be decoded (must start with #)
   * @param {String} key Type of key: 'Posting', 'Active' or 'Memo'
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestVerifyKey: function(username, message, key, callback, rpc) {
    var request = {
      type: 'decode',
      username,
      message,
      method: key,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Sign a message buffer
   * @param {String} [username=null] Steem account (null allows user selection)
   * @param {String} message Message to be signed
   * @param {String} key Type of key: 'Posting', 'Active' or 'Memo'
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   * @param {String} [title=null] Custom title for the request
   */
  requestSignBuffer: function(username, message, key, callback, rpc, title) {
    var request = {
      type: 'signBuffer',
      username,
      message,
      method: key,
      rpc,
      title
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Add account authority
   * @param {String} username Steem account to perform the request
   * @param {String} authorizedUsername Account to authorize
   * @param {String} role Type of authority: 'Posting', 'Active' or 'Memo'
   * @param {number} weight Weight of the authority
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestAddAccountAuthority: function(username, authorizedUsername, role, weight, callback, rpc) {
    var request = {
      type: 'addAccountAuthority',
      username,
      authorizedUsername,
      role,
      weight,
      method: 'Active',
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Remove account authority
   * @param {String} username Steem account to perform the request
   * @param {String} authorizedUsername Account to remove authority from
   * @param {String} role Type of authority: 'Posting', 'Active' or 'Memo'
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestRemoveAccountAuthority: function(username, authorizedUsername, role, callback, rpc) {
    var request = {
      type: 'removeAccountAuthority',
      username,
      authorizedUsername,
      role,
      method: 'Active',
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Add key authority
   * @param {String} username Steem account to perform the request
   * @param {String} authorizedKey Public key to add
   * @param {String} role Type of authority: 'Posting', 'Active' or 'Memo'
   * @param {number} weight Weight of the key authority
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestAddKeyAuthority: function(username, authorizedKey, role, weight, callback, rpc) {
    var request = {
      type: 'addKeyAuthority',
      username,
      authorizedKey,
      role,
      weight,
      method: 'Active',
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Remove key authority
   * @param {String} username Steem account to perform the request
   * @param {String} authorizedKey Public key to remove
   * @param {String} role Type of authority: 'Posting', 'Active' or 'Memo'
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestRemoveKeyAuthority: function(username, authorizedKey, role, callback, rpc) {
    var request = {
      type: 'removeKeyAuthority',
      username,
      authorizedKey,
      role,
      method: 'Active',
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Broadcast operations
   * @param {String} username Steem account to perform the request
   * @param {Array} operations Array of operations to broadcast
   * @param {String} key Type of key: 'Posting', 'Active' or 'Memo'
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestBroadcast: function(username, operations, key, callback, rpc) {
    var request = {
      type: 'broadcast',
      username,
      operations,
      method: key,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Sign a transaction
   * @param {String} username Steem account to perform the request
   * @param {Object} tx Unsigned transaction
   * @param {String} key Type of key: 'Posting', 'Active' or 'Memo'
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestSignTx: function(username, tx, key, callback, rpc) {
    var request = {
      type: 'signTx',
      username,
      tx,
      method: key,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Create a post or comment
   * @param {String} username Steem account to perform the request
   * @param {String} title Title of the post (empty for comments)
   * @param {String} body Content of the post/comment
   * @param {String} parent_perm Permlink of parent post or main tag for root post
   * @param {String} parent_username Author of parent (null for root post)
   * @param {Object} json_metadata Post metadata
   * @param {String} permlink Permlink of the post
   * @param {Object} comment_options Comment options (beneficiaries, etc.)
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestPost: function(username, title, body, parent_perm, parent_username, json_metadata, permlink, comment_options, callback, rpc) {
    var request = {
      type: 'post',
      username,
      title,
      body,
      parent_perm,
      parent_username,
      json_metadata,
      permlink,
      comment_options,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Vote on a post or comment
   * @param {String} username Steem account to perform the request
   * @param {String} permlink Permlink of the post
   * @param {String} author Author of the post
   * @param {number} weight Vote weight (-10000 to 10000)
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestVote: function(username, permlink, author, weight, callback, rpc) {
    var request = {
      type: 'vote',
      username,
      permlink,
      author,
      weight,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Broadcast a custom JSON
   * @param {String} [username=null] Steem account (null allows user selection)
   * @param {String} id Type of custom_json (e.g., 'follow', 'reblog')
   * @param {String} key Type of key: 'Posting' or 'Active'
   * @param {String} json Stringified JSON content
   * @param {String} display_msg Message to display to user
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestCustomJson: function(username, id, key, json, display_msg, callback, rpc) {
    var request = {
      type: 'custom',
      username,
      id,
      method: key,
      json,
      display_msg,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Transfer STEEM or SBD
   * @param {String} username Steem account to perform the request
   * @param {String} to Recipient account
   * @param {String} amount Amount with 3 decimals (e.g., '1.000')
   * @param {String} memo Transfer memo (# prefix for encrypted)
   * @param {String} currency 'STEEM' or 'SBD'
   * @param {function} callback Keychain's response
   * @param {boolean} [enforce=false] If true, prevent account switching
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestTransfer: function(username, to, amount, memo, currency, callback, enforce, rpc) {
    var request = {
      type: 'transfer',
      username,
      to,
      amount,
      memo,
      enforce: enforce || false,
      currency,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Delegate Steem Power
   * @param {String} [username=null] Steem account (null allows user selection)
   * @param {String} delegatee Account to receive delegation
   * @param {String} amount Amount (3 decimals for SP, 6 for VESTS)
   * @param {String} unit 'SP' or 'VESTS'
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestDelegation: function(username, delegatee, amount, unit, callback, rpc) {
    var request = {
      type: 'delegation',
      username,
      delegatee,
      amount,
      unit,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Vote for a witness
   * @param {String} [username=null] Steem account (null allows user selection)
   * @param {String} witness Witness account
   * @param {boolean} vote true to vote, false to unvote
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestWitnessVote: function(username, witness, vote, callback, rpc) {
    var request = {
      type: 'witnessVote',
      username,
      witness,
      vote,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Set a voting proxy
   * @param {String} [username=null] Steem account (null allows user selection)
   * @param {String} proxy Proxy account (empty string to remove)
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestProxy: function(username, proxy, callback, rpc) {
    var request = {
      type: 'proxy',
      username,
      proxy,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Power up STEEM to Steem Power
   * @param {String} username Steem account to perform the request
   * @param {String} recipient Account to receive the SP
   * @param {String} steem Amount of STEEM to power up
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestPowerUp: function(username, recipient, steem, callback, rpc) {
    var request = {
      type: 'powerUp',
      username,
      recipient,
      steem,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Power down Steem Power
   * @param {String} username Steem account to perform the request
   * @param {String} steem_power Amount of SP to power down
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestPowerDown: function(username, steem_power, callback, rpc) {
    var request = {
      type: 'powerDown',
      username,
      steem_power,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Create account using claimed tokens
   * @param {String} username Steem account to perform the request
   * @param {String} new_account New account name
   * @param {Object} owner Owner authority object
   * @param {Object} active Active authority object
   * @param {Object} posting Posting authority object
   * @param {String} memo Public memo key
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestCreateClaimedAccount: function(username, new_account, owner, active, posting, memo, callback, rpc) {
    var request = {
      type: 'createClaimedAccount',
      username,
      new_account,
      owner,
      active,
      posting,
      memo,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Convert SBD to STEEM (3.5-day median price conversion)
   * NOTE: Steem only supports SBD->STEEM conversion.
   * Collateralized conversion (STEEM->HBD) is Hive-only (HF25).
   * @param {String} username Steem account to perform the request
   * @param {String} amount Amount of SBD to convert
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestConversion: function(username, amount, callback, rpc) {
    var request = {
      type: 'convert',
      username,
      amount,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },


  /**
   * Add a new account to Keychain
   * @param {String} username Account name
   * @param {Object} keys Private keys: {posting: '...', active: '...', memo: '...'}
   * @param {function} callback Keychain's response
   */
  requestAddAccount: function(username, keys, callback) {
    var request = {
      type: 'addAccount',
      username,
      keys
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Create a SPS proposal
   * @param {String} username Steem account to perform the request
   * @param {String} receiver Account receiving the funding if the proposal is voted
   * @param {String} subject Title of the proposal
   * @param {String} permlink Permlink to the proposal description
   * @param {String} daily_pay Daily amount to be received by receiver
   * @param {String} start Starting date
   * @param {String} end Ending date
   * @param {String} extensions Stringified Array of extensions
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestCreateProposal: function(username, receiver, subject, permlink, daily_pay, start, end, extensions, callback, rpc) {
    var request = {
      type: 'createProposal',
      username,
      receiver,
      subject,
      permlink,
      start,
      end,
      daily_pay,
      extensions,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Remove a SPS proposal
   * @param {String} username Steem account to perform the request
   * @param {String} proposal_ids Stringified Array of proposal IDs to remove
   * @param {String} extensions Stringified Array of extensions
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestRemoveProposal: function(username, proposal_ids, extensions, callback, rpc) {
    var request = {
      type: 'removeProposal',
      username,
      proposal_ids,
      extensions,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Vote/Unvote a SPS proposal
   * @param {String} username Steem account to perform the request
   * @param {String} proposal_ids Stringified Array of proposal IDs to vote
   * @param {boolean} approve true to support, false to remove vote
   * @param {String} extensions Stringified Array of extensions
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   */
  requestUpdateProposalVote: function(username, proposal_ids, approve, extensions, callback, rpc) {
    var request = {
      type: 'updateProposalVote',
      username,
      proposal_ids,
      approve,
      extensions,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Request a token swap
   * @param {String} username Steem account to perform the request
   * @param {String} startToken Incoming token
   * @param {String} endToken Outgoing token
   * @param {number} amount Amount of tokens to swap
   * @param {number} slippage Maximum slippage percentage
   * @param {Object} steps Swap steps from SDK
   * @param {function} callback Keychain's response
   * @param {String} [rpc=null] Override user's RPC settings
   * @param {String} [partnerUsername=null] Partner account for fees
   * @param {number} [partnerFee=null] Partner fee percentage (0-1%)
   */
  requestSwap: function(username, startToken, endToken, amount, slippage, steps, callback, rpc, partnerUsername, partnerFee) {
    var request = {
      type: 'swap',
      username,
      startToken,
      endToken,
      amount,
      slippage,
      steps,
      partnerUsername,
      partnerFee,
      rpc
    };
    this.dispatchCustomEvent('swRequest_steem', request, callback);
  },

  /**
   * Dispatch event to React Native WebView
   * Uses extension-compatible event names for maximum compatibility
   */
  dispatchCustomEvent: function(name, data, callback) {
    if (typeof data === 'object' && data !== null) {
      data.domain = window.location.href;
    }
    if (typeof callback === 'function') {
      this.requests[this.current_id] = callback;
    }
    var obj = {
      name: name,
      request_id: this.current_id,
      nonce: this.nonce,
      data: data
    };
    window.ReactNativeWebView.postMessage(JSON.stringify(obj));
    this.current_id++;
  },

  /**
   * Handle response from React Native
   */
  onAnswerReceived: function(type, response) {
    if (type === 'steem_keychain_response') {
      if (response && response.request_id !== undefined && response.request_id !== null) {
        if (this.requests[response.request_id]) {
          this.requests[response.request_id](response);
          delete this.requests[response.request_id];
        }
      }
    } else if (type === 'steem_keychain_handshake') {
      var cb = this.handshake_callback;
      this.handshake_callback = null;
      if (typeof cb === 'function') {
        cb();
      }
    }
  }
};

// Dispatch BOTH handshake events for compatibility with existing dApps
// Mobile-specific event
document.dispatchEvent(new CustomEvent('swHandshake_steem'));
// Extension-compatible event (so existing dApps work without changes)
window.dispatchEvent(new Event('steem_keychain_extension_handshake'));

`;
  return {script, nonce};
};

export const generateBridgeScript = (): string => {
  return generateBridgeScriptWithNonce().script;
};
