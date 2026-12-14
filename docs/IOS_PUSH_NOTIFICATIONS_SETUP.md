# iOS Push Notifications Setup Guide

## The Error You're Seeing

```
[Error: no valid "aps-environment" entitlement string found for application]
```

This error occurs because **push notifications require a development or production build** - they don't work in Expo Go.

---

## Why Push Notifications Don't Work in Expo Go

Expo Go is a generic app that can run any Expo project. However, it **cannot** support push notifications because:

1. **Entitlements are missing** - Each app needs its own `aps-environment` entitlement
2. **Bundle ID mismatch** - Expo Go uses its own bundle ID, not your app's
3. **Provisioning profiles** - Push notifications require app-specific profiles from Apple

---

## Solution: Create a Development Build

### Step 1: Configure app.json (✅ Already Done)

Your `app.json` now includes:

```json
{
  "ios": {
    "entitlements": {
      "aps-environment": "development"
    }
  }
}
```

### Step 2: Configure Apple Developer Account

#### A. Enable Push Notifications Capability

1. Go to [Apple Developer Portal](https://developer.apple.com/account)
2. Navigate to **Certificates, Identifiers & Profiles**
3. Select your app's **Identifier** (`tech.steemhub.keychain`)
4. Check the **Push Notifications** capability
5. Click **Save**

#### B. Create Push Notification Keys (Recommended)

1. In Apple Developer Portal, go to **Keys**
2. Click **+** to create a new key
3. Name it "Steem Keychain Push Notifications"
4. Check **Apple Push Notifications service (APNs)**
5. Click **Continue** → **Register**
6. **Download the .p8 file** (you can only download it once!)
7. Note the **Key ID** and **Team ID**

### Step 3: Configure EAS Build

Add to your `eas.json`:

```json
{
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "ios": {
        "simulator": false,
        "bundleIdentifier": "tech.steemhub.keychain"
      }
    },
    "preview": {
      "distribution": "internal",
      "ios": {
        "simulator": false
      }
    },
    "production": {
      "ios": {
        "bundleIdentifier": "tech.steemhub.keychain"
      }
    }
  },
  "submit": {
    "production": {}
  }
}
```

### Step 4: Add Push Notification Credentials to EAS

```bash
# Option 1: Upload .p8 key file (Recommended)
eas credentials

# Select iOS
# Select "Push Notifications: Apple Push Notifications service key"
# Upload your .p8 file
# Enter Key ID and Team ID
```

OR

```bash
# Option 2: Let EAS generate credentials automatically
eas build --profile development --platform ios
# EAS will prompt you to create credentials
```

### Step 5: Build Development Build

```bash
# Build for iOS device (not simulator)
eas build --profile development --platform ios

# This will:
# 1. Create a development build with push notification entitlements
# 2. Sign it with your Apple Developer account
# 3. Generate an installable .ipa file
```

### Step 6: Install Development Build

After the build completes:

```bash
# Download and install via EAS CLI
eas build:run -p ios

# OR download from build page and install via Apple Configurator 2
# OR install via TestFlight (if using internal distribution)
```

---

## Testing Push Notifications

### 1. Run Your Backend Server

```bash
cd <path-to-notification-server>
npm start
```

### 2. Update Environment Variable

In `.env.development`:

```env
EXPO_PUBLIC_NOTIFICATION_SERVER_URL=http://<your-local-ip>:3000
```

Replace `<your-local-ip>` with your computer's local IP address.

### 3. Launch Development Build

Open the development build app (NOT Expo Go) on your iPhone.

### 4. Register for Notifications

The app should now successfully:

- Request notification permissions
- Get an Expo push token
- Register with your backend server

### 5. Send Test Notification

```bash
curl -X POST http://localhost:3000/api/test-notification \
  -H "Content-Type: application/json" \
  -d '{
    "username": "your-steem-account",
    "title": "Test Notification",
    "body": "Push notifications are working!"
  }'
```

---

## Troubleshooting

### Error: "No push token available"

**Cause:** Running in Expo Go
**Solution:** Build and install a development build

### Error: "aps-environment not found"

**Cause:** Missing iOS entitlements
**Solution:** ✅ Already fixed in app.json

### Error: "Push notifications not authorized"

**Cause:** User denied permissions
**Solution:** Go to Settings → Steem Keychain → Notifications → Enable

### Error: "getExpoPushTokenAsync failed"

**Cause:** Missing Apple Push Notification credentials
**Solution:** Run `eas credentials` and upload .p8 key

### Notifications not received

**Possible causes:**

1. Backend server not running
2. Wrong backend URL in .env.development
3. Token registration failed (check backend logs)
4. Firewall blocking requests

**Check backend logs:**

```bash
# Backend should log:
# POST /api/register 200
# Registered token for user: your-account
```

---

## Production Deployment

### 1. Change aps-environment to production

In `app.json`:

```json
{
  "ios": {
    "entitlements": {
      "aps-environment": "production"
    }
  }
}
```

### 2. Build Production Build

```bash
eas build --profile production --platform ios
```

### 3. Deploy Backend Notification Service

```bash
# Backend must be publicly accessible
# Update .env.production:
EXPO_PUBLIC_NOTIFICATION_SERVER_URL=https://notifications.example.com
```

### 4. Submit to App Store

```bash
eas submit --platform ios
```

---

## Summary

**Current Status:**

- ✅ iOS entitlements added to app.json
- ✅ Better error messages in PushNotificationService
- ✅ Backend server running and ready

**Next Steps:**

1. Create Apple Push Notification key (.p8)
2. Upload credentials to EAS: `eas credentials`
3. Build development build: `eas build --profile development --platform ios`
4. Install on physical device
5. Test notifications

**Remember:**

- Push notifications **DO NOT** work in Expo Go
- You **MUST** use a development or production build
- iOS **REQUIRES** push notification keys from Apple Developer account
