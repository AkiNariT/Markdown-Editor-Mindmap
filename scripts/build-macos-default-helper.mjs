import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chmod, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { macMinimumVersion, parseMacPackagingArgs } from './package-macos-config.mjs';

const execute = promisify(execFile);
const project = fileURLToPath(new URL('../', import.meta.url));

export async function buildMacDefaultHelper({ arch, output }) {
  parseMacPackagingArgs(['--arch', arch]);
  const target = path.resolve(output);
  const relative = path.relative(project, target);
  if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error('Native helper output must be inside this project.');
  await mkdir(path.dirname(target), { recursive: true });
  await execute('xcrun', ['clang', '-O2', '-Wall', '-Wextra', '-Werror', '-fobjc-arc', '-fblocks',
    '-arch', arch === 'x64' ? 'x86_64' : 'arm64', `-mmacosx-version-min=${macMinimumVersion}`,
    '-framework', 'AppKit', '-framework', 'Foundation', '-framework', 'UniformTypeIdentifiers',
    path.join(project, 'scripts/macos-default-app.m'), '-o', target]);
  await chmod(target, 0o755);
  await execute('codesign', ['--sign', '-', '--force', target]);
  await execute('codesign', ['--verify', '--strict', target]);
  return target;
}
