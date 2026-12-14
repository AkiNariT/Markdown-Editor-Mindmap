// Exercise an already-built, trusted MD.app on another macOS version.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { macBundleId, macMinimumVersion } from './package-macos-config.mjs';

const args = process.argv.slice(2);
if (args.length !== 1 || path.basename(args[0]) !== 'MD.app') throw new Error('Supply the path to MD.app from a trusted MD build.');
if (process.platform !== 'darwin') throw new Error('Testing a Mac application requires macOS.');
const bundle = path.resolve(args[0]);
const resources = path.join(bundle, 'Contents/Resources');
const executable = path.join(bundle, 'Contents/MacOS/MD');
const run = (name, ...argv) => execFileSync(name, argv, { encoding: 'utf8' }).trim();
const os = run('sw_vers', '-productVersion');
const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
console.log('Testing MD', version, 'on macOS', os, process.arch);
const info = JSON.parse(run('plutil', '-convert', 'json', '-o', '-', path.join(bundle, 'Contents/Info.plist')));
if (info.CFBundleIdentifier !== macBundleId || info.CFBundleShortVersionString !== version ||
    info.LSMinimumSystemVersion !== macMinimumVersion) throw new Error('MD.app does not match this checkout.');
if (run('lipo', '-archs', executable) !== (process.arch === 'arm64' ? 'arm64' : 'x86_64')) {
  throw new Error('Use the Mac package matching the Node.js architecture.');
}
run('codesign', '--verify', '--deep', '--strict', bundle);
const defaultHelper = path.join(resources, 'md-default-app');
if (run(defaultHelper, '--check') !== 'ready') throw new Error('Mac default app helper check failed.');
if (spawnSync(defaultHelper, ['--set', 'unsupported-test-type']).status !== 2) {
  throw new Error('Unexpected handling of an unsupported document type.');
}
const env = {
  ...process.env, MOYE_APP: bundle, MOYE_EXE: executable,
  MD_TEST_RENAME_HELPER: path.join(resources, 'md-rename'),
};
for (const argv of [
  ['tests/packaged-content.mjs', path.join(resources, 'app')],
  ['--test', 'tests/macos-files.test.mjs'],
  ['tests/macos.cjs'],
]) execFileSync(process.execPath, argv, { env, stdio: 'inherit' });
