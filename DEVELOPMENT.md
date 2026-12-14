# Steem Keychain Mobile - Development Guide

## Prerequisites

Before running the app, ensure you have the following installed:

- **Node.js** (v20 or later recommended)
- **Xcode** (latest version for iOS development)
- **CocoaPods** (`sudo gem install cocoapods`)
- **Watchman** (`brew install watchman`)

---

## Quick Start (After Computer Restart)

When you restart your computer and want to run the app again, follow these steps:

### Step 1: Start the Development Server

```bash
cd steem-keychain-mobile
npx expo start
```

### Step 2: Run on iOS Device or Simulator

**Option A: Run on iOS Simulator**

```bash
npx expo run:ios
```

**Option B: Run on Physical iPhone Device**

```bash
npx expo run:ios --device
```

Then select your device from the list.

---

## Common Issues & Solutions

### Issue 1: "Metro bundler failed to start" or Port 8081 Already in Use

**Cause:** A previous Metro process is still running or another app is using port 8081.

**Solution:**

```bash
# Kill any process using port 8081
lsof -ti:8081 | xargs kill -9

# Then start the app again
npx expo start --clear
```

---

### Issue 2: "Unable to boot device" or Simulator Issues

**Cause:** Xcode simulators may be in a bad state after restart.

**Solution:**

```bash
# Reset all simulators
xcrun simctl shutdown all
xcrun simctl erase all

# Then run the app
npx expo run:ios
```

---

### Issue 3: Build Errors After Restart (CocoaPods/Native Issues)

**Cause:** Native dependencies may be out of sync.

**Solution:**

```bash
# Clean and reinstall iOS dependencies
cd ios
pod deintegrate
pod install
cd ..

# Run the app
npx expo run:ios
```

---

### Issue 4: "No bundle URL present" or White Screen

**Cause:** Metro bundler is not running or not connected.

**Solution:**

```bash
# Clear Metro cache and start fresh
npx expo start --clear
```

---

### Issue 5: Physical Device Not Detected

**Cause:** Device not trusted or not properly connected.

**Solution:**

1. Disconnect and reconnect your iPhone
2. On your iPhone, tap "Trust This Computer" when prompted
3. Ensure your Apple Developer account is signed in Xcode
4. Run:

```bash
npx expo run:ios --device
```

---

### Issue 6: Watchman Errors

**Cause:** Watchman (file watcher) may have stale state after restart.

**Solution:**

```bash
# Clear Watchman state
watchman watch-del-all

# Then start the app
npx expo start --clear
```

---

## Full Clean Rebuild (Nuclear Option)

If nothing else works, do a complete clean rebuild:

```bash
cd steem-keychain-mobile

# 1. Kill any running processes
lsof -ti:8081 | xargs kill -9 2>/dev/null

# 2. Clear Watchman
watchman watch-del-all

# 3. Remove caches and dependencies
rm -rf node_modules
rm -rf ios/Pods
rm -rf ios/build
rm -rf ~/Library/Developer/Xcode/DerivedData/SteemKeychain-*

# 4. Reinstall dependencies
npm install

# 5. Regenerate native projects (WARNING: See splash screen note below!)
npx expo prebuild --clean

# 6. Install iOS pods
cd ios && pod install && cd ..

# 7. Run the app
npx expo run:ios --device
```

---

## Splash Screen Configuration

### Current Setup

The splash screen is configured in `app.json`:

```json
{
  "splash": {
    "image": "./src/assets/images/splash.png",
    "resizeMode": "cover",
    "backgroundColor": "#0D1117"
  }
}
```

### Image Requirements

For best quality on all devices, your `splash.png` should be:

| Device Type             | Recommended Size               |
| ----------------------- | ------------------------------ |
| Universal (all devices) | **2732 x 2732** pixels         |
| iPhone Pro Max (@3x)    | **1290 x 2796** pixels minimum |
| Standard iPhone (@2x)   | **860 x 1864** pixels minimum  |

**Current image size:** 736 x 1456 pixels (too small for modern iPhones!)

### Updating the Splash Screen

1. Create a high-resolution splash image (recommended: 2732 x 2732 px)
2. Replace `src/assets/images/splash.png`
3. Regenerate native assets:

```bash
npx expo prebuild --clean
cd ios && pod install && cd ..
npx expo run:ios --device
```

### Important: Prebuild Regenerates Splash Assets

When you run `npx expo prebuild --clean`, it regenerates the iOS splash screen assets in:

- `ios/SteemKeychain/Images.xcassets/SplashScreenLogo.imageset/`

The generated images are:

- `image.png` (1x scale)
- `image@2x.png` (2x scale)
- `image@3x.png` (3x scale)

If your source image is too small, all these will be pixelated.

---

## Recommended Daily Development Workflow

### Starting Your Day

```bash
cd steem-keychain-mobile

# Start Metro bundler
npx expo start

# In another terminal (or press 'i' in the first terminal)
# For simulator:
# Press 'i' in the Metro terminal

# For physical device:
npx expo run:ios --device
```

### If You Encounter Issues

Try these in order (stop when it works):

1. **Reload the app:** Press `r` in Metro terminal
2. **Clear cache:** `npx expo start --clear`
3. **Rebuild:** `npx expo run:ios --device`
4. **Clean rebuild:** See "Full Clean Rebuild" section above

---

## What to Commit to Git

### Files You SHOULD Commit

These files are essential and should be in version control:

| File/Folder                                   | Why                        |
| --------------------------------------------- | -------------------------- |
| `app.json` & `app.config.js`                  | Core Expo configuration    |
| `ios/Podfile`                                 | CocoaPods dependencies     |
| `ios/Podfile.lock`                            | Locked pod versions        |
| `ios/SteemKeychain.xcodeproj/project.pbxproj` | Xcode project settings     |
| `ios/SteemKeychain/*.swift`                   | Swift source files         |
| `ios/SteemKeychain/Images.xcassets/`          | App icons, splash screen   |
| `ios/SteemKeychain/SplashScreen.storyboard`   | Splash screen layout       |
| `scripts/build-bridge.js`                     | Deterministic bridge build |
| `src/**`                                      | All source code            |
| `package.json` & `package-lock.json`          | Dependencies               |

### Files You Should NOT Commit (in .gitignore)

| File/Folder                              | Why                                       |
| ---------------------------------------- | ----------------------------------------- |
| `node_modules/`                          | Dependencies (reinstall with npm install) |
| `ios/Pods/`                              | CocoaPods (reinstall with pod install)    |
| `ios/build/`                             | Build output                              |
| `ios/*.xcuserdata`                       | Local Xcode user settings                 |
| `~/Library/Developer/Xcode/DerivedData/` | Xcode build cache                         |
| `.expo/`                                 | Expo cache                                |

### Understanding Prebuild Changes

When you run `npx expo prebuild --clean`, it regenerates:

1. **iOS project structure** in `ios/SteemKeychain/`
2. **Xcode project file** at `ios/SteemKeychain.xcodeproj/project.pbxproj`
3. **Splash screen assets** in `ios/SteemKeychain/Images.xcassets/`
4. **Native configuration mappings** derived from `app.json` / `app.config.js`

**The project.pbxproj changes you see are normal!** They include:

- Internal Xcode UUIDs (change each prebuild)
- Build phase references
- File references

These changes are **safe to commit** - they're just Xcode's way of tracking project structure.

### Recommended Git Workflow

```bash
# After making changes and running prebuild
git add .
git status  # Review the changes

# Key files to look for:
# - Modified: ios/Podfile.lock (new dependencies)
# - Modified: ios/SteemKeychain.xcodeproj/project.pbxproj (Xcode structure)
# - Modified: package.json / package-lock.json (npm dependencies)

git commit -m "feat: add keyboard handling with react-native-keyboard-controller"
git push
```

---

## Device-Specific Notes

### iPhone Physical Device Requirements

1. **Apple Developer Account:** Must be signed into Xcode
2. **Device Registration:** Your device must be registered with your Apple Developer account
3. **Code Signing:** Xcode handles this automatically in Debug mode
4. **Trust:** Device must trust your computer

### Supported iOS Version

Minimum iOS deployment target: **15.1** (configured in `app.json`)

---

## Troubleshooting Commands Cheat Sheet

```bash
# Check if Metro is running
lsof -i:8081

# Kill Metro
lsof -ti:8081 | xargs kill -9

# List connected iOS devices
xcrun xctrace list devices 2>&1 | grep -i iphone

# Check Xcode command line tools
xcode-select -p

# Clear npm cache
npm cache clean --force

# Clear Watchman
watchman watch-del-all

# Reset iOS simulators
xcrun simctl shutdown all

# View build logs
npx expo run:ios --verbose
```

---

## Project Structure

```
steem-keychain-mobile/
├── app.json              # Base Expo configuration (splash, icons, schemes)
├── app.config.js         # Environment-aware Expo config extension
├── scripts/
│   └── build-bridge.js   # Deterministic bridge HTML generator
├── android/              # Native Android project
├── ios/                  # Native iOS project
│   ├── Podfile           # CocoaPods dependencies
│   └── SteemKeychain/    # Xcode project files
└── src/
    ├── SteemApp.tsx      # Root app component & security gate
    ├── config/           # Endpoints & feature flags
    ├── features/         # Feature modules (accounts, auth, browser, governance, wallet, ...)
    ├── navigators/       # Navigation stacks
    ├── services/         # Crypto, storage, Steem RPC/SDS, notifications, logging
    ├── shared/           # Reusable UI primitives, hooks, context, WebView bridge
    ├── store/            # Redux store & persist transforms
    └── utils/            # Key validation, URI parsing, authority, audit utilities
```

---

## Getting Help

If you encounter persistent issues:

1. Check the [Expo documentation](https://docs.expo.dev/)
2. Search [React Native issues](https://github.com/facebook/react-native/issues)
3. Check the terminal output for specific error messages
4. Try the "Full Clean Rebuild" as a last resort
