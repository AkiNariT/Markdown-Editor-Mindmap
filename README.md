<p align="center"><img src="assets/icon.svg" width="80" height="80" alt="MD"></p>

# Markdown-Editor-Mindmap（Markdown 可视化编辑与思维导图）

Markdown-Editor-Mindmap（简称 MD）是一款极简的 Markdown 桌面阅读与编辑器。直接编辑排版后的文字，也可以查看源码、双向对照，并用思维导图连接本地 Markdown 文件。

[English](README.en.md) · [所有版本](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases) · [更新记录](CHANGELOG.md) · [开发计划](ROADMAP.md) · [使用说明](README.txt)

## 下载预览版

找到你的设备，选一个文件下载即可。Windows 用户推荐单文件 EXE，Mac 用户推荐 DMG。

| 你的设备 | 推荐下载 | 可选下载 | 版本说明 |
| --- | --- | --- | --- |
| Windows 10 / 11（x64） | **[单文件 EXE](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.32/MD-Windows-x64-0.1.32.exe)** | [完整文件夹 ZIP](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.32/MD-Windows-x64-0.1.32.zip) | [0.1.32](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.32) |
| Mac · Apple 芯片（M 系列） | **[Apple 芯片 DMG](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.31/MD-macOS-arm64-0.1.31.dmg)** | [ARM64 ZIP](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.31/MD-macOS-arm64-0.1.31.zip) | [0.1.31](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.31) |
| Mac · Intel 处理器 | **[Intel DMG](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.31/MD-macOS-x64-0.1.31.dmg)** | [Intel x64 ZIP](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.31/MD-macOS-x64-0.1.31.zip) | [0.1.31](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.31) |

**不确定 Mac 选哪一行？** 打开苹果菜单 → [关于本机](https://support.apple.com/zh-cn/116943)。看到“芯片”一栏写着 Apple M 系列，选 Apple 芯片版。看到“处理器”一栏写着 Intel，选 Intel 版。

Mac 预览版需要 macOS 13 或更高版本。打开 DMG 后，将 `MD.app` 拖到“应用程序”文件夹。此版本未经 Apple 公证，系统可能阻止首次打开。项目已在 GitHub Actions 上完成[两种芯片的自动化测试](https://github.com/AkiNariT/Markdown-Editor-Mindmap/blob/v0.1.31/docs/VALIDATION-0.1.31-MACOS.md)，尚未在个人 Mac 上实测。

## Windows 更新

**0.1.32 Windows 公开预览版：** 新增在 Markdown 编辑模式中 Ctrl+V 粘贴截图或拖入图片。支持 PNG、JPEG、GIF、WebP，一次最多 10 张、单张 20 MiB、合计 50 MiB。草稿可先插图再保存；首次保存自动建立同名 `.assets` 文件夹，分享时与 `.md` 一并提供。图片保存在本机，不上传。详见 [图片粘贴与拖入说明](docs/IMAGE-PASTE.md) 和 [本版验证记录](docs/VALIDATION-0.1.32.md)。

**此前 Windows 0.1.30 更新：** 修复主节点、分支和多选节点在画布边缘拖不动，以及同列节点的直角连线错位。拖动时画布自动扩展，保留子节点跟随与连线避让；鼠标悬停不再被误当作拖动。画布与 SVG／PNG／PDF 导出使用相同的路由。详见 [更新记录](CHANGELOG.md) 与 [验证记录](docs/VALIDATION-0.1.30.md)。

## 开发方式

本项目主要借助 AI 工具开发。

## Windows 0.1.32 下载与运行

### 推荐：单文件版

**[下载 Windows x64 单文件版 EXE](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.32/MD-Windows-x64-0.1.32.exe)**

1. 将 `MD-Windows-x64-0.1.32.exe` 放到桌面或其他常用位置，也可以改名。
2. 双击即可使用。无需安装、管理员权限或额外下载运行环境。
3. 首次启动在 `%LOCALAPPDATA%\MD\Runtime` 准备运行缓存，后续启动复用完整缓存；缺失、截断或明确启动失败的缓存会用新副本替代。看到“正在打开 MD”时请等待，耗时取决于磁盘与系统负载。升级前先保存并正常退出旧版，再打开新版文件。

单文件约 **338 MB**，通过直接内嵌未压缩运行文件减少首次准备步骤，以较大的下载体积换取启动优化；不承诺首次启动在 2 秒内完成。运行缓存只存程序文件，不随退出删除；新版本或修复可能保留旧副本。需要清理时，先保存文档并退出所有 MD 实例，再删除上述运行缓存，下一次启动会重新准备。

设置与草稿仍保存在当前 Windows 用户的 `%APPDATA%\MD` 中；复制程序不会带走这些数据，文档仍需保存到自己的文件夹。如果已设置默认打开方式，移动或改名后请从新位置再次设置。

### 可选：完整文件夹版

**[下载 Windows x64 完整文件夹 ZIP](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/download/v0.1.32/MD-Windows-x64-0.1.32.zip)**

1. 解压整个 ZIP，双击其中的 `MD.exe`，无需安装 Node.js。
2. 保留程序目录内的 DLL、resources 等文件；ZIP 内的 `MD.exe` 需要这些配套文件，不能单独复制。
3. 升级时，将新版完整解压到独立目录，保存并正常退出旧版，再打开新版。同一用户配置只运行一个实例。

适配目标是 **Windows 10 / 11 x64**；已有原生桌面验证环境为 Windows 11 x64，尚未在独立 Windows 10 机器验证。当前下载为 **0.1.32 公开预览版**，便携包未签名，不含安装器。实际执行的检查与限制见 [本版验证记录](docs/VALIDATION-0.1.32.md)。[0.1.32 发布页](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.32) 提供六个附件：单文件 EXE、完整文件夹 ZIP、源码 ZIP、`SKILL.md`、`SKILL.en.md` 和 `SHA256SUMS.txt`。

默认打开方式：进入 **更多操作（…）→ 设置 → 设置默认打开方式**，为当前程序注册本机入口并打开 Windows 设置，再为 `.md` 和 `.markdown` 选择 MD。若注册失败，仍可点击“打开系统设置”手动选择；“复制程序路径”可用于系统文件选择框，“查看错误详情”会显示原因和错误代码。最终默认应用由 Windows 界面确认。升级或移动程序后，请从新位置重新设置。

单文件版注册的是你保存的外层 EXE；“复制程序路径”也复制这个文件的位置。

检查更新：打开 **更多操作（…）→ 检查更新**，或 **设置 → 检查更新**，在弹窗中点击检查。应用仅在你手动检查时读取本仓库的公开 GitHub 发布信息（包括公开预览版），显示当前版本、最新兼容 Windows x64 版本及纯文本更新说明。点击发布页按钮会在外部浏览器打开已核对的官方发布页；下载后按上面的步骤升级。应用不会在后台自动检查，也不会自动下载、安装或重启。关闭弹窗后可继续编辑和保存文档。

## 开发构建中的三个新功能

阅读 [MD 功能与快捷键使用手册](docs/USER-GUIDE.zh-CN.md)，可查阅 Markdown 编辑、导图操作和换电脑时的完整步骤。

下载开发版时，登录 GitHub，进入 [Windows 构建记录](https://github.com/AkiNariT/Markdown-Editor-Mindmap/actions/workflows/windows-package.yml?query=branch%3Amain)，打开最近一次成功且包含程序产物的 `main` 构建。在 **Artifacts** 中下载 `MD-Windows-x64-dev-…`，完整解压后运行 `MD.exe`。

- **把项目发到另一台电脑。** 打开导图，选择「更多操作 → 导出可编辑分享包…」。ZIP 顶层的 `.mdmap` 是入口，`documents/` 存放节点关联的 Markdown，`assets/` 存放引用的本地图片。已打开文档的最新编辑和从节点新建的未保存草稿也会进入导出副本。接收方完整解压后，用这个开发构建打开导图即可继续编辑。直接从 Markdown 导出时，入口是顶层的 Markdown 文件。
- **从导图回到原文。** 对已保存的 Markdown 使用「标题转导图」，双击生成的标题节点即可跳到对应小节并短暂高亮。同名小节调整顺序后，会按章节内容辨认；有多个可能位置时，可按行号和正文预览选择，也可重新绑定节点。这类新导图使用 v7，公开版 0.1.32 最多读取 v6。旧导图和手动关联仍可在新构建中打开。
- **沿着分享的导图阅读。** 在导图中按 `Ctrl+F` 查找节点标题和备注，包括折叠分支中的节点。打开关联文章后，点「返回来源节点」继续阅读原分支。
- **在文章中查找。** 按 `Ctrl+F` 输入文字，`Enter` 和 `Shift+Enter` 切换匹配，`Esc` 关闭并回到原阅读位置。对照模式查找当前操作的一侧。

导出会先列出缺失文件或外部图片，可取消并补齐，也可继续导出已有资料。Markdown 正文里的普通文件超链接保留原文。需要随包发送的 Markdown 请关联到导图节点。平时按 `Ctrl+S` 仍分别保存导图和 Markdown。

## 功能

| 功能 | 支持内容 |
| --- | --- |
| 阅读与编辑 | 所见即所得编辑；标题、列表、待办、引用、表格、图片、代码块；语法高亮 |
| 本地图片 | 编辑时粘贴截图或拖入图片；草稿先插图再保存，自动管理同名 `.assets` 文件夹 |
| 源码与对照 | 查看完整 Markdown；双向编辑、实时预览、共享撤销重做 |
| 多文档 | 独立标签、阅读位置、编辑状态、缩放和未保存内容；提前命名文件 |
| 思维导图 | 拖动对齐与多选移动、连线避让、三种连线、三档宽度、完整长标题与备注、关系线样式、折叠与整理布局 |
| 导图外观与导出 | 固定配色、六种整图风格；SVG／PNG／PDF，原图比例／16:9／16:10／A4 横向，总览加分章 |
| 标题转导图 | 按 Markdown 标题层级创建新导图，保留原文档；已保存的源文件可关联到节点 |
| 导图文件关联 | 关联本地 Markdown；星标打开；双击未关联节点先写草稿，首次保存后关联 |
| Windows 默认应用 | 注册当前便携版；打开系统设置、复制程序路径与查看错误详情；用户确认默认值 |
| 本地恢复 | 草稿备份与重启恢复；原文件仍需显式保存 |
| 检查更新 | 手动查询公开版本与更新说明；在浏览器打开官方发布页 |
| 外观与语言 | 浅色／黑色外观，简体中文／English，Ctrl+滚轮缩放 |
| SKILL 模板 | 按钮打开中英文模板；编辑名称、用途和正文；保留 YAML 文件头 |

思维导图保存为 `.mdmap`。新增连线样式、节点宽度、备注和关系线外观使用 **v6 格式，需要 MD 0.1.29 或更新版本**。旧 v1 至 v5 导图仍可读取；仅含 v5 整图风格的文件最低读取版本仍为 MD 0.1.22。旧配色保留，便签和双线以经典造型显示。分享导图时请同时提供其关联的 Markdown 文件，并保留相对目录结构；导图不内嵌关联文件的正文。

## 使用与限制

- `Ctrl+O` 打开，`Ctrl+S` 保存，`Ctrl+Shift+S` 另存，`Ctrl+N` 新建。
- `Ctrl+Shift+E` 切换阅读／编辑；`Ctrl+滚轮` 缩放，`Ctrl+0` 恢复 100%。
- 点击顶部文件名可命名。导图编辑时，画布内的 `F2` 编辑当前节点文字或连接说明。
- 拖动导图节点接近其他节点所在行或列时，显示蓝色虚线并吸附；拖远脱离，按住 `Alt` 暂停吸附。`Ctrl`／`Shift` 点击多选后，松开修改键再拖动整组；父子同选不会重复移动。松手或取消后参考线消失。
- 主节点、分支和多选组拖过原画布左边或上边时，画布自动扩展，子节点继续跟随；鼠标未按键的悬停不会改变拖动位置。直角分支在无障碍的同一列间通道使用统一转折位置，遇到节点时仍会绕行。
- 连线避让与拖动对齐不会自动重排整张导图；请为节点留出连接空间，完全重叠的节点仍可能遮挡连线。大型复杂导图仍有路由计算成本。
- 点击“整理布局”可清除整图手动偏移并按可见分支紧凑排列，折叠状态保留，可撤销。导图“导出”支持当前可见图，或总览加各章；SVG／PNG 分文件编号，PDF 合并为多页。导出使用浅色主题与白色页面，PNG 最多约 1600 万像素、单边 8192 像素。
- 简体中文／English：右上角 **… → 设置 → 语言**。
- 支持 UTF-8；单份文件最大 8 MB。部分 Markdown 扩展不能完整可视化编辑，检测到后会要求另存副本；源码模式可保留原始标记。
- Mermaid、数学公式暂不提供图形渲染。完整兼容范围见 [使用说明](README.txt)。

## 隐私、许可与声明

MD 不内置账户同步、文档上传或遥测功能。文档、设置与恢复记录保存在本机。手动检查更新会连接 `api.github.com`，GitHub 可接收 IP 地址及正常请求元数据；检查不会发送文档、文件路径、草稿或账户令牌。文档中的远程图片仍会请求相应服务器，网页链接与更新发布页可打开外部浏览器。详见 [隐私与数据说明](PRIVACY.md)。

项目沿用 [MIT License](LICENSE)，保留既有版权声明。第三方依赖使用各自许可证，详见 [第三方许可](THIRD_PARTY_NOTICES.txt)；Electron／Chromium 许可随便携包提供。预览版的使用边界与无担保条款见 [项目声明](NOTICE.md)。

## 从源码运行

在 Windows 上使用 Node.js 24.15.0 和 npm：

```powershell
npm ci
npm run build
npm start
```

```powershell
node --test --test-concurrency=1 tests/*.test.mjs
npm run package
npm run package:portable
```

`npm run package` 生成 `.packaged/MD-win32-x64` 文件夹版；`npm run package:portable` 先构建文件夹版，再生成 `.packaged/portable/MD-Windows-x64-版本号.exe`。首次安装依赖或构建可能下载运行时及打包工具，已生成的单文件程序启动时不需要联网下载组件。运行测试和原生桌面检查的方法见 [贡献指南](CONTRIBUTING.md)；本次实际执行的检查见 [0.1.32 验证记录](docs/VALIDATION-0.1.32.md)，历史检查保留在对应版本文件中。

## 维护与反馈

源码在 `main` 分支持续维护，公开下载按版本标签发布。问题和功能建议请使用 [Issues](https://github.com/AkiNariT/Markdown-Editor-Mindmap/issues)，提交代码前请阅读 [贡献指南](CONTRIBUTING.md)。更新过程和格式兼容要求见 [发布维护说明](docs/RELEASING.md)。安全问题请按 [安全报告说明](SECURITY.md) 私下报告。
