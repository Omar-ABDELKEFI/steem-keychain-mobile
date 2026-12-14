import fs from 'fs';
import path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS Expo config plugin under test
const plugin = require('../../../plugins/withSteemNativeModules') as {
  adaptJavaSourceForPackage: (source: string, packageName: string) => string;
  patchMainApplicationSource: (contents: string, language: 'kt' | 'java') => string;
  resolvePackageInfo: (androidPackage?: string) => {
    packageName: string;
    packagePath: string;
  };
  NATIVE_JAVA_FILES: string[];
};

const ROOT = path.resolve(__dirname, '../../..');

describe('withSteemNativeModules Expo config plugin', () => {
  it('validates package names and prevents path traversal', () => {
    expect(plugin.resolvePackageInfo(undefined)).toEqual({
      packageName: 'tech.steemhub.keychain',
      packagePath: path.join('tech', 'steemhub', 'keychain'),
    });
    expect(plugin.resolvePackageInfo('com.example.fork')).toEqual({
      packageName: 'com.example.fork',
      packagePath: path.join('com', 'example', 'fork'),
    });
    expect(() => plugin.resolvePackageInfo('../evil')).toThrow();
    expect(() => plugin.resolvePackageInfo('com.bad-pkg')).toThrow();
  });

  it('keeps canonical native Java files synchronized with android/app/src', () => {
    const pluginSrcDir = path.join(ROOT, 'plugins', 'android', 'steemkeychain');
    const androidSrcDir = path.join(
      ROOT,
      'android',
      'app',
      'src',
      'main',
      'java',
      'tech',
      'steemhub',
      'keychain',
    );

    for (const fileName of plugin.NATIVE_JAVA_FILES) {
      const pluginFile = fs.readFileSync(path.join(pluginSrcDir, fileName), 'utf8');
      const androidFile = fs.readFileSync(path.join(androidSrcDir, fileName), 'utf8');
      expect(pluginFile).toBe(androidFile);
    }
  });

  it('adapts Java package declarations cleanly for forks', () => {
    const sample = 'package tech.steemhub.keychain;\n\npublic class SteemCryptoPackage {}';
    const adapted = plugin.adaptJavaSourceForPackage(sample, 'org.steem.wallet');
    expect(adapted.startsWith('package org.steem.wallet;')).toBe(true);
  });

  it('patches MainApplication.kt cleanly and idempotently', () => {
    const cleanKotlin = `
      override fun getPackages(): List<ReactPackage> =
          PackageList(this).packages.apply {
            // Packages that cannot be autolinked yet can be added manually here
          }
    `;

    const firstPass = plugin.patchMainApplicationSource(cleanKotlin, 'kt');
    expect(firstPass).toContain('add(IntegrityCheckPackage())');
    expect(firstPass).toContain('add(SteemCryptoPackage())');

    const secondPass = plugin.patchMainApplicationSource(firstPass, 'kt');
    expect(secondPass).toBe(firstPass);
  });

  it('patches MainApplication.java idempotently and fails loudly when anchor is missing', () => {
    const cleanJava = `
      @Override
      protected List<ReactPackage> getPackages() {
        List<ReactPackage> packages = new PackageList(this).getPackages();
        return packages;
      }
    `;

    const patched = plugin.patchMainApplicationSource(cleanJava, 'java');
    expect(patched).toContain('packages.add(new IntegrityCheckPackage());');
    expect(patched).toContain('packages.add(new SteemCryptoPackage());');
    expect(plugin.patchMainApplicationSource(patched, 'java')).toBe(patched);

    expect(() => plugin.patchMainApplicationSource('class Broken {}', 'kt')).toThrow();
  });
});
