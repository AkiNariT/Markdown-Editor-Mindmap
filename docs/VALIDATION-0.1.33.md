# MD 0.1.33 发布验证记录

三个下载版本来自同一份[源码](https://github.com/AkiNariT/Markdown-Editor-Mindmap/commit/b0f214a7c1e791440e3c5a0b3d4dbcfdfa2d1550)。用户按设备下载一个文件即可，安装包和校验清单见 [v0.1.33 发布页](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.33)。

| 构建目标 | 通过 | 失败 | 跳过 | 发布包 |
| --- | ---: | ---: | ---: | --- |
| Windows x64 | 582 | 0 | 7 | 单文件 EXE、完整文件夹 ZIP |
| macOS arm64 | 573 | 0 | 16 | DMG、ZIP |
| macOS x64 | 573 | 0 | 16 | DMG、ZIP |

表内数字统计各平台的 `node --test --test-concurrency=1 tests/*.test.mjs`。Windows 数据来自本机，macOS 数据来自两台原生 GitHub Actions 运行器。不同平台跳过了各自不适用的测试。以下打包后测试单独执行。

### Windows

[Windows 构建与启动记录](https://github.com/AkiNariT/Markdown-Editor-Mindmap/actions/runs/49204371315) 包含程序打包、Electron fuses、程序包内图片与分享模块及启动检查。文件夹版和单文件版各验证了正常环境、带 `ELECTRON_RUN_AS_NODE`、带 `NODE_OPTIONS` 和两者并存的环境，8 组均通过。

本机另在[合并提交](https://github.com/AkiNariT/Markdown-Editor-Mindmap/commit/626080814e0cfbd1905d4292b1031ef71fc31844) 的 Windows 文件夹版上验证另存与图片历史、可编辑分享包、文章查找、导图查找、返回来源导图和标题定位。后续跨系统绝对路径修复由表中的测试和最终发布构建覆盖。

### macOS

[Mac 构建与原生测试记录](https://github.com/AkiNariT/Markdown-Editor-Mindmap/actions/runs/49204371287) 分别使用 Apple 芯片和 Intel 运行器。每种架构均在打包后的应用中检查 Finder 打开、菜单与语言切换、图片粘贴、保存与跨目录另存、改名与关联、文档与导图查找、分享包导出、隐藏与重新激活、退出前的保存保护。两种架构的文件安全检查均在默认卷和区分大小写的 APFS 卷上各通过 7 项。构建还检查了架构、应用签名、ZIP 解压、DMG 挂载及哈希值。

### 验证范围

- Windows 版未签名。Windows 10 是目标平台，本轮未在独立 Windows 10 设备上验证。
- macOS 要求 13 或更高版本。原生自动化使用 macOS 15 运行器，未在用户个人 Mac 或 macOS 13、14 上实测。使用 ad-hoc 签名，没有 Developer ID 签名和 Apple 公证。
- 图片粘贴使用合成剪贴板事件。快捷键测试包括页面键盘事件、原生菜单命令及应用退出流程，未验证系统级 ⌘Q 或真实系统剪贴板。
