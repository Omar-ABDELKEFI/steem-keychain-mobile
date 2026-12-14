package tech.steemhub.keychain;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

import java.nio.charset.StandardCharsets;
import java.security.NoSuchAlgorithmException;
import java.security.spec.InvalidKeySpecException;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadFactory;

import javax.crypto.Mac;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Hardware-accelerated native cryptography module for PBKDF2-HMAC-SHA256.
 * Executes key derivation off the JS and Android Main UI threads using BoringSSL/Conscrypt
 * with an RFC 8018 HmacSHA256 fallback and explicit memory zeroization.
 */
public class SteemCryptoModule extends ReactContextBaseJavaModule {

    private static final ExecutorService CRYPTO_EXECUTOR = Executors.newFixedThreadPool(
        2,
        new ThreadFactory() {
            private int count = 0;

            @Override
            public Thread newThread(Runnable runnable) {
                Thread thread = new Thread(runnable, "steem-crypto-" + (++count));
                thread.setDaemon(true);
                return thread;
            }
        }
    );

    public SteemCryptoModule(ReactApplicationContext context) {
        super(context);
    }

    @Override
    public String getName() {
        return "SteemCrypto";
    }

    /**
     * Derive PBKDF2-HMAC-SHA256 key bytes off the JS thread and resolve lowercase hex.
     */
    @ReactMethod
    public void pbkdf2Sha256(
        final String password,
        final String saltHex,
        final int iterations,
        final int keyLenBytes,
        final Promise promise
    ) {
        if (password == null || saltHex == null || iterations <= 0 || keyLenBytes <= 0 || (saltHex.length() & 1) != 0) {
            promise.reject("INVALID_ARGS", "Invalid PBKDF2 arguments");
            return;
        }

        CRYPTO_EXECUTOR.execute(new Runnable() {
            @Override
            public void run() {
                byte[] salt = null;
                byte[] derived = null;
                try {
                    salt = hexToBytes(saltHex);
                    derived = derivePbkdf2Sha256(password, salt, iterations, keyLenBytes);
                    promise.resolve(bytesToHex(derived));
                } catch (Exception e) {
                    promise.reject("CRYPTO_ERROR", e.getMessage(), e);
                } finally {
                    if (salt != null) {
                        Arrays.fill(salt, (byte) 0);
                    }
                    if (derived != null) {
                        Arrays.fill(derived, (byte) 0);
                    }
                }
            }
        });
    }

    private static byte[] derivePbkdf2Sha256(
        String password,
        byte[] salt,
        int iterations,
        int keyLenBytes
    ) throws Exception {
        // Prefer BoringSSL native C loop for non-empty ASCII passwords (identical UTF-8 encoding everywhere).
        // Fall back to explicit UTF-8 JCE HmacSHA256 loop for empty/Unicode passwords or pre-API-26 devices.
        if (!password.isEmpty() && isAscii(password)) {
            char[] pwdChars = password.toCharArray();
            PBEKeySpec spec = null;
            try {
                SecretKeyFactory factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");
                spec = new PBEKeySpec(pwdChars, salt, iterations, keyLenBytes * 8);
                return factory.generateSecret(spec).getEncoded();
            } catch (NoSuchAlgorithmException | InvalidKeySpecException | IllegalArgumentException ignored) {
                // Fall back transparently to pure-Java JCE HmacSHA256 loop below.
            } finally {
                Arrays.fill(pwdChars, '\0');
                if (spec != null) {
                    spec.clearPassword();
                }
            }
        }

        return pbkdf2MacFallback(password, salt, iterations, keyLenBytes);
    }

    private static boolean isAscii(String s) {
        for (int i = 0; i < s.length(); i++) {
            if (s.charAt(i) > 0x7f) {
                return false;
            }
        }
        return true;
    }

    private static byte[] pbkdf2MacFallback(
        String password,
        byte[] salt,
        int iterations,
        int keyLenBytes
    ) throws Exception {
        byte[] pwdBytes = password.getBytes(StandardCharsets.UTF_8);
        // Java SecretKeySpec rejects 0-length keys; RFC 2104 pads [] and [0x00] identically to 64 zero bytes.
        byte[] normalizedKey = pwdBytes.length == 0 ? new byte[1] : pwdBytes;
        byte[] u = new byte[32];
        byte[] t = new byte[32];
        byte[] blockSuffix = new byte[salt.length + 4];
        byte[] dk = new byte[keyLenBytes];

        try {
            Mac hmac = Mac.getInstance("HmacSHA256");
            SecretKeySpec keySpec = new SecretKeySpec(normalizedKey, "HmacSHA256");
            hmac.init(keySpec);

            System.arraycopy(salt, 0, blockSuffix, 0, salt.length);
            int blocks = (keyLenBytes + 31) / 32;
            int outOffset = 0;

            for (int blockIndex = 1; blockIndex <= blocks; blockIndex++) {
                blockSuffix[salt.length] = (byte) (blockIndex >>> 24);
                blockSuffix[salt.length + 1] = (byte) (blockIndex >>> 16);
                blockSuffix[salt.length + 2] = (byte) (blockIndex >>> 8);
                blockSuffix[salt.length + 3] = (byte) blockIndex;

                hmac.update(blockSuffix);
                hmac.doFinal(u, 0);
                System.arraycopy(u, 0, t, 0, 32);

                for (int i = 1; i < iterations; i++) {
                    hmac.update(u);
                    hmac.doFinal(u, 0);
                    for (int k = 0; k < 32; k++) {
                        t[k] ^= u[k];
                    }
                }

                int copyLen = Math.min(32, keyLenBytes - outOffset);
                System.arraycopy(t, 0, dk, outOffset, copyLen);
                outOffset += copyLen;
            }
            return dk;
        } finally {
            Arrays.fill(pwdBytes, (byte) 0);
            Arrays.fill(normalizedKey, (byte) 0);
            Arrays.fill(u, (byte) 0);
            Arrays.fill(t, (byte) 0);
            Arrays.fill(blockSuffix, (byte) 0);
        }
    }

    private static byte[] hexToBytes(String hex) {
        int len = hex.length();
        byte[] out = new byte[len / 2];
        for (int i = 0; i < len; i += 2) {
            int hi = Character.digit(hex.charAt(i), 16);
            int lo = Character.digit(hex.charAt(i + 1), 16);
            if (hi < 0 || lo < 0) {
                throw new IllegalArgumentException("Invalid hex string");
            }
            out[i / 2] = (byte) ((hi << 4) + lo);
        }
        return out;
    }

    private static String bytesToHex(byte[] bytes) {
        char[] hexArray = "0123456789abcdef".toCharArray();
        char[] hexChars = new char[bytes.length * 2];
        for (int i = 0; i < bytes.length; i++) {
            int v = bytes[i] & 0xff;
            hexChars[i * 2] = hexArray[v >>> 4];
            hexChars[i * 2 + 1] = hexArray[v & 0x0f];
        }
        return new String(hexChars);
    }
}
