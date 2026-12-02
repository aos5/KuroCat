# KuroCat 离线版

基于 KuroCat v5.1.8 的完整 Windows 10/11 x64 桌宠。保留原有 3D/2D 渲染、真实键位与鼠标联动、密码框捂眼、皮肤、手柄、多屏、托盘和本机 AI/直播接口。右键小猫或托盘图标即可设置。

桌宠使用内嵌页面和本地素材。这个分支移除了上游的在线更新检查、下载、安装和发布页入口；Windows WebView2 仅加载本地应用资源。OBS 浏览器源、本机 HTTP MCP、stdio MCP 和 Agent Hooks 继续可用。HTTP 服务绑定回环地址。用户连接的 AI 客户端或开启推流的 OBS 各自管理向外发送的数据。系统 WebView2 的安装和系统级更新由 Windows 管理。

下载本分支的 Windows 构建产物，解压后双击 `KuroCat.exe`。需要已经安装 Microsoft Edge WebView2 Runtime。已有原版时请先从托盘退出；为兼容已有皮肤与设置，本版沿用原版的本地数据目录和单实例机制。

右键桌宠或托盘图标，在角色列表中选择「小圆宝」。它有琥珀色眼睛、粉鼻、白鼻梁和白袜，支持 2D、3D 和换班动画。

## 从源码构建

在 Windows x64 上准备 Node.js、Rust stable、MSVC C++ Build Tools 和 WebView2，再运行以下命令。

```sh
npm ci
npm run tauri -- build --no-bundle
```

产物为 `src-tauri/target/release/KuroCat.exe`。运行时不需要 Node 或 Rust。编译时需要获取依赖。其他平台的发行产物没有在本次 Windows 交付中验证。

[上游功能说明](README.upstream.md) · [源码许可](LICENSE)
