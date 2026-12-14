import { execFile } from 'node:child_process';
import { posix } from 'node:path';
import { promisify } from 'node:util';

export function createMacDefaultRequest({
  platform = process.platform, isPackaged, resourcesPath = process.resourcesPath,
  confirm, execute = promisify(execFile),
}) {
  let pending = false;
  return async kind => {
    const extensions = kind === 'markdown' ? '.md / .markdown' : kind === 'mindmap' ? '.mdmap' : null;
    if (!extensions || platform !== 'darwin' || !isPackaged || !resourcesPath ||
        !posix.isAbsolute(resourcesPath) || !resourcesPath.endsWith('.app/Contents/Resources')) {
      return { status: 'unsupported' };
    }
    if (pending) return { status: 'busy' };
    pending = true;
    try {
      if (await confirm(extensions) !== true) return { status: 'canceled' };
      const { stdout } = await execute(posix.join(resourcesPath, 'md-default-app'), ['--set', kind], {
        encoding: 'utf8', shell: false, timeout: 120000, maxBuffer: 4096,
      });
      return { status: stdout.trim() === 'confirmed' ? 'confirmed' : 'unconfirmed' };
    } catch {
      return { status: 'unconfirmed' };
    } finally {
      pending = false;
    }
  };
}
