/**
 * Deterministic build script for the WebView cryptographic bridge (`src/shared/components/bridge/html.ts`).
 *
 * Bundles `@steemit/steem-js` memo encryption/decryption and secp256k1 buffer signing
 * primitives via Browserify + UglifyJS so third-party auditors can reproducibly verify
 * the inline bridge HTML from package sources.
 *
 * Usage: npm run build:bridge
 */

const fs = require('fs');
const path = require('path');
const browserify = require('browserify');
const UglifyJS = require('uglify-js');

const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'src/shared/components/bridge/html.ts');
const ENTRY_FILE = path.join(__dirname, '.bridge-entry.tmp.js');

const entrySource = `'use strict';
var memo = require('@steemit/steem-js/lib/auth/memo');
var ecc = require('@steemit/steem-js/lib/auth/ecc');
var BufferImpl = require('buffer').Buffer;

function parseSignBufferInput(message) {
  if (typeof message !== 'string') {
    return BufferImpl.from(String(message), 'utf8');
  }
  if (message.charAt(0) === '{') {
    try {
      var parsed = JSON.parse(message);
      if (
        parsed !== null &&
        typeof parsed === 'object' &&
        parsed.type === 'Buffer' &&
        Array.isArray(parsed.data)
      ) {
        return BufferImpl.from(parsed.data);
      }
    } catch (_err) {
      // Fallback to raw UTF-8 string when payload merely starts with '{'
    }
  }
  return BufferImpl.from(message, 'utf8');
}

window.decodeMemo = function decodeMemo(privateKey, encryptedMemo) {
  return memo.decode(privateKey, encryptedMemo);
};

window.encodeMemo = function encodeMemo(privateKey, publicKey, message) {
  return memo.encode(privateKey, publicKey, message);
};

window.signBuffer = function signBuffer(message, privateKey) {
  var buf = parseSignBufferInput(message);
  return ecc.Signature.signBuffer(buf, privateKey).toHex();
};
`;

function buildBridgeHtml() {
  fs.writeFileSync(ENTRY_FILE, entrySource, 'utf8');

  const bundler = browserify(ENTRY_FILE, {
    basedir: ROOT_DIR,
    debug: false,
  });

  bundler.bundle((bundleErr, bundleBuffer) => {
    try {
      if (fs.existsSync(ENTRY_FILE)) {
        fs.unlinkSync(ENTRY_FILE);
      }
    } catch (_cleanupErr) {
      // Ignore temporary entry cleanup failure
    }

    if (bundleErr) {
      console.error('[build-bridge] Browserify bundling failed:', bundleErr);
      process.exit(1);
    }

    const minified = UglifyJS.minify(bundleBuffer.toString('utf8'), {
      compress: {
        drop_debugger: true,
        passes: 2,
      },
      mangle: true,
      output: {
        comments: false,
        ascii_only: true,
      },
    });

    if (minified.error) {
      console.error('[build-bridge] UglifyJS minification failed:', minified.error);
      process.exit(1);
    }

    const safeScript = minified.code.replace(/<\/script>/gi, '<\\/script>');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Steem Keychain Bridge</title></head><body><script>${safeScript}</script></body></html>`;
    const tsOutput = [
      '// GENERATED FILE — DO NOT EDIT MANUALLY.',
      '// Run `npm run build:bridge` to regenerate deterministically from `@steemit/steem-js`.',
      `const bridgeHtml = ${JSON.stringify(html)};`,
      'export default bridgeHtml;',
      '',
    ].join('\n');

    fs.writeFileSync(OUTPUT_PATH, tsOutput, 'utf8');
    console.log(
      `[build-bridge] Generated ${path.relative(ROOT_DIR, OUTPUT_PATH)} (${Buffer.byteLength(tsOutput, 'utf8')} bytes)`,
    );
  });
}

buildBridgeHtml();
