#!/bin/bash
# scripts/bump-version.sh
# Usage: ./scripts/bump-version.sh 1.2.3
#
# Keeps package.json, app.json AND the committed native Gradle config in sync.
# (Play Console rejects an upload that reuses an existing versionCode.)

VERSION=$1
if [ -z "$VERSION" ]; then
  echo "Usage: ./scripts/bump-version.sh <version>"
  exit 1
fi

# Update package.json
npm version "$VERSION" --no-git-tag-version

VERSION="$VERSION" node <<'NODE'
const fs = require('fs');
const version = process.env.VERSION;

const appJson = JSON.parse(fs.readFileSync('app.json', 'utf8'));
appJson.expo.version = version;
// Auto-increment versionCode
appJson.expo.android.versionCode = (appJson.expo.android.versionCode || 0) + 1;
// Auto-increment buildNumber
const buildNum = parseInt(appJson.expo.ios.buildNumber || '0', 10) + 1;
appJson.expo.ios.buildNumber = String(buildNum);
fs.writeFileSync('app.json', JSON.stringify(appJson, null, 2) + '\n');

// Sync native Gradle config
const gradlePath = 'android/app/build.gradle';
let gradle = fs.readFileSync(gradlePath, 'utf8');
gradle = gradle
  .replace(/versionCode\s+\d+/, 'versionCode ' + appJson.expo.android.versionCode)
  .replace(/versionName\s+"[^"]*"/, 'versionName "' + version + '"');
fs.writeFileSync(gradlePath, gradle);
NODE

echo "✅ Version bumped to $VERSION"
echo "   package.json: $VERSION"
echo "   app.json expo.version: $VERSION"
echo "   android/app/build.gradle: synced (versionCode/versionName)"
