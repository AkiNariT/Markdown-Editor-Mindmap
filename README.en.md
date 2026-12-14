# Markdown-Editor-Mindmap（Markdown 可视化编辑与思维导图）

Markdown-Editor-Mindmap (MD) is a minimal desktop Markdown reader and editor with visual editing, source/split views, and mindmaps linked to local Markdown files.

[简体中文](README.md) · [All releases](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases) · [User guide](README.en.txt) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md)

## Download a preview

Find your device and download one file. We recommend the single-file EXE for Windows and the DMG for Mac.

| Your device | Recommended | Alternative | Release notes |
| --- | --- | --- | --- |
| Windows 10 / 11 (x64) | **[Single-file EXE](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.32/MD-Windows-x64-0.1.32.exe)** | [Complete folder ZIP](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.32/MD-Windows-x64-0.1.32.zip) | [0.1.32](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.32) |
| Mac with Apple silicon (M series) | **[Apple silicon DMG](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.31/MD-macOS-arm64-0.1.31.dmg)** | [ARM64 ZIP](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.31/MD-macOS-arm64-0.1.31.zip) | [0.1.31](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.31) |
| Mac with an Intel processor | **[Intel DMG](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.31/MD-macOS-x64-0.1.31.dmg)** | [Intel x64 ZIP](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.31/MD-macOS-x64-0.1.31.zip) | [0.1.31](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.31) |

**Which Mac do I have?** Open the Apple menu and choose [About This Mac](https://support.apple.com/en-us/116943). If **Chip** lists an Apple M-series chip, choose Apple silicon. If **Processor** lists Intel, choose Intel.

The Mac preview requires macOS 13 or later. Open the DMG and drag `MD.app` to Applications. Apple has not notarized this preview, so macOS may block the first launch. [Automated tests on GitHub Actions](https://github.com/AkiNariT/Markdown-Editor-Mindmap/blob/v0.1.31/docs/VALIDATION-0.1.31-MACOS.md) passed on both architectures. The project has not tested this preview on a personal Mac.

## Windows updates

**Windows 0.1.32 public preview:** Adds Ctrl+V screenshot/image paste and image-file drop in Markdown Edit mode. PNG, JPEG, GIF and WebP are supported: up to 10 images per import, 20 MiB per image and 50 MiB per batch. Drafts can contain images before their first save; saving creates an adjacent `.assets` folder. Share that folder with the `.md` file. Images stay local and are not uploaded. See the [image-paste guide](docs/IMAGE-PASTE.md) and [validation record](docs/VALIDATION-0.1.32.md).

**Previously released in Windows 0.1.30:** Fixes roots, branches and selected groups getting stuck at canvas edges, and inconsistent bends in orthogonal lines to aligned nodes. The canvas expands during dragging, children follow, and obstacle avoidance remains. Unpressed mouse movement no longer affects a drag. The canvas and SVG/PNG/PDF exports share the corrected routing. See the [changelog](CHANGELOG.md) and [validation record](docs/VALIDATION-0.1.30.md).

## Development approach

This project is developed primarily with AI tools.

## Windows 0.1.32 downloads

### Recommended: single-file EXE

**[Download the Windows x64 single-file EXE](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.32/MD-Windows-x64-0.1.32.exe)**

1. Put `MD-Windows-x64-0.1.32.exe` on your Desktop or in another convenient location. Renaming is supported.
2. Double-click it. No installation, administrator access or additional runtime download is required.
3. The first launch prepares runtime files under `%LOCALAPPDATA%\MD\Runtime`. Later launches reuse a complete cache; missing, truncated or explicitly failed runtimes trigger preparation of a new copy. Please wait while “Opening MD” is shown; startup time depends on your disk and system load. Before upgrading, save your work and close the old version normally, then open the new file.

The single-file download is about **338 MB**. It embeds uncompressed runtime files to reduce preparation steps, trading a larger download for startup improvements; first launch within two seconds is not guaranteed. The runtime cache contains program files only and remains after exit. Updates and repairs may retain older copies. To clear it, save your documents and close every MD instance before deleting that runtime cache; the next launch prepares it again.

Settings and draft backups remain in `%APPDATA%\MD` for the current Windows user. Copying the executable does not transfer this data. Save your documents in your own folders. If you set MD as the default app, repeat that setup after moving or renaming the executable.

### Alternative: complete folder ZIP

**[Download the Windows x64 complete folder ZIP](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.32/MD-Windows-x64-0.1.32.zip)**

Extract the whole archive and run `MD.exe`. Keep the application folder intact: the `MD.exe` inside a folder ZIP needs its accompanying files and cannot be copied on its own. For an upgrade, extract the new version to a separate folder, save your work and close the previous version normally, then run the new executable. Run only one instance with the same user data. Node.js is not required to use the download.

The current download, **0.1.32, is a public preview**. Windows 10/11 x64 are the targets; existing desktop validation uses Windows 11 x64. A separate Windows 10 machine has not been tested. The portable builds are unsigned and have no installer. See the [validation record](docs/VALIDATION-0.1.32.md) for this release’s actual checks and limitations. The [0.1.32 release page](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.32) provides six assets: the single-file EXE, complete folder ZIP, source ZIP, `SKILL.md`, `SKILL.en.md` and `SHA256SUMS.txt`.

Default app: Open **More (…) → Settings → Set default app** to register the current application locally and open Windows Settings, then choose MD for `.md` and `.markdown`. If registration fails, use Open Windows Settings to continue manually. Copy program path supplies the path for the system file picker, and View error details shows the cause and error code. Windows confirms the final default selection. Repeat this from the new location after upgrading, moving or renaming the application.

The single-file version registers the outer EXE that you saved. Copy program path also uses that file's location.

To check for updates, open **More (…) → Check for updates** or **Settings → Check for updates**, then click the check button in the dialog. This manually retrieves public releases from this repository, including public prereleases, and shows your version, the newest compatible Windows x64 version and plain-text release notes. The release-page button opens a verified official release page in your browser. Download and upgrade using the steps above. MD does not check automatically in the background or automatically download, install or restart. Close the dialog to continue editing and saving documents.

## New in the development build

For the Windows development build, sign in to GitHub and open a successful `main` run in the [Windows build history](https://github.com/AkiNariT/Markdown-Editor-Mindmap/actions/workflows/windows-package.yml?query=branch%3Amain). Under **Artifacts**, download `MD-Windows-x64-dev-…`, extract the entire ZIP and run `MD.exe`.

- **Share an editable project.** With a map open, choose **More → Export editable ZIP…**. The top-level `.mdmap` opens the project. Linked Markdown files go in `documents/` and referenced local images go in `assets/`. The export includes current edits from open tabs and unsaved drafts created from map nodes. Extract the entire ZIP on the receiving computer and open the map with this build. Exporting a Markdown document directly puts the Markdown file at the top level.
- **Open a source heading.** Use **Headings to map** on a saved Markdown file. Double-click a generated node to jump to its section. For repeated headings, MD uses the section content and its place in the outline. Sharing updates the link when a local image path changes in that section. If the destination is ambiguous, choose a heading using its line number and preview. Use this development build on both computers for v7 heading links. Public version 0.1.32 reads up to v6.
- **Read a shared map.** Press `Ctrl+F` in the map to find node titles and notes, including those in folded branches. After opening a linked document, use the return button to go back to the node you opened it from.
- **Find in the current document.** Press `Ctrl+F` to search, `Enter` or `Shift+Enter` to move between matches, and `Esc` to return to the previous reading position. In Split view, search operates in the active pane.

The exporter lists missing files and external images before writing. Cancel to supply them or continue with the available resources. Ordinary file hyperlinks in Markdown keep their original destinations. To include another Markdown document, link it to a map node. `Ctrl+S` still saves maps and Markdown as individual files.

## Features

- Read and edit formatted Markdown, including headings, lists, tasks, quotes, tables, images and highlighted code blocks.
- In Edit mode, paste screenshots or drop local images, including before a draft’s first save; saving manages the adjacent `.assets` folder.
- Edit source and formatted content together in Split view, with shared undo/redo.
- Keep multiple documents, individual reading positions, zoom and unsaved changes.
- Create mindmap nodes, use drag alignment guides, move multiple selected nodes, route connections around nodes, add labeled relationships, apply fixed palettes and choose six whole-map styles.
- Choose curved, orthogonal or straight connections; use three node widths, full long titles, notes, relationship line styles, arrows and colors, and undoable Arrange.
- Export SVG, PNG or PDF with natural, 16:9, 16:10 or A4 landscape pages; export the visible map or an overview plus chapter pages.
- Turn Markdown headings into a new map while keeping the original document open; saved source files can be linked to the nodes.
- Link nodes to Markdown files; double-click an unlinked node to write a draft, then create and link its file on the first successful save.
- Register the portable app with Windows, open default-app settings, copy its path and inspect errors; the final default selection remains yours.
- Recover local drafts and session state. Original files still require Save.
- Manually check public releases and release notes, then open the official release page in your browser.
- Switch between Chinese/English and light/black appearance; zoom with Ctrl+mouse wheel.
- Create documents from the included Chinese/English SKILL templates, preserving YAML frontmatter.

New line styles, node widths, notes and relationship appearances use map format **v6, requiring MD 0.1.29 or later**. Existing v1 through v5 maps still open; maps using only v5 whole-map styles retain MD 0.1.22 as their minimum version. Old colors are preserved and retired Note/Double border shapes display as Classic. Keep linked Markdown files and their relative directory structure when sharing maps; their contents are not embedded in the map.

In Edit mode, drag a node near another node's row or column to show blue dashed alignment guides and snap into place. Drag farther to release, or hold `Alt` to move freely. `Ctrl`/`Shift`-click multiple nodes, release the modifier key, then drag the group. Selecting both a parent and a child does not move the child twice. Guides disappear on release or cancellation. Alignment and connection routing do not rearrange the whole map; leave space between cards, as fully overlapping nodes may still obscure connections. Large, complex maps still incur routing costs.

Dragging roots, branches or selected groups beyond the original top or left canvas edge expands the canvas while children continue to follow. Mouse movement without a pressed button does not affect the drag. Orthogonal branches use a consistent bend in clear corridors between aligned columns, while retaining detours around nodes.

Arrange clears manual offsets and compacts visible branches while retaining collapsed branches; the action supports undo. Export creates numbered SVG/PNG files or a multipage PDF. Exports use a light theme on white pages; PNG output is limited to about 16 million pixels and 8192 pixels per edge.

## Privacy and license

MD has no built-in document upload, account sync or telemetry feature. Files and recovery data remain local. A manual update check contacts `api.github.com`, which receives your IP address and normal request metadata; the check sends no documents, local paths, drafts or account tokens. Remote images still contact their servers, and web links and update release pages may open your browser. See [privacy details](PRIVACY.md).

Source is available under the existing [MIT License](LICENSE), with its copyright notice retained. Third-party licenses are listed in [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt); Electron/Chromium notices accompany the portable runtime. See [project notices](NOTICE.md) for limitations.

## Development

Use Windows, Node.js 24.15.0 and npm:

```powershell
npm ci
npm run build
npm start
node --test --test-concurrency=1 tests/*.test.mjs
npm run package
npm run package:portable
```

`npm run package` produces the folder build in `.packaged/MD-win32-x64`; `npm run package:portable` builds that folder and then `.packaged/portable/MD-Windows-x64-VERSION.exe`. Initial dependency installation/builds may download runtimes and packaging tools. The finished single-file app does not download runtime components when launched. Read [CONTRIBUTING.md](CONTRIBUTING.md), [release maintenance](docs/RELEASING.md), [0.1.32 validation](docs/VALIDATION-0.1.32.md) and [security reporting](SECURITY.md) before contributing.
