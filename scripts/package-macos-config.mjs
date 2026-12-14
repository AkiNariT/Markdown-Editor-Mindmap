import path from 'node:path';

const architectures = new Set(['arm64', 'x64']);
export const macBundleId = 'io.github.akinarit.md';
export const macMinimumVersion = '13.0';

export function checkMacSignature(text, signing, { app = true } = {}) {
  if (!signing) {
    if (!/^Signature=adhoc$/m.test(text)) throw new Error('Expected an explicitly ad-hoc signed preview.');
    return;
  }
  const lines = text.split(/\r?\n/);
  if (!lines.includes('Authority=' + signing.identity) || !lines.includes('TeamIdentifier=' + signing.team)
      || !/^Timestamp=.+/m.test(text) || (app && !/^CodeDirectory .*flags=.*\bruntime\b/m.test(text))) {
    throw new Error('Developer ID signature, secure timestamp or hardened runtime verification failed.');
  }
}

export function checkMacDeploymentTarget(loadCommands, binary) {
  // Read the deployment target rather than the Xcode SDK or the build host OS.
  const minimum = loadCommands.match(/^\s*minos\s+(\d+(?:\.\d+){0,2})\s*$/m)?.[1]
    ?? loadCommands.match(/LC_VERSION_MIN_MACOSX\s+(?:cmdsize\s+\d+\s+)?version\s+(\d+(?:\.\d+){0,2})/)?.[1];
  if (!minimum) throw new Error('Missing deployment target in ' + binary);
  const components = value => value.split('.').map(Number).concat(0, 0);
  const target = components(minimum), supported = components(macMinimumVersion);
  for (let i = 0; i < 3; i++) {
    if (target[i] < supported[i]) break;
    if (target[i] > supported[i]) throw new Error(binary + ' requires macOS ' + minimum + ', above ' + macMinimumVersion);
  }
}

function requireArchitecture(arch) {
  if (!architectures.has(arch)) throw new Error('macOS architecture must be arm64 or x64.');
  return arch;
}

export function parseMacPackagingArgs(args, host = process) {
  let arch, unsignedDir = false, developerId = false;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === '--unsigned-dir' && !unsignedDir) unsignedDir = true;
    else if (arg === '--developer-id' && !developerId) developerId = true;
    else if ((arg === '--arch' || arg.startsWith('--arch=')) && arch === undefined) {
      arch = requireArchitecture(arg === '--arch' ? args[++index] : arg.slice('--arch='.length));
    } else throw new Error(`Unsupported or duplicate macOS packaging argument: ${arg}`);
  }
  arch = requireArchitecture(arch ?? host.arch);
  if (host.platform !== 'darwin' && !unsignedDir) {
    throw new Error('Runnable macOS packages must be built on macOS. Use --unsigned-dir only for an incomplete structure inspection.');
  }
  if (!developerId) return { arch, unsignedDir };
  if (unsignedDir) throw new Error('Cannot sign an --unsigned-dir build.');
  const identity = host.env?.MD_MAC_IDENTITY?.trim();
  const team = /^Developer ID Application: [^\r\n]+\s\(([A-Z0-9]{10})\)$/.exec(identity)?.[1];
  if (!team) throw new Error('Set MD_MAC_IDENTITY to the full Developer ID Application identity in your Mac keychain.');
  const keychainProfile = host.env?.MD_MAC_NOTARY_PROFILE?.trim();
  if (!keychainProfile || /[\r\n]/.test(keychainProfile)) throw new Error('Set MD_MAC_NOTARY_PROFILE to a saved notarytool keychain profile.');
  return { arch, unsignedDir, signing: { identity, team, keychainProfile } };
}

export function packageStagePath(project, platform, arch) {
  if (!['win32', 'darwin'].includes(platform)) throw new Error('Unsupported packaging platform.');
  requireArchitecture(arch);
  const root = path.resolve(project);
  const parent = path.join(root, '.package-stage');
  const stage = path.join(parent, `${platform}-${arch}`);
  if (path.dirname(parent) !== root || path.dirname(stage) !== parent) throw new Error('Unexpected packaging stage path.');
  return stage;
}

export function macArtifactName(arch, version, extension) {
  requireArchitecture(arch);
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z]+(?:[.-][0-9A-Za-z]+)*)?$/.test(version)) throw new Error('Invalid release version.');
  if (!['zip', 'dmg'].includes(extension)) throw new Error('Unsupported macOS artifact format.');
  return `MD-macOS-${arch}-${version}.${extension}`;
}

export function macPackagerOptions({ project, arch, electronVersion }) {
  requireArchitecture(arch);
  return {
    dir: packageStagePath(project, 'darwin', arch), out: path.resolve(project, '.packaged'),
    name: 'MD', platform: 'darwin', arch, electronVersion,
    icon: path.resolve(project, 'assets/icon.icns'), appBundleId: macBundleId,
    appCategoryType: 'public.app-category.productivity', darwinDarkModeSupport: true,
    overwrite: true, asar: false, prune: false,
    extendInfo: {
      LSMinimumSystemVersion: macMinimumVersion, NSHighResolutionCapable: true, CFBundleIconFile: 'MD.icns',
      CFBundleDocumentTypes: [
        {
          CFBundleTypeName: 'Markdown document', CFBundleTypeExtensions: ['md', 'markdown'],
          CFBundleTypeRole: 'Editor', LSHandlerRank: 'Alternate',
          LSItemContentTypes: ['net.daringfireball.markdown'], CFBundleTypeIconFile: 'MD.icns',
        },
        {
          CFBundleTypeName: 'MD mind map', CFBundleTypeExtensions: ['mdmap'],
          CFBundleTypeRole: 'Editor', LSHandlerRank: 'Alternate',
          LSItemContentTypes: [`${macBundleId}.mindmap`], CFBundleTypeIconFile: 'MD.icns',
        },
      ],
      UTImportedTypeDeclarations: [{
        UTTypeIdentifier: 'net.daringfireball.markdown', UTTypeDescription: 'Markdown document',
        UTTypeConformsTo: ['public.plain-text'],
        UTTypeTagSpecification: { 'public.filename-extension': ['md', 'markdown'], 'public.mime-type': 'text/markdown' },
      }],
      UTExportedTypeDeclarations: [{
        UTTypeIdentifier: `${macBundleId}.mindmap`, UTTypeDescription: 'MD mind map',
        UTTypeConformsTo: ['public.json'], UTTypeIconFile: 'MD.icns',
        UTTypeTagSpecification: { 'public.filename-extension': ['mdmap'] },
      }],
    },
  };
}
