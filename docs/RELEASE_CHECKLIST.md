# Release Checklist

## Pre-Release

- [ ] All features for this release are merged to `main`
- [ ] `npm test` — all tests pass
- [ ] `npx tsc --noEmit` — zero TypeScript errors
- [ ] `npm run lint` — zero ESLint errors
- [ ] `npm audit --production` — no high/critical vulnerabilities
- [ ] CHANGELOG.md is updated with all changes
- [ ] Version is bumped in `package.json` and `app.json`
  - `npm version <major|minor|patch>`
  - Or run `./scripts/bump-version.sh X.Y.Z`
- [ ] `android.versionCode` is incremented in `app.json`
- [ ] All new strings are translated (check `src/locales/`)
- [ ] Manual smoke test on physical Android device:
  - [ ] App launches without crash
  - [ ] Login with PIN works
  - [ ] Wallet balances load correctly
  - [ ] Transfer flow completes (use testnet or small amount)
  - [ ] Browser loads a dApp
  - [ ] Deep link opens correct screen

## Build & Sign

- [ ] Build release APK: `cd android && ./gradlew assembleRelease`
- [ ] APK is signed with the release keystore
- [ ] APK size is reasonable (< 50 MB)
- [ ] Test the signed APK on a clean device (no dev tools)

## Release

- [ ] Create a Git tag: `git tag v<X.Y.Z> && git push origin v<X.Y.Z>`
- [ ] GitHub Release created with:
  - [ ] Release notes (copy from CHANGELOG.md)
  - [ ] Signed APK attached as asset
  - [ ] Mark as "Latest release"
- [ ] Google Play Store:
  - [ ] Upload signed AAB/APK to Play Console
  - [ ] Update "What's new" section
  - [ ] Set rollout percentage (start at 10%, increase over 48h)
  - [ ] Submit for review

## Post-Release

- [ ] Monitor crash reports for 48 hours
- [ ] Check GitHub Issues for user reports
- [ ] Verify the GitHub Release page is correct
- [ ] Announce on Steem (optional)
- [ ] Update version in `main` branch to next development version
