/**
 * Fast RFC 8018 PBKDF2-HMAC-SHA256 Key Derivation
 *
 * Dual-path implementation preserving 100% bit-for-bit compatibility with standard
 * PBKDF2-HMAC-SHA256 while avoiding CryptoJS WordArray/HMAC object allocation thrashing:
 * 1. Native Android hardware-backed PBKDF2WithHmacSHA256 (off JS thread) when available.
 * 2. Allocation-free pure-JS RFC 2104 ipad/opad SHA-256 midstate engine over typed arrays,
 *    with optional event-loop yielding for async calls so animations stay responsive.
 *
 * All temporary key buffers are explicitly zeroized in finally blocks.
 */

import {NativeModules} from 'react-native';

/* eslint-disable security/detect-object-injection -- Integer indices into fixed-length local typed arrays only */

interface SteemCryptoNativeModule {
  pbkdf2Sha256?: (
    password: string,
    saltHex: string,
    iterations: number,
    keyLenBytes: number,
  ) => Promise<string>;
}

const SHA256_K = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const SHA256_H0 = new Int32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

const DEFAULT_YIELD_INTERVAL = 2500;

export const utf8ToBytes = (str: string): Uint8Array => {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c < 0x80) {
      bytes.push(c);
    } else if (c < 0x800) {
      bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const c2 = str.charCodeAt(++i);
      const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
      bytes.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f),
      );
    } else {
      bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
  }
  return new Uint8Array(bytes);
};

export const hexToBytes = (hex: string): Uint8Array => {
  const len = Math.floor(hex.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
};

export const bytesToHex = (bytes: Uint8Array): string => {
  let out = '';
  for (const byte of bytes) {
    out += byte.toString(16).padStart(2, '0');
  }
  return out;
};

const sha256Compress = (state: Int32Array, blockWords: Int32Array, wScratch: Int32Array): void => {
  let a = state[0];
  let b = state[1];
  let c = state[2];
  let d = state[3];
  let e = state[4];
  let f = state[5];
  let g = state[6];
  let h = state[7];

  for (let i = 0; i < 16; i++) {
    wScratch[i] = blockWords[i];
  }
  for (let i = 16; i < 64; i++) {
    const w15 = wScratch[i - 15];
    const w2 = wScratch[i - 2];
    const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
    const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
    wScratch[i] = (wScratch[i - 16] + s0 + wScratch[i - 7] + s1) | 0;
  }

  for (let i = 0; i < 64; i++) {
    const s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const ch = (e & f) ^ (~e & g);
    const temp1 = (h + s1 + ch + SHA256_K[i] + wScratch[i]) | 0;
    const s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const maj = (a & b) ^ (a & c) ^ (b & c);
    const temp2 = (s0 + maj) | 0;

    h = g;
    g = f;
    f = e;
    e = (d + temp1) | 0;
    d = c;
    c = b;
    b = a;
    a = (temp1 + temp2) | 0;
  }

  state[0] = (state[0] + a) | 0;
  state[1] = (state[1] + b) | 0;
  state[2] = (state[2] + c) | 0;
  state[3] = (state[3] + d) | 0;
  state[4] = (state[4] + e) | 0;
  state[5] = (state[5] + f) | 0;
  state[6] = (state[6] + g) | 0;
  state[7] = (state[7] + h) | 0;
};

const sha256HashBytes = (bytes: Uint8Array, wScratch: Int32Array): Uint8Array => {
  const state = new Int32Array(SHA256_H0);
  const totalLen = bytes.length;
  const paddedLen = ((totalLen + 9 + 63) >> 6) << 6;
  const padded = new Uint8Array(paddedLen);
  const words = new Int32Array(16);

  try {
    padded.set(bytes);
    padded[totalLen] = 0x80;
    const bitLen = totalLen * 8;
    padded[paddedLen - 4] = (bitLen >>> 24) & 0xff;
    padded[paddedLen - 3] = (bitLen >>> 16) & 0xff;
    padded[paddedLen - 2] = (bitLen >>> 8) & 0xff;
    padded[paddedLen - 1] = bitLen & 0xff;

    for (let off = 0; off < paddedLen; off += 64) {
      for (let i = 0; i < 16; i++) {
        const b = off + i * 4;
        words[i] = (padded[b] << 24) | (padded[b + 1] << 16) | (padded[b + 2] << 8) | padded[b + 3];
      }
      sha256Compress(state, words, wScratch);
    }

    const out = new Uint8Array(32);
    for (let i = 0; i < 8; i++) {
      out[i * 4] = (state[i] >>> 24) & 0xff;
      out[i * 4 + 1] = (state[i] >>> 16) & 0xff;
      out[i * 4 + 2] = (state[i] >>> 8) & 0xff;
      out[i * 4 + 3] = state[i] & 0xff;
    }
    return out;
  } finally {
    state.fill(0);
    padded.fill(0);
    words.fill(0);
  }
};

interface Pbkdf2Context {
  ipadState: Int32Array;
  opadState: Int32Array;
  wScratch: Int32Array;
  workBlock: Int32Array;
  curState: Int32Array;
  innerWords: Int32Array;
  tally: Int32Array;
  msg1Buf: Uint8Array;
  saltLen: number;
  padded1Len: number;
  blocksNeeded: number;
  dk: Uint8Array;
  cleanup: () => void;
}

const createPbkdf2Context = (
  password: string,
  saltBytes: Uint8Array,
  keyLenBytes: number,
): Pbkdf2Context => {
  const wScratch = new Int32Array(64);
  const rawPassBytes = utf8ToBytes(password);
  const keyBytes =
    rawPassBytes.length > 64 ? sha256HashBytes(rawPassBytes, wScratch) : rawPassBytes;
  if (keyBytes !== rawPassBytes) {
    rawPassBytes.fill(0);
  }

  const kPadded = new Uint8Array(64);
  const ipadBlock = new Int32Array(16);
  const opadBlock = new Int32Array(16);
  const ipadState = new Int32Array(SHA256_H0);
  const opadState = new Int32Array(SHA256_H0);

  kPadded.set(keyBytes);
  keyBytes.fill(0);

  for (let i = 0; i < 16; i++) {
    const w =
      (kPadded[i * 4] << 24) |
      (kPadded[i * 4 + 1] << 16) |
      (kPadded[i * 4 + 2] << 8) |
      kPadded[i * 4 + 3];
    ipadBlock[i] = w ^ 0x36363636;
    opadBlock[i] = w ^ 0x5c5c5c5c;
  }
  kPadded.fill(0);

  sha256Compress(ipadState, ipadBlock, wScratch);
  sha256Compress(opadState, opadBlock, wScratch);
  ipadBlock.fill(0);
  opadBlock.fill(0);

  const blocksNeeded = Math.ceil(keyLenBytes / 32);
  const saltLen = saltBytes.length;
  const msg1Len = saltLen + 4;
  const padded1Len = ((msg1Len + 9 + 63) >> 6) << 6;
  const msg1Buf = new Uint8Array(padded1Len);
  msg1Buf.set(saltBytes);
  msg1Buf[msg1Len] = 0x80;
  const msg1BitLen = (64 + msg1Len) * 8;
  msg1Buf[padded1Len - 4] = (msg1BitLen >>> 24) & 0xff;
  msg1Buf[padded1Len - 3] = (msg1BitLen >>> 16) & 0xff;
  msg1Buf[padded1Len - 2] = (msg1BitLen >>> 8) & 0xff;
  msg1Buf[padded1Len - 1] = msg1BitLen & 0xff;

  const workBlock = new Int32Array(16);
  const curState = new Int32Array(8);
  const innerWords = new Int32Array(8);
  const tally = new Int32Array(8);
  const dk = new Uint8Array(blocksNeeded * 32);

  return {
    ipadState,
    opadState,
    wScratch,
    workBlock,
    curState,
    innerWords,
    tally,
    msg1Buf,
    saltLen,
    padded1Len,
    blocksNeeded,
    dk,
    cleanup: () => {
      ipadState.fill(0);
      opadState.fill(0);
      wScratch.fill(0);
      workBlock.fill(0);
      curState.fill(0);
      innerWords.fill(0);
      tally.fill(0);
      msg1Buf.fill(0);
      dk.fill(0);
    },
  };
};

const computeBlockInitial = (ctx: Pbkdf2Context, bIdx: number): void => {
  const {
    msg1Buf,
    saltLen,
    padded1Len,
    workBlock,
    curState,
    ipadState,
    opadState,
    wScratch,
    tally,
    innerWords,
  } = ctx;

  msg1Buf[saltLen] = (bIdx >>> 24) & 0xff;
  msg1Buf[saltLen + 1] = (bIdx >>> 16) & 0xff;
  msg1Buf[saltLen + 2] = (bIdx >>> 8) & 0xff;
  msg1Buf[saltLen + 3] = bIdx & 0xff;

  curState.set(ipadState);
  for (let off = 0; off < padded1Len; off += 64) {
    for (let i = 0; i < 16; i++) {
      const b = off + i * 4;
      workBlock[i] =
        (msg1Buf[b] << 24) | (msg1Buf[b + 1] << 16) | (msg1Buf[b + 2] << 8) | msg1Buf[b + 3];
    }
    sha256Compress(curState, workBlock, wScratch);
  }

  for (let i = 0; i < 8; i++) {
    workBlock[i] = curState[i];
  }
  workBlock[8] = 0x80000000 | 0;
  for (let i = 9; i < 15; i++) {
    workBlock[i] = 0;
  }
  workBlock[15] = 768; // (64 + 32) * 8 bits

  curState.set(opadState);
  sha256Compress(curState, workBlock, wScratch);

  tally.set(curState);
  innerWords.set(curState);
};

const runBlockRange = (ctx: Pbkdf2Context, count: number): void => {
  const {ipadState, opadState, wScratch, workBlock, curState, innerWords, tally} = ctx;
  const ip0 = ipadState[0];
  const ip1 = ipadState[1];
  const ip2 = ipadState[2];
  const ip3 = ipadState[3];
  const ip4 = ipadState[4];
  const ip5 = ipadState[5];
  const ip6 = ipadState[6];
  const ip7 = ipadState[7];
  const op0 = opadState[0];
  const op1 = opadState[1];
  const op2 = opadState[2];
  const op3 = opadState[3];
  const op4 = opadState[4];
  const op5 = opadState[5];
  const op6 = opadState[6];
  const op7 = opadState[7];

  for (let iter = 0; iter < count; iter++) {
    for (let i = 0; i < 8; i++) {
      workBlock[i] = innerWords[i];
    }
    workBlock[8] = 0x80000000 | 0;
    for (let i = 9; i < 15; i++) {
      workBlock[i] = 0;
    }
    workBlock[15] = 768;

    curState[0] = ip0;
    curState[1] = ip1;
    curState[2] = ip2;
    curState[3] = ip3;
    curState[4] = ip4;
    curState[5] = ip5;
    curState[6] = ip6;
    curState[7] = ip7;
    sha256Compress(curState, workBlock, wScratch);

    for (let i = 0; i < 8; i++) {
      workBlock[i] = curState[i];
    }
    workBlock[8] = 0x80000000 | 0;
    for (let i = 9; i < 15; i++) {
      workBlock[i] = 0;
    }
    workBlock[15] = 768;

    curState[0] = op0;
    curState[1] = op1;
    curState[2] = op2;
    curState[3] = op3;
    curState[4] = op4;
    curState[5] = op5;
    curState[6] = op6;
    curState[7] = op7;
    sha256Compress(curState, workBlock, wScratch);

    for (let i = 0; i < 8; i++) {
      const w = curState[i];
      innerWords[i] = w;
      tally[i] ^= w;
    }
  }
};

const writeBlockToDk = (ctx: Pbkdf2Context, bIdx: number): void => {
  const dkOff = (bIdx - 1) * 32;
  for (let i = 0; i < 8; i++) {
    const w = ctx.tally[i];
    ctx.dk[dkOff + i * 4] = (w >>> 24) & 0xff;
    ctx.dk[dkOff + i * 4 + 1] = (w >>> 16) & 0xff;
    ctx.dk[dkOff + i * 4 + 2] = (w >>> 8) & 0xff;
    ctx.dk[dkOff + i * 4 + 3] = w & 0xff;
  }
};

/**
 * Synchronous RFC 8018 PBKDF2-HMAC-SHA256 using zero-allocation typed arrays and precomputed midstates.
 */
export const pbkdf2Sha256Sync = (
  password: string,
  saltBytes: Uint8Array,
  iterations: number,
  keyLenBytes: number,
): Uint8Array => {
  if (keyLenBytes <= 0 || iterations <= 0) {
    return new Uint8Array(0);
  }
  const ctx = createPbkdf2Context(password, saltBytes, keyLenBytes);
  try {
    for (let bIdx = 1; bIdx <= ctx.blocksNeeded; bIdx++) {
      computeBlockInitial(ctx, bIdx);
      if (iterations > 1) {
        runBlockRange(ctx, iterations - 1);
      }
      writeBlockToDk(ctx, bIdx);
    }
    return ctx.dk.slice(0, keyLenBytes);
  } finally {
    ctx.cleanup();
  }
};

/**
 * Asynchronous RFC 8018 PBKDF2-HMAC-SHA256.
 * Uses native hardware-accelerated SteemCryptoModule when compiled into the binary,
 * otherwise runs the zero-allocation JS midstate engine yielding periodically to keep UI smooth.
 */
export const pbkdf2Sha256Async = async (
  password: string,
  saltBytes: Uint8Array,
  iterations: number,
  keyLenBytes: number,
  yieldInterval = DEFAULT_YIELD_INTERVAL,
): Promise<Uint8Array> => {
  if (keyLenBytes <= 0 || iterations <= 0) {
    return new Uint8Array(0);
  }

  const nativeCrypto = NativeModules.SteemCrypto as SteemCryptoNativeModule | undefined;
  if (typeof nativeCrypto?.pbkdf2Sha256 === 'function') {
    try {
      const hex = await nativeCrypto.pbkdf2Sha256(
        password,
        bytesToHex(saltBytes),
        iterations,
        keyLenBytes,
      );
      if (typeof hex === 'string' && hex.length === keyLenBytes * 2) {
        return hexToBytes(hex);
      }
    } catch {
      // Fall back transparently to pure-JS implementation if native module rejects
    }
  }

  const ctx = createPbkdf2Context(password, saltBytes, keyLenBytes);
  try {
    for (let bIdx = 1; bIdx <= ctx.blocksNeeded; bIdx++) {
      computeBlockInitial(ctx, bIdx);
      let remaining = iterations - 1;
      while (remaining > 0) {
        const chunk = Math.min(remaining, yieldInterval);
        runBlockRange(ctx, chunk);
        remaining -= chunk;
        if (remaining > 0) {
          await new Promise<void>(resolve => setTimeout(resolve, 0));
        }
      }
      writeBlockToDk(ctx, bIdx);
    }
    return ctx.dk.slice(0, keyLenBytes);
  } finally {
    ctx.cleanup();
  }
};
