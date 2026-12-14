# MD 0.1.33 macOS 公开预览版 / macOS public preview

Windows、Apple 芯片 Mac 和 Intel Mac 共用 [0.1.33 发布页](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.33)。下载时按下表选择对应架构的文件。此前 [0.1.31 的自动化验证记录](VALIDATION-0.1.31-MACOS.md) 仅适用于当时的预览包。

## 系统与芯片

- **macOS 13 Ventura 或更新版本**。这是 Electron 44 的最低系统要求；不能据此声称每个 macOS 版本都已实机测试。[Electron 官方版本变更](https://github.com/electron/electron/blob/v44.5.1/docs/breaking-changes.md)
- 不清楚芯片时，在 Apple 菜单中打开“关于本机”。

| 芯片 | 磁盘映像 | 压缩包 |
| --- | --- | --- |
| Apple M 系列 | `MD-macOS-arm64-0.1.33.dmg` | `MD-macOS-arm64-0.1.33.zip` |
| Intel | `MD-macOS-x64-0.1.33.dmg` | `MD-macOS-x64-0.1.33.zip` |

## 安装与首次打开

打开 DMG，将 `MD.app` 拖到“应用程序”（Applications），推出磁盘映像后从“应用程序”打开 MD。ZIP 则先完整解压，再将其中的整个 `MD.app` 移入“应用程序”。保留 `.app` 的完整结构；可以将它拖到 Dock 方便打开。不需要安装 Node.js。

当前预览包使用本地临时签名（ad-hoc），**没有 Apple Developer ID 签名，也未经过 Apple 公证**。macOS 可能阻止首次打开。仅在确认文件来自本项目并核对校验值后，按 Apple 提供的“系统设置 → 隐私与安全性 → 仍要打开”流程处理；受管理的电脑可能不允许此操作。不要关闭系统整体的安全检查。若提示文件损坏或恶意软件，请停止打开并反馈。[Apple 官方说明](https://support.apple.com/en-us/102445)

## 日常操作

- 阅读、可视化编辑、源码、双向对照、导图、导出和 SKILL 模板沿用现有界面。
- `⌘O` 打开、`⌘N` 新建、`⌘S` 保存、`⇧⌘S` 另存、`⌘W` 关闭当前标签、`⌘Z` 撤销、`⇧⌘Z` 重做、`⌘,` 设置。系统顶部菜单提供同样的操作。
- `Control+Tab` / `Control+Shift+Tab` 切换文档；`⌘+`、`⌘−`、`⌘0` 调节文档缩放。Control+滚轮或触控板捏合也可调节，普通滚动保留。
- 点击红色关闭按钮会隐藏工作区，保留当前文档与草稿；点击 Dock 中的 MD 或再次打开文件可继续。**使用 `⌘Q` 或“MD → 退出 MD”真正退出**，有未保存修改时会提示保存、放弃或取消。
- 原始文件仍需主动保存。设置与草稿默认在 `~/Library/Application Support/MD`，不随复制 `.app` 转移。

## 查找、插图与跨平台分享

- **查找**　按 `⌘F` 查找当前文档或导图中的标题与备注，折叠分支也会被搜索。对照模式搜索当前操作的一侧。按 `Return` 或 `Shift+Return` 切换结果，按 `Esc` 关闭查找。
- **插图**　编辑 Markdown 时按 `⌘V` 粘贴截图，或拖入 PNG、JPEG、GIF、WebP。一次最多 10 张，单张最多 20 MiB，合计最多 50 MiB。首次保存会把引用的草稿图片复制到文档旁的同名 `.assets` 文件夹。
- **定位原文**　对已保存的 Markdown 使用「标题转导图」。双击标题节点可跳到对应小节，点击「返回来源节点」可回到导图。同名小节可根据行号和正文预览重新绑定，之后请保存来源导图。
- **分享项目**　选择「文件 → 导出可编辑分享包…」，核对缺失文件和外部图片。ZIP 可包含节点关联的 Markdown、已打开关联文档的当前编辑、从节点新建的未保存草稿和引用的本地图片。普通超链接指向的文件不会自动打包。接收方完整解压后，用 MD 0.1.33 打开顶层 `.mdmap` 或 Markdown。日常仍需分别保存导图和文章。

**格式兼容性**　Windows 与 macOS 0.1.33 均可读取 v1 至 v7 的 `.mdmap`。带标题定位的导图使用 v7，Mac 0.1.31 与 Windows 0.1.32 最多读取 v6。分享这类导图前请确认接收方已升级。

## 文件与默认应用

将 MD 放入“应用程序”并打开一次后，可以在 Finder 中选中文件，按 `⌘I` 打开“显示简介”，在“打开方式”中选择 MD，点击“全部更改”。`.md`、`.markdown`、`.mdmap` 可以分别设置。MD 不会擅自覆盖其他软件的默认关联。[Apple 官方说明](https://support.apple.com/guide/mac-help/choose-an-app-to-open-a-file-on-mac-mh35597/mac)

MD 接收 Finder 发送的文档打开请求；重复打开同一文件会回到现有标签。重命名保留不覆盖已有文件的检查。导图仍引用独立 Markdown 文件；跨 Windows/Mac 分享时应将导图、Markdown 和图片放在同一资料目录，保留相对路径并完整解压。`C:\...` 等 Windows 绝对路径不能自动在 Mac 上定位。

检查更新只选择与当前系统、芯片相符的公开发布包。仍由用户手动检查和下载，不自动安装或重启。未发布 Mac 附件时，Windows 包不会被误报成可安装的 Mac 更新。

## 开发与验证

在对应芯片的 Mac 上运行：

```sh
npm ci
npm run package:mac -- --arch arm64
# Intel: npm run package:mac -- --arch x64
```

构建会使用已生成的 ICNS 图标、编译安全重命名辅助程序、设置 Finder 文档类型、关闭环境变量驱动的 Electron Node 启动，然后完成 ad-hoc 签名与校验。ZIP 保留应用中的可执行权限和符号链接。

GitHub Actions 使用 `macos-15`（arm64）及 `macos-15-intel`（x64），分别构建、检查架构/签名/元数据，并执行打包后应用的原生回归。每次运行的实际结论以对应工作流日志为准。自动化在 macOS 上运行也不代表已完成各种个人设备、外接屏幕和系统安全提示的人工验收。

## English

Download MD from the [shared 0.1.33 release page](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.33). The Mac preview requires macOS 13 Ventura or later. Choose arm64 for Apple Silicon and x64 for Intel. The [0.1.31 test record](VALIDATION-0.1.31-MACOS.md) covers the earlier preview.

Use Command+F to search Markdown or map titles and notes, including folded branches. Use Command+V to paste a screenshot into an editable Markdown document. Select Headings to map on a saved document, then double-click a heading node to jump to the section. Return to source node takes you back to the map.

Choose File → Export editable ZIP… to share linked documents, current edits, unsaved node drafts and local images. Check missing and external resources, extract the complete ZIP on the receiving computer and open the top-level map or Markdown file. Both Windows and Mac 0.1.33 support map versions v1 through v7. Heading locations require v7. Windows 0.1.32 and Mac 0.1.31 support up to v6.

Open the DMG, drag the complete MD.app into Applications, eject the disk image, and launch from Applications. ZIP users should extract the complete app first. No Node.js installation is needed. The preview is ad-hoc signed, without Apple Developer ID signing or notarization. Follow Apple's per-app approval guidance only after checking the source and checksum; do not disable system-wide protections.

Command shortcuts and native menus provide opening, saving, undo, redo and settings. Control+Tab switches document tabs. Closing the red window button hides the retained workspace; Dock activation returns to it. Command+Q quits after checking unsaved work. Settings and drafts remain in ~/Library/Application Support/MD. Choose MD as the default using Finder → Get Info → Open with → Change All for each extension.

Mac and Windows exchange the same document formats, but linked files must retain their relative directory structure. Windows absolute paths do not become Mac paths automatically. Manual update checks select only packages for the current platform and CPU architecture. Automated builds and native smoke tests use macOS 15 on both architectures; this is not certification of every supported OS and device.
