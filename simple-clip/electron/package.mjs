// Build Simple Clip.app for macOS.
//   node package.mjs arm64 x64          → dist/Simple Clip-darwin-<arch>/Simple Clip.app
//   node package.mjs arm64 x64 --dmg    → also a .dmg and .zip per arch (macOS only: uses hdiutil and ditto)
//
// On a Mac the app is hardened with Electron fuses and then ad-hoc signed (codesign -s -), so it can't be driven
// as a plain Node runtime, ignores NODE_OPTIONS / --inspect, and only loads its code from its own app.asar.
import { packager } from '@electron/packager';
import { flipFuses, FuseVersion, FuseV1Options } from '@electron/fuses';
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));
const AUDIO = ['mp3', 'wav', 'aif', 'aiff', 'aifc', 'flac', 'm4a', 'ogg', 'opus'];
const args = process.argv.slice(2);
const archs = args.filter(a => !a.startsWith('--'));
const wantDmg = args.includes('--dmg');
const onMac = process.platform === 'darwin';
if (!archs.length) archs.push(process.arch === 'arm64' ? 'arm64' : 'x64');

for (const arch of archs) {
  const [dir] = await packager({
    dir: '.', out: 'dist', platform: 'darwin', arch, overwrite: true, prune: true,
    asar: true,
    name: 'Simple Clip', executableName: 'Simple Clip', appBundleId: 'com.jdaggett.simpleclip',
    appCategoryType: 'public.app-category.music', icon: 'build/icon.icns', appVersion: pkg.version,
    ignore: [/^\/node_modules($|\/)/, /^\/dist($|\/)/, /^\/build($|\/)/, /^\/package\.mjs$/, /^\/package-lock\.json$/, /\.md$/, /^\/\./],
    extendInfo: {
      CFBundleDocumentTypes: [
        { CFBundleTypeName: 'Simple Clip Settings', CFBundleTypeRole: 'Editor', LSHandlerRank: 'Owner', CFBundleTypeExtensions: ['wfp'], CFBundleTypeIconFile: 'electron.icns' },
        { CFBundleTypeName: 'Audio', CFBundleTypeRole: 'Viewer', LSHandlerRank: 'Alternate', CFBundleTypeExtensions: AUDIO }
      ]
    }
  });
  const appPath = path.join(dir, 'Simple Clip.app');

  if (onMac) {
    await flipFuses(appPath, {
      version: FuseVersion.V1,
      resetAdHocDarwinSignature: true,                      // re-sign ad hoc after changing the binary
      [FuseV1Options.RunAsNode]: false,                     // ELECTRON_RUN_AS_NODE is ignored
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.EnableCookieEncryption]: true
      // GrantFileProtocolExtraPrivileges stays on: the app's page is loaded from file:// inside app.asar,
      // and turning it off makes that load fail (ERR_FILE_NOT_FOUND, a blank window)
    });
    execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
    console.log('hardened and ad-hoc signed', appPath);
  } else {
    console.log('built', appPath, '(fuses and signing are applied when you build on a Mac)');
  }

  if (wantDmg) {
    if (!onMac) { console.log('skipping .dmg/.zip: run on a Mac'); continue; }
    const base = path.join('dist', `Simple Clip-${pkg.version}-${arch}`);
    rmSync(base + '.dmg', { force: true });
    execFileSync('hdiutil', ['create', '-volname', 'Simple Clip', '-srcfolder', appPath, '-ov', '-format', 'UDZO', base + '.dmg'], { stdio: 'inherit' });
    execFileSync('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', appPath, base + '.zip'], { stdio: 'inherit' });
    console.log('wrote', base + '.dmg', 'and', base + '.zip');
  }
}
