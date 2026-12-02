# KuroCat Private

Windows 10/11 x64 桌面打字猫，基于 KuroCat v5.1.8 的 Canvas 2D、Three.js 3D 渲染器和六款猫咪皮肤。这个分支使用独立的 Windows 宿主。上游原版说明见 [README.upstream.md](README.upstream.md)。

双击 `KuroCat-Private.exe` 启动。系统需要 Microsoft Edge WebView2 Runtime。按住猫拖动，轻点摸猫；右键猫或系统托盘图标可暂停键盘感应、切换 2D、换猫和退出。偏好只在当前进程内生效。

## 数据如何流动

- 宿主订阅本会话的键盘活动。每次收到 Windows 的输入通知时只检查消息类型，每 90 毫秒最多发送一个空事件。渲染器按固定顺序选择动画落点。按下与松开都可能触发通知，动画不代表实际键位或准确次数。暂停会撤销设备注册。
- 鼠标互动限于桌宠窗口。宿主不查询其他窗口的焦点、标题、密码框、屏幕内容或剪贴板，也不记录输入。
- 安装包中使用的 Windows 入口仅包含动画、托盘及窗口操作。应用没有 MCP、OBS、Agent Hooks、自动更新、遥测和开机自启代码。资源均内嵌。系统 WebView2 运行时由 Microsoft 单独维护，可能创建自己的缓存或执行系统级联网操作。

## 构建 Windows x64

在具备 Node.js、Rust stable 的 MSVC x64 工具链和 Visual Studio C++ Build Tools 的 Windows 系统上运行以下命令。

```sh
npm ci
npm run build:private-windows
```

输出为 `private-windows/src-tauri/target/release/kurocat-private.exe`。Windows 上的 `npm run tauri:build` 同样使用这个宿主。独立编译桌宠页面可运行 `npm run build:private-web`。仓库中的 Android、Linux 和 macOS 入口仍对应上游实现。

[上游项目](https://github.com/qianyiai/KuroCat) · [许可](LICENSE)
