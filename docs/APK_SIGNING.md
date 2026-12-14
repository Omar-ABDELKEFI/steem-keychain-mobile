# APK Signing Guide

## ⚠️ CRITICAL: NEVER commit keystore files to Git

## Generate a Release Keystore

```bash
keytool -genkeypair \
  -v \
  -storetype PKCS12 \
  -keystore steem-keychain-release.keystore \
  -alias steem-keychain \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -dname "CN=Steem Keychain,OU=Mobile,O=Steem Keychain Team,L=,S=,C="
```

**Store the keystore password securely.** Do NOT write it down in any file
that could be committed.

## CI Secrets Configuration

Add these secrets in **GitHub → Settings → Secrets → Actions**:

| Secret Name                   | Description                          |
| ----------------------------- | ------------------------------------ |
| `MYAPP_UPLOAD_KEYSTORE_B64`   | Base64-encoded release keystore file |
| `MYAPP_UPLOAD_STORE_PASSWORD` | Keystore password                    |
| `MYAPP_UPLOAD_KEY_ALIAS`      | Key alias (e.g., `steem-keychain`)   |
| `MYAPP_UPLOAD_KEY_PASSWORD`   | Key password                         |

### Encode keystore for CI

```bash
base64 -i steem-keychain-release.keystore -o keystore-base64.txt
# Copy contents of keystore-base64.txt to MYAPP_UPLOAD_KEYSTORE_B64 secret
# Then DELETE keystore-base64.txt
rm keystore-base64.txt
```

## Gradle Signing Config

`android/app/build.gradle` already configures `signingConfigs.release` using Gradle properties:

```groovy
android {
    signingConfigs {
        release {
            if (project.hasProperty('MYAPP_UPLOAD_STORE_FILE')) {
                storeFile file(MYAPP_UPLOAD_STORE_FILE)
                storePassword MYAPP_UPLOAD_STORE_PASSWORD
                keyAlias MYAPP_UPLOAD_KEY_ALIAS
                keyPassword MYAPP_UPLOAD_KEY_PASSWORD
            }
        }
    }

    buildTypes {
        release {
            signingConfig signingConfigs.release
            shrinkResources true
            minifyEnabled true
            proguardFiles getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro"
        }
    }
}
```

## CI Build Step

```yaml
- name: Decode keystore
  run: echo "${{ secrets.MYAPP_UPLOAD_KEYSTORE_B64 }}" | base64 -d > android/app/steem-keychain-release.keystore

- name: Build Release APK
  run: |
    cd android && ./gradlew assembleRelease \
      -PMYAPP_UPLOAD_STORE_FILE=steem-keychain-release.keystore \
      -PMYAPP_UPLOAD_STORE_PASSWORD="${{ secrets.MYAPP_UPLOAD_STORE_PASSWORD }}" \
      -PMYAPP_UPLOAD_KEY_ALIAS="${{ secrets.MYAPP_UPLOAD_KEY_ALIAS }}" \
      -PMYAPP_UPLOAD_KEY_PASSWORD="${{ secrets.MYAPP_UPLOAD_KEY_PASSWORD }}"

- name: Clean up keystore
  if: always()
  run: rm -f android/app/steem-keychain-release.keystore
```

## Verification

- [ ] Keystore file is NOT in `.git` history (`git log --all -- '*.keystore'` returns empty)
- [ ] `.gitignore` includes `*.keystore`, `*.jks`, `*.p12`
- [ ] ProGuard/R8 is enabled for release builds
- [ ] Keystore is cleaned up after CI build (`if: always()`)
