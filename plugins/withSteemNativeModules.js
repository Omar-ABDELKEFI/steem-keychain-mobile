/**
 * Expo Config Plugin: withSteemNativeModules
 *
 * Ensures Steem Keychain's custom Android native modules (IntegrityCheck & SteemCrypto)
 * are preserved across `npx expo prebuild --clean` regenerations:
 *   1. Copies the native Java module and ReactPackage sources into the target Android package.
 *   2. Registers IntegrityCheckPackage and SteemCryptoPackage inside MainApplication.
 */

const fs = require('fs');
const path = require('path');
const {withDangerousMod, withMainApplication} = require('expo/config-plugins');

const DEFAULT_ANDROID_PACKAGE = 'tech.steemhub.keychain';
const PACKAGE_NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*(\.[a-zA-Z_][a-zA-Z0-9_]*)*$/;

const NATIVE_JAVA_FILES = [
  'IntegrityCheckModule.java',
  'IntegrityCheckPackage.java',
  'SteemCryptoModule.java',
  'SteemCryptoPackage.java',
];

const PACKAGE_CLASSES = ['IntegrityCheckPackage', 'SteemCryptoPackage'];

/**
 * Validate and convert an Android package name into a relative path.
 */
function resolvePackageInfo(androidPackage) {
  const pkg = androidPackage || DEFAULT_ANDROID_PACKAGE;
  if (!PACKAGE_NAME_RE.test(pkg)) {
    throw new Error(`[withSteemNativeModules] Invalid Android package name: "${String(pkg)}"`);
  }
  return {
    packageName: pkg,
    packagePath: pkg.split('.').join(path.sep),
  };
}

/**
 * Rewrite Java source package declaration if an app fork overrides config.android.package.
 */
function adaptJavaSourceForPackage(source, packageName) {
  return source.replace(/^package\s+[a-zA-Z0-9_.]+;/m, `package ${packageName};`);
}

/**
 * Idempotently register custom ReactPackages in MainApplication.kt or MainApplication.java.
 */
function patchMainApplicationSource(contents, language) {
  let updated = contents;

  if (language === 'kt') {
    const anchorRe = /(PackageList\(this\)\.packages\.apply\s*\{)/;
    const match = updated.match(anchorRe);
    if (!match) {
      throw new Error(
        '[withSteemNativeModules] Could not find "PackageList(this).packages.apply {" in MainApplication.kt',
      );
    }

    const missingAdditions = PACKAGE_CLASSES.filter(
      pkgClass => !new RegExp(`\\badd\\(\\s*${pkgClass}\\s*\\(`).test(updated),
    ).map(pkgClass => `              add(${pkgClass}())`);

    if (missingAdditions.length > 0) {
      updated = updated.replace(anchorRe, `$1\n${missingAdditions.join('\n')}`);
    }
    return updated;
  }

  if (language === 'java') {
    const anchorRe =
      /(List<ReactPackage>\s+packages\s*=\s*new\s+PackageList\(this\)\.getPackages\(\)\s*;)/;
    const match = updated.match(anchorRe);
    if (!match) {
      throw new Error(
        '[withSteemNativeModules] Could not find PackageList in MainApplication.java',
      );
    }

    const missingAdditions = PACKAGE_CLASSES.filter(
      pkgClass => !new RegExp(`new\\s+${pkgClass}\\s*\\(`).test(updated),
    ).map(pkgClass => `      packages.add(new ${pkgClass}());`);

    if (missingAdditions.length > 0) {
      updated = updated.replace(anchorRe, `$1\n${missingAdditions.join('\n')}`);
    }
    return updated;
  }

  throw new Error(
    `[withSteemNativeModules] Unsupported MainApplication language: ${String(language)}`,
  );
}

const withSteemNativeModules = config => {
  const {packageName, packagePath} = resolvePackageInfo(config.android && config.android.package);

  config = withDangerousMod(config, [
    'android',
    async modConfig => {
      const sourceDir = path.join(__dirname, 'android', 'steemkeychain');
      const targetDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        packagePath,
      );

      fs.mkdirSync(targetDir, {recursive: true});

      for (const fileName of NATIVE_JAVA_FILES) {
        const srcFile = path.join(sourceDir, fileName);
        if (!fs.existsSync(srcFile)) {
          throw new Error(`[withSteemNativeModules] Missing native source file: ${srcFile}`);
        }
        const rawSource = fs.readFileSync(srcFile, 'utf8');
        const targetSource = adaptJavaSourceForPackage(rawSource, packageName);
        const destFile = path.join(targetDir, fileName);
        fs.writeFileSync(destFile, targetSource, 'utf8');
      }

      return modConfig;
    },
  ]);

  config = withMainApplication(config, modConfig => {
    modConfig.modResults.contents = patchMainApplicationSource(
      modConfig.modResults.contents,
      modConfig.modResults.language,
    );
    return modConfig;
  });

  return config;
};

module.exports = withSteemNativeModules;
module.exports.adaptJavaSourceForPackage = adaptJavaSourceForPackage;
module.exports.patchMainApplicationSource = patchMainApplicationSource;
module.exports.resolvePackageInfo = resolvePackageInfo;
module.exports.NATIVE_JAVA_FILES = NATIVE_JAVA_FILES;
