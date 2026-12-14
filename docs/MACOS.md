# MD 0.1.34 macOS 公开预览版 / macOS public preview

Windows、Apple 芯片 Mac 和 Intel Mac 共用 [0.1.34 发布页](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.34)。下载时按下表选择对应架构的文件。此前 [0.1.31 的自动化验证记录](VALIDATION-0.1.31-MACOS.md) 仅适用于当时的预览包。

## 系统与芯片

- **macOS 13 Ventura 或更新版本**。这一最低要求来自 [Electron 44 的版本变更](https://github.com/electron/electron/blob/v44.5.1/docs/breaking-changes.md)。
- 不清楚芯片时，在 Apple 菜单中打开“关于本机”。

| 芯片 | 磁盘映像 | 压缩包 |
| --- | --- | --- |
| Apple M 系列 | `MD-macOS-arm64-0.1.34.dmg` | `MD-macOS-arm64-0.1.34.zip` |
| Intel | `MD-macOS-x64-0.1.34.dmg` | `MD-macOS-x64-0.1.34.zip` |

## 安装与首次打开

打开 DMG，将 `MD.app` 拖到“应用程序”（Applications），推出磁盘映像后从“应用程序”打开 MD。ZIP 则先完整解压，再将其中的整个 `MD.app` 移入“应用程序”。保留 `.app` 的完整结构；可以将它拖到 Dock 方便打开。不需要安装 Node.js。

当前预览包使用本地临时签名（ad-hoc），**没有 Apple Developer ID 签名，也未经过 Apple 公证**。macOS 可能阻止首次打开。仅在确认文件来自本项目并核对校验值后，按 Apple 提供的“系统设置 → 隐私与安全性 → 仍要打开”流程处理；受管理的电脑可能不允许此操作。不要关闭系统整体的安全检查。若提示文件损坏或恶意软件，请停止打开并反馈。[Apple 官方说明](https://support.apple.com/en-us/102445)

## 0.1.34 新增的 Mac 菜单操作

| 系统菜单 | 可执行的操作 |
| --- | --- |
| 文件 | 命名或重命名、创建 SKILL 模板、将 Markdown 标题转为导图 |
| 视图 | 切换阅读与编辑（`⇧⌘E`）、选择正文、源码或双向对照、调整缩放 |

打开导图时，Markdown 专用的视图切换和标题转导图命令会停用。编辑导图时，按住 `⌘` 或 `Shift` 点击节点可多选，拖动时按住 `Option` 可暂时关闭吸附。

## 日常操作

- Windows 和 Mac 保留相同的 Markdown 阅读、可视化编辑、源码、双向对照、导图及分享功能。导图可导出为 SVG、PNG 或 PDF。
- `⌘O` 打开、`⌘N` 新建、`⌘S` 保存、`⇧⌘S` 另存、`⌘W` 关闭当前标签、`⌘Z` 撤销、`⇧⌘Z` 重做、`⌘,` 设置。系统顶部菜单提供同样的操作。
- `Control+Tab` / `Control+Shift+Tab` 切换文档。`⌘=` 放大，`⌘−` 缩小，`⌘0` 恢复 100%。Control+滚轮或触控板捏合也可调节，普通滚动保留。
- 点击红色关闭按钮会隐藏工作区，保留当前文档与草稿；点击 Dock 中的 MD 或再次打开文件可继续。**使用 `⌘Q` 或“MD → 退出 MD”真正退出**，有未保存修改时会提示保存、放弃或取消。
- 原始文件仍需主动保存。设置与草稿默认在 `~/Library/Application Support/MD`，不随复制 `.app` 转移。

## 查找、插图与跨平台分享

- **查找**　按 `⌘F` 查找当前文档或导图中的标题与备注，折叠分支也会被搜索。对照模式搜索当前操作的一侧。按 `Return` 或 `Shift+Return` 切换结果，按 `Esc` 关闭查找。
- **插图**　编辑 Markdown 时按 `⌘V` 粘贴截图，或拖入 PNG、JPEG、GIF、WebP。一次最多 10 张，单张最多 20 MiB，合计最多 50 MiB。首次保存会把引用的草稿图片复制到文档旁的同名 `.assets` 文件夹。
- **定位原文**　对已保存的 Markdown 使用「标题转导图」。双击标题节点可跳到对应小节，点击「返回来源节点」可回到导图。同名小节可根据行号和正文预览重新绑定，之后请保存来源导图。
- **分享项目**　选择「文件 → 导出可编辑分享包…」，核对缺失文件和外部图片。ZIP 可包含节点关联的 Markdown、已打开关联文档的当前编辑、从节点新建的未保存草稿和引用的本地图片。普通超链接指向的文件不会自动打包。接收方完整解压后，用 MD 0.1.34 打开顶层 `.mdmap` 或 Markdown。日常仍需分别保存导图和文章。

**格式兼容性**　Windows 与 macOS 0.1.34 均可读取 v1 至 v7 的 `.mdmap`。带标题定位的导图使用 v7，Mac 0.1.31 与 Windows 0.1.32 最多读取 v6。分享这类导图前请确认接收方已升级。

## 文件与默认应用

将 `MD.app` 移入“应用程序”后，打开 **MD → 设置**（`⌘,`）。可以单独为 Markdown（`.md` 和 `.markdown`）或思维导图（`.mdmap`）选择 MD 作为默认应用。先在 MD 内确认，随后由 macOS 处理请求。如果系统另有提示，请按提示选择。启动 MD 或打开设置不会更改默认应用。

如果 MD 无法确认设置结果，或想手动选择，在 Finder 中选中对应类型的文件，按 `⌘I` 打开“显示简介”。在“打开方式”中选择 MD，点击“全部更改”即可应用到同类文件。[Apple 的 Finder 操作说明](https://support.apple.com/guide/mac-help/choose-an-app-to-open-a-file-on-mac-mh35597/mac)

MD 接收 Finder 发送的文档打开请求；重复打开同一文件会回到现有标签。重命名保留不覆盖已有文件的检查。导图仍引用独立 Markdown 文件；跨 Windows/Mac 分享时应将导图、Markdown 和图片放在同一资料目录，保留相对路径并完整解压。`C:\...` 等 Windows 绝对路径不能自动在 Mac 上定位。

检查更新只选择与当前系统、芯片相符的公开发布包。仍由用户手动检查和下载，不自动安装或重启。未发布 Mac 附件时，Windows 包不会被误报成可安装的 Mac 更新。

## 开发与验证

按 Mac 的芯片选择下方的一条打包命令。

```sh
npm ci
npm run package:mac -- --arch arm64
# Intel: npm run package:mac -- --arch x64
```

上述预览构建会编译安全重命名与默认应用设置两个辅助程序，声明 Finder 文档类型，完成 ad-hoc 签名并校验归档中的应用。ZIP 保留应用中的可执行权限和符号链接。

GitHub Actions 使用 `macos-15`（arm64）及 `macos-15-intel`（x64），分别构建、检查架构、签名、元数据，并对打包后的应用执行原生回归。实际结果以对应工作流日志为准。自动化用例不更改系统默认应用，个人设备上的首次打开和默认应用确认提示仍需手动核对。

### 在其他 macOS 版本验证发布包

GitHub 托管任务把 macOS 15 上生成的同一份 ZIP 解压到 macOS 26 上复测，两种 CPU 分开执行。每次构建还检查主程序、Electron Framework 和两个辅助程序的最低部署版本。部署目标检查无法替代 macOS 13 和 14 原生测试。若有对应系统的测试机，请用匹配版本的源码及可信的 MD.app，在项目根目录安装依赖后运行以下命令。

```sh
npm ci
npm run test:mac:package -- /Applications/MD.app
```

此命令使用隔离的临时用户配置，不切换系统默认应用。只有专用的 GitHub 托管测试机运行真正的剪贴板写入和粘贴。个人设备使用合成粘贴事件，保留原剪贴板。

### 使用 Developer ID 构建

公开预览版默认走临时签名流程。要在本地 Mac 上进行正式签名，先在登录钥匙串中配置 Developer ID Application 证书与私钥，并使用 `xcrun notarytool store-credentials md-release` 交互保存公证凭据。不要将证书、密钥或密码放入项目。将下方示例身份替换为钥匙串中的完整名称。

```sh
export MD_MAC_IDENTITY='Developer ID Application: Example (0123456789)'
export MD_MAC_NOTARY_PROFILE='md-release'
npm run package:mac -- --arch arm64 --developer-id
# Intel 版本使用 --arch x64
```

只有显式选择 `--developer-id` 才会向 Apple 提交程序和 DMG。流程在写入所有内容后签名、检查团队与时间戳、提交公证、附加并验证票据，再检查 ZIP 和 DMG 中的应用。失败时应停止使用该次输出。正式签名包单独存入 `.packaged/macos-developer-id/<架构>/`，预览版发布任务不会自动采用这些文件。详见 [Apple 公证指南](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution/) 和 [Electron 签名指南](https://www.electronjs.org/docs/latest/tutorial/code-signing)。

## English

Download MD from the [shared 0.1.34 release page](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.34). The Mac preview requires macOS 13 Ventura or later. Choose arm64 for Apple Silicon and x64 for Intel. The [0.1.31 test record](VALIDATION-0.1.31-MACOS.md) covers the earlier preview.

The native **File** menu now includes Name or Rename…, SKILL template and Headings to map. Use **View** to toggle reading and editing (`Shift+Command+E`), choose Document, Source or Split view, or adjust zoom. Markdown-only commands are disabled when a map is active. In map editing mode, hold Command or Shift and click to select multiple nodes. Hold Option while dragging to suspend snapping.

Use Command+F to search Markdown or map titles and notes, including folded branches. Use Command+V to paste a screenshot into an editable Markdown document. Select Headings to map on a saved document, then double-click a heading node to jump to the section. Return to source node takes you back to the map.

Choose File → Export editable ZIP… to share linked documents, current edits, unsaved node drafts and local images. Check missing and external resources, extract the complete ZIP on the receiving computer and open the top-level map or Markdown file. Both Windows and Mac 0.1.34 support map versions v1 through v7. Heading locations require v7. Windows 0.1.32 and Mac 0.1.31 support up to v6.

Open the DMG, drag the complete MD.app into Applications, eject the disk image, and launch from Applications. ZIP users should extract the complete app first. No Node.js installation is needed. The preview is ad-hoc signed, without Apple Developer ID signing or notarization. Follow [Apple's per-app approval guidance](https://support.apple.com/en-us/102445) only after checking the source and checksum. Keep system-wide protections enabled.

Command shortcuts and native menus provide opening, saving, undo, redo and settings. Control+Tab switches document tabs. The red close button hides the workspace. Click MD in the Dock to return. Command+Q quits after checking unsaved work. Settings and drafts remain in `~/Library/Application Support/MD`.

To choose MD as the default app, open **MD → Settings** and choose Markdown (`.md` and `.markdown`) or mind maps (`.mdmap`). Confirm in MD, then follow any macOS prompt. Launching MD and opening Settings leave your defaults unchanged. If the change cannot be verified or you prefer manual setup, [select a file in Finder](https://support.apple.com/guide/mac-help/choose-an-app-to-open-a-file-on-mac-mh35597/mac) and choose Get Info → Open with → MD → Change All.

Mac and Windows use the same document formats. Keep the relative directory structure when moving linked files. Windows absolute paths do not become Mac paths automatically. Manual update checks select only packages for the current platform and CPU architecture. The macOS 15 workflow targets both architectures. Check the workflow logs for each run. First launch and system prompts for changing default apps still need manual review.
