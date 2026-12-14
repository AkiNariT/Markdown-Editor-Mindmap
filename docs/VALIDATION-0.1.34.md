# MD 0.1.34 预览版验证记录

[Windows x64、Apple 芯片 Mac 和 Intel Mac](https://github.com/AkiNariT/Markdown-Editor-Mindmap/releases/tag/v0.1.34) 的发布包都来自[提交 347666d](https://github.com/AkiNariT/Markdown-Editor-Mindmap/commit/347666da0f8b0c05c767106c26c94df2e7f32248)。每台电脑只需下载一个对应的文件。

## macOS

[Mac 构建和测试](https://github.com/AkiNariT/Markdown-Editor-Mindmap/actions/runs/49210468021) 的四个任务均通过。

| 系统 | 架构 | 验证结果 |
| --- | --- | --- |
| macOS 15 | Apple 芯片 arm64 | 585 项通过，0 项失败，16 项跳过。DMG、ZIP 和打包后测试通过 |
| macOS 15 | Intel x64 | 585 项通过，0 项失败，16 项跳过。DMG、ZIP 和打包后测试通过 |
| macOS 26.7.3 | Apple 芯片 arm64 | 复用上方 arm64 ZIP，7 项文件测试及打包后应用测试通过 |
| macOS 26.7.3 | Intel x64 | 复用上方 x64 ZIP，7 项文件测试及打包后应用测试通过 |

macOS 15 的计数来自每种架构各自执行的 601 项测试。另在默认卷和区分大小写的 APFS 卷上分别运行 7 项文件测试，两个架构都全部通过。打包检查覆盖架构、最低系统版本、临时签名、ZIP 解压、DMG 挂载和校验值。

在两代系统的两种架构上，测试使用 GitHub 托管 Mac 的系统剪贴板，通过 Electron 的 `webContents.paste()` 粘贴中文文本和 PNG，再核对保存后的像素与跨目录另存结果。还检查了 Finder 冷启动打开文件、原生菜单命令、语言切换，以及调用 macOS 退出命令后取消退出时能否保留草稿。

## Windows

[Windows 发布构建](https://github.com/AkiNariT/Markdown-Editor-Mindmap/actions/runs/49210468038) 验证了打包内容、Electron 启动配置以及单文件版和文件夹版的 8 组启动场景。发布提交在本机另通过 100 项菜单、应用生命周期、默认打开方式、打包和检查更新测试。

本机完整测试在[前一提交 a4a9a2b](https://github.com/AkiNariT/Markdown-Editor-Mindmap/commit/a4a9a2b279252f01241d3daba49b2a68e480fad7) 执行，594 项通过、0 项失败、7 项跳过。随后仅调整了 Mac 默认应用辅助程序的 Objective-C 实现。

## 发布与更新

- [发布任务](https://github.com/AkiNariT/Markdown-Editor-Mindmap/actions/runs/49212000851) 汇集了 14 个附件。发布前逐项比对了 SHA256SUMS.txt 和其余 13 个附件的 GitHub 摘要，并核对两份 Mac 构建记录中的架构、版本、提交、签名类型及包摘要。
- 公开后，未登录访问六个下载链接的 HTTP HEAD 请求均返回 200，文件大小与发布记录一致。中英文首页的三个设备选项与发布页一致。
- 将 GitHub 公开发布列表传给应用的更新检查模块，三种设备上的 0.1.33 均报告 0.1.34 可用，0.1.34 均报告已是当前版本。

## 仍需实际设备确认的范围

- Mac 版最低要求为 macOS 13。本轮未在 macOS 13、14 或个人 Mac 上实测。临时签名未经过 Apple Developer ID 签名和公证，系统可能限制首次打开。参见 [Mac 指南](MACOS.md)。
- 自动化没有更改系统默认应用，未验证个人电脑上的系统确认弹窗和最终关联结果。退出测试通过原生菜单命令触发，未实按 ⌘Q。
- Windows 版未签名，未在独立的 Windows 10 设备上测试。
