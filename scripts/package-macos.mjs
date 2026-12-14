import { packager } from '@electron/packager';
import { build, Platform, Arch } from 'electron-builder';
import { getCurrentFuseWire, FuseV1Options } from '@electron/fuses';
import { access, mkdir, mkdtemp, readFile, readlink, rm, writeFile } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { stageApplication } from './package-stage.mjs';
import { configurePackagedFuses } from './package-fuses.mjs';
import { buildMacRenameHelper } from './build-macos-helper.mjs';
import { buildMacDefaultHelper } from './build-macos-default-helper.mjs';
import { checkMacDeploymentTarget, checkMacSignature, macArtifactName, macBundleId, macMinimumVersion, macPackagerOptions, parseMacPackagingArgs } from './package-macos-config.mjs';

const execute = promisify(execFile);
const project = fileURLToPath(new URL('../', import.meta.url));
// Validate before writing the staging directory or downloading the runtime.
const { arch, unsignedDir, signing } = parseMacPackagingArgs(process.argv.slice(2));
const metadata = JSON.parse(await readFile(path.join(project, 'package.json'), 'utf8'));
const electronVersion = metadata.devDependencies.electron;
const expectedArchitecture = arch === 'x64' ? 'x86_64' : 'arm64';
const output = path.join(project, '.packaged', signing ? 'macos-developer-id' : 'macos', arch);
const icon = path.join(project, 'assets/icon.icns');
await access(icon);
await stageApplication({ project, platform: 'darwin', arch });
const zipRoot = path.resolve(project, '../electron-cache');
const apps = await packager({
  ...macPackagerOptions({ project, arch, electronVersion }),
  ...(unsignedDir ? { out: path.join(project, '.packaged/unsigned-macos') } : {}),
  ...(existsSync(path.join(zipRoot, `electron-v${electronVersion}-darwin-${arch}.zip`)) ? { electronZipDir: zipRoot } : {}),
  download: { cacheRoot: zipRoot },
});
if (apps.length !== 1) throw new Error('Expected exactly one macOS application bundle.');
const appPath = path.join(apps[0], 'MD.app');

async function verifySeal(target, app = true) {
  await execute('codesign', ['--verify', '--deep', '--strict', '--verbose=2', target]);
  const signature = await execute('codesign', ['--display', '--verbose=4', target]);
  checkMacSignature(signature.stdout + '\n' + signature.stderr, signing, { app });
}

async function submitForNotarization(target) {
  const { notarize } = await import('@electron/notarize');
  await notarize({ appPath: target, keychainProfile: signing.keychainProfile });
  await execute('xcrun', ['stapler', 'validate', target]);
}

async function verifyApplication(bundle) {
  const plistPath = path.join(bundle, 'Contents/Info.plist');
  const { stdout } = await execute('plutil', ['-convert', 'json', '-o', '-', plistPath]);
  const plist = JSON.parse(stdout);
  if (plist.CFBundleIdentifier !== macBundleId || plist.CFBundleShortVersionString !== metadata.version || plist.LSMinimumSystemVersion !== macMinimumVersion) throw new Error('Packaged application identity, version or minimum OS is incorrect.');
  const extensions = plist.CFBundleDocumentTypes.flatMap(type => type.CFBundleTypeExtensions).sort();
  if (JSON.stringify(extensions) !== JSON.stringify(['markdown', 'md', 'mdmap'])) throw new Error('Packaged Finder document associations are incomplete.');
  await access(path.join(bundle, 'Contents/Resources', plist.CFBundleIconFile));
  for (const binary of ['Contents/MacOS/MD', 'Contents/Resources/md-rename', 'Contents/Resources/md-default-app', 'Contents/Frameworks/Electron Framework.framework/Electron Framework']) {
    const file = path.join(bundle, binary);
    const result = await execute('lipo', ['-archs', file]);
    if (result.stdout.trim() !== expectedArchitecture) throw new Error(`Unexpected CPU architecture in ${binary}: ${result.stdout.trim()}`);
    checkMacDeploymentTarget((await execute('otool', ['-l', file])).stdout, binary);
  }
  const fuses = await getCurrentFuseWire(bundle);
  for (const option of [FuseV1Options.RunAsNode, FuseV1Options.EnableNodeOptionsEnvironmentVariable, FuseV1Options.OnlyLoadAppFromAsar]) {
    if (fuses[option] !== 48) throw new Error('Packaged Electron fuse configuration is incorrect.');
  }
  await verifySeal(bundle);
  if (signing) {
    await execute('xcrun', ['stapler', 'validate', bundle]);
    await execute('spctl', ['--assess', '--type', 'execute', '--verbose=4', bundle]);
  }
}

async function verifyArchives(zipFile, dmgFile) {
  // Work only in a newly created output child. ZIP extraction must preserve
  // framework symlinks and executable bits, or codesign verification fails.
  const temporary = await mkdtemp(path.join(output, 'verify-'));
  const mounted = path.join(temporary, 'dmg');
  let attached = false;
  try {
    const extracted = path.join(temporary, 'zip');
    await mkdir(extracted);
    await execute('ditto', ['-x', '-k', zipFile, extracted]);
    await verifyApplication(path.join(extracted, 'MD.app'));
    await execute('hdiutil', ['verify', dmgFile]);
    await mkdir(mounted);
    await execute('hdiutil', ['attach', '-readonly', '-nobrowse', '-mountpoint', mounted, dmgFile]);
    attached = true;
    await verifyApplication(path.join(mounted, 'MD.app'));
    if (await readlink(path.join(mounted, 'Applications')) !== '/Applications') throw new Error('DMG Applications shortcut is missing.');
  } finally {
    if (attached) await execute('hdiutil', ['detach', mounted]);
    if (path.dirname(temporary) !== output) throw new Error('Unexpected archive verification path.');
    await rm(temporary, { recursive: true, force: true });
  }
}

async function hashFile(file) {
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(file)) digest.update(chunk);
  return digest.digest('hex');
}

if (unsignedDir) {
  // Cross-host output deliberately never enters the release directory. The
  // native helper, fuse mutation and signature cannot be completed on Windows.
  await writeFile(path.join(apps[0], 'STRUCTURE-ONLY-NOT-FOR-DISTRIBUTION.txt'),
    'Incomplete macOS structure inspection only.\nNo native rename helper, final fuse configuration, signing or launch validation was performed.\nBuild on macOS to produce a runnable preview.\n');
  console.log(`STRUCTURE ONLY; NOT FOR DISTRIBUTION: ${appPath}`);
} else {
  await buildMacRenameHelper({ arch, output: path.join(appPath, 'Contents/Resources/md-rename') });
  const defaultHelper = path.join(appPath, 'Contents/Resources/md-default-app');
  await buildMacDefaultHelper({ arch, output: defaultHelper });
  // All mutations must precede the last signature. This restores the modified
  // Electron Framework and seals the .app, preserving Electron entitlements.
  await configurePackagedFuses(appPath, { resetAdHocDarwinSignature: !signing });
  if (signing) {
    const { sign } = await import('@electron/osx-sign');
    await sign({
      app: appPath, identity: signing.identity, platform: 'darwin', type: 'distribution',
      preAutoEntitlements: false, preEmbedProvisioningProfile: false,
      optionsForFile: file => ({
        hardenedRuntime: true,
        entitlements: file.endsWith('.app') ? ['com.apple.security.cs.allow-jit'] : [],
      }),
    });
    await verifySeal(appPath);
    await submitForNotarization(appPath);
  }
  await verifyApplication(appPath);
  if (arch === process.arch && (await execute(defaultHelper, ['--check'])).stdout.trim() !== 'ready') {
    throw new Error('The default application helper failed its read-only check.');
  }
  await mkdir(output, { recursive: true });
  await build({
    projectDir: project, prepackaged: appPath,
    targets: Platform.MAC.createTarget(['zip', 'dmg'], Arch[arch]), publish: 'never',
    config: {
      appId: macBundleId, productName: 'MD', electronVersion,
      directories: { output, buildResources: 'assets' },
      artifactName: `MD-macOS-${arch}-${metadata.version}.\${ext}`,
      npmRebuild: false, publish: null,
      // prepackaged skips app mutation/signing in electron-builder. We have
      // already sealed and verified the exact bundle supplied above.
      mac: { identity: null, notarize: false, icon, minimumSystemVersion: macMinimumVersion },
      dmg: {
        sign: false, writeUpdateInfo: false, icon, backgroundColor: '#ffffff',
        contents: [{ x: 130, y: 220, type: 'file', path: appPath }, { x: 410, y: 220, type: 'link', path: '/Applications' }],
      },
    },
  });
  const zipFile = path.join(output, macArtifactName(arch, metadata.version, 'zip'));
  const dmgFile = path.join(output, macArtifactName(arch, metadata.version, 'dmg'));
  if (signing) {
    await execute('codesign', ['--sign', signing.identity, '--timestamp', '--force', dmgFile]);
    await verifySeal(dmgFile, false);
    await submitForNotarization(dmgFile);
    await verifySeal(dmgFile, false);
    await execute('spctl', ['--assess', '--type', 'open', '--context', 'context:primary-signature', dmgFile]);
  }
  await verifyArchives(zipFile, dmgFile);
  const artifacts = [];
  for (const file of [zipFile, dmgFile]) artifacts.push({ name: path.basename(file), sha256: await hashFile(file) });
  const stem = `MD-macOS-${arch}-${metadata.version}`;
  await writeFile(path.join(output, `${stem}.sha256`), artifacts.map(item => `${item.sha256}  ${item.name}\n`).join(''));
  await writeFile(path.join(output, `${stem}.build.json`), JSON.stringify({
    product: 'MD', version: metadata.version, electronVersion, platform: 'darwin', arch,
    minimumSystemVersion: macMinimumVersion, signature: signing ? 'Developer ID Application' : 'ad-hoc',
    developerIdSigned: Boolean(signing), notarized: Boolean(signing),
    sourceCommit: process.env.GITHUB_SHA || null, buildOS: os.release(), builtAt: new Date().toISOString(),
    verified: ['bundle metadata', 'binary architectures', 'deployment targets', 'Electron fuses',
      ...(signing ? ['Developer ID', 'notarized app and DMG', 'stapled tickets', 'Gatekeeper'] : ['ad-hoc signature']),
      'ZIP extraction', 'DMG mount and Applications shortcut'], artifacts,
  }, null, 2) + '\n');
  console.log(signing ? `Developer ID signed and notarized: ${appPath}` : `Ad-hoc signed preview, without Developer ID signing or notarization: ${appPath}`);
  for (const artifact of artifacts) console.log(path.join(output, artifact.name));
}
