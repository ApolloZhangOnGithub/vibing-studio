<div align="center">

<img src="ui/img/app-icon-512.png" width="88" height="88" alt="Vibing Studio" />

<h1>Vibing Studio</h1>

<p><strong>面向所有编程 Agent 的原生桌面工作台——把纯正的 TUI 体验带进现代多窗格应用。</strong></p>

<p>
  <img src="https://img.shields.io/badge/macOS-14%2B%20Swift%20Native-18181b?style=flat-square" alt="macOS 14+ 原生 Swift" />
  <img src="https://img.shields.io/badge/Windows-x64-18181b?style=flat-square" alt="Windows x64" />
  <img src="https://img.shields.io/badge/Linux-AppImage%20%7C%20.deb-18181b?style=flat-square" alt="Linux AppImage 与 deb" />
  <img src="https://img.shields.io/badge/iOS-17%2B%20Dynamic%20Island-18181b?style=flat-square" alt="iOS 17+ 灵动岛" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-18181b?style=flat-square" alt="MIT 许可证" /></a>
</p>

<p>
  <a href="#下载桌面版"><strong>下载最新版</strong></a> &nbsp;&middot;&nbsp; <a href="#支持的-agent-与连接器">连接器</a> &nbsp;&middot;&nbsp; <a href="#核心能力">核心能力</a> &nbsp;&middot;&nbsp; <a href="#架构设计">架构设计</a> &nbsp;&middot;&nbsp; <a href="#安装与上手">安装</a> &nbsp;&middot;&nbsp; <a href="#从源码构建">源码构建</a> &nbsp;&middot;&nbsp; <a href="README.md"><strong>English</strong></a>
</p>

<img src="docs/assets/hero.png" alt="Vibing Studio 分屏工作台同时运行 Claude Code 与 Codex" width="100%" />

</div>

<br />

当 **Claude Code**、**Codex**、**Google Antigravity**、**DeepSeek Harness** 与 **pi** 散落在十几个终端窗口里时，并行跟进任务、核对代码 diff 或续接昨天的会话都会变得极其割裂。**Vibing Studio** 将本机与远端主机的所有编程 Agent 会话汇聚到一个轻快统一的原生工作台中——直接读取各工具的原生磁盘记录，零锁定、零迁移；既保留原汁原味的 **TUI** 视图，也能一键切换至结构化 **GUI**；同时内建进程级活动监视器、代码编辑器、持久化 WebGL 终端、内置浏览器与远程桌面。

在 macOS 上，Vibing Studio 完全基于 **Swift 5 + AppKit + WKWebView** 原生构建，不依赖 Electron。

---

## 为什么选择 Vibing Studio

- **连接器、视图与工作区三层解耦** — 任意受支持的 Agent 连接器都可在 **终端视图（TUI）** 与 **图形视图（GUI）** 之间即时切换，整个窗口支持在 **VS Code 风格**（`⌃⌘1`）与 **Claude Desktop 风格**（`⌃⌘2`）间自由切换。
- **为并行工程而生** — 标签页支持任意方向拖拽分屏；单个会话内部还可拆分为多个过滤视图（例如正文与原始工具流并排）；支持固定标签、后台悬停实时预览与调度中心式 **标签页概览**（`⇧⌘\`）。
- **本地优先、零锁定** — 直接读取各工具的原生目录（`~/.claude`、`~/.codex`、`~/.dsh`、`~/.pi/agent`），消息经由各工具自己的 CLI 或本机守护进程发送。对话记录、配置文件、Hooks 与 API 凭证全部留在本机。
- **完整的研发闭环** — 点击回复中的相对路径直接跳转至对应文件与行号；按会话追踪子进程树与整机 CPU / GPU / 内存负载；内建持久化终端、多媒体与文档预览，并支持跨设备远程接管 Mac、Linux 与无头服务器。

---

## 支持的 Agent 与连接器

Vibing Studio 自动探测本机已安装的命令行工具（`claude`、`codex`、`agy`、`dsh`、`pi`），在主侧栏按工作目录实时同步会话树。

| 连接器 | 本机数据与通信协议 | 会话控制与实时交互 | 生态检查与专属能力 |
| :--- | :--- | :--- | :--- |
| **Claude Code** | `~/.claude/projects`、`stream-json`、`--bg` UNIX 守护进程套接字 + 虚拟 xterm 镜像 | 新建、恢复、接管 `--bg` 后台任务、`Ctrl+B` 转入后台、`Shift+Tab` 切换权限模式、消息排队（`Ctrl+X Ctrl+S` 立即发送、`↑` 取回编辑）、`Esc` 中断 | 多级子 Agent 树、`5h`/`7d` 额度与上下文弹框、`~/.claude/settings.json` 编辑器，内建 Hooks / MCP（含连通测试）/ 插件 / 技能 / 斜杠命令面板 |
| **Codex** | `~/.codex/sessions`（`.jsonl`/`.zst`）、`app-server` 双向 WebSocket RPC、`state_5.sqlite` 离线索引 | 新建、恢复、`/fork`、当前回合追加引导（`Enter`）、**Tab 排队**（`Tab`）、`/compact`、`/review`、`/goal`、`/diff`、`/mcp`、`/prompts:<名称>`、`Esc` 中断 | 模型目录与每会话推理强度切换、账号限额读数、`~/.codex/config.toml` 插件与 MCP 检查 |
| **Google Antigravity** (`agy`) | 本机 JSONL 与 SQLite 步骤存储、常驻无头 `agy acp` 套接字、macOS 终端 / iTerm2 TTY 桥接 | 新建、恢复、图片附件、实时思考流、原生 **`/rewind`**（仅回退对话或同时恢复文件改动）、**`/rename`**、`/model`、`/effort`、`/goal` | 子 Agent 工作流树（`工作流 → task → 子会话`）、后台任务与定时唤醒追踪、额度与上下文面板 |
| **DeepSeek Harness** (`dsh`) | `~/.dsh` zstd v4 压缩会话 + 内置 `@vibing-studio/dsh-connector` Cordis IPC 插件 | 新建与续聊（桌面版未运行时自动拉起无头模式）、自动计算统一 edit diff、模型与推理强度切换 | TTFT / TPS 与缓存命中率、上下文构成明细、账户余额显示 |
| **pi** | `~/.pi/agent/sessions` 树状 JSONL、`pi -p --mode json` | 新建与续聊、自动跟随 `/tree` 分支切换、图片附件、`/name`、`/model`、思考强度切换 | `~/.pi/agent` 下的包、扩展、技能与提示词模板检查 |

> 内置可选的 **Studio 全局助手** 可跨会话编排工作台与其它 Agent（支持 `AgentActivity`、`ReadAgent`、`CreateAgent`、`InterruptAgent`、`OpenTab`、`SetLayout` 等工具），默认关闭，按需启用。

**联系另一个本机会话**：在已启用连接器的 Codex，或由 Studio 新建、接管的 Google Antigravity 会话里说「请把构建结果发给 Studio 里的『发布检查』会话，请它回复这里」。把「发布检查」换成收件会话的标题。消息和回信都出现在各自原来的会话中。[接入方式](#本机会话间投递)

---

## 核心能力

### 同一会话，双重视角 —— TUI 与 GUI

任意会话均可实时切换 **终端视图（TUI）**（完整保留逐行着色 diff、折叠后的 `Searched / Read` 工具组、退出码预览与回合计时）与 **图形视图（GUI）**（结构化折叠工具卡片与舒展的正文排版）。需要对照阅读时，还可将单个标签页拆分为最多 **6 个独立过滤视图**（如仅正文与纯工具流并排），共享同一个输入框。

<table>
  <tr>
    <th width="50%">终端视图（TUI）</th>
    <th width="50%">图形视图（GUI）</th>
  </tr>
  <tr>
    <td><img src="docs/assets/view-tui.png" alt="Vibing Studio 终端视图：逐行着色代码 diff 与工具摘要" /></td>
    <td><img src="docs/assets/view-gui.png" alt="Vibing Studio 图形视图：结构化工具卡片与排版正文" /></td>
  </tr>
</table>

### VS Code 与 Claude Desktop 双工作区风格

既可以使用高信息密度的多窗格工作台（**VS Code 风格**，`⌃⌘1`），也可以一键切到 **Claude Desktop 风格**（`⌃⌘2`）——左侧按连接器分组的会话栏、中央专注对话、右侧可随时开关的终端 / 后台任务 / 浏览器 / 文件卡片。内置 **6 套配色方案**（含 `#1E1E1E` 炭灰深色与 Solarized）、**10 套代码高亮主题**、自定义 JSON 主题、**禅模式**（`⌘K Z`）以及完整的 **简体中文 / 英文** 界面。

<p align="center">
  <img src="docs/assets/style-claude-desktop.png" alt="Vibing Studio 的 Claude Desktop 风格工作区" width="100%" />
</p>

### Agent 活动监视器与整机资源遥测

清楚掌握每个正在运行的 Agent 在做什么、消耗了多少系统资源。**活动监视器**按连接器分组展示活跃会话，点击任意会话即可就地展开其**子进程明细表**（进程名、PID、运行时长、CPU、内存，悬停查看完整命令行）；支持切换至 **1 分钟 – 24 小时交互式时间线**排查工具并发与上下文压缩瓶颈；底部每秒刷新 **CPU、GPU、内存、磁盘、网络与电池** 实时曲线。

<p align="center">
  <img src="docs/assets/activity-monitor.png" alt="Vibing Studio 活动监视器：展开的子进程表与实时系统资源曲线" width="100%" />
</p>

### 内建文件浏览、原生多媒体预览、持久化终端与浏览器

在 Agent 回复中点击任意相对路径，Studio 会结合该会话的工作目录自动定位并在侧边打开对应文件、直达行号；文件在外部被重命名时，已打开的标签页通过 inode 自动跟随路径变化。

<p align="center">
  <img src="docs/assets/files-code.png" alt="Vibing Studio 分屏视图：文件树、Claude Code 对话与语法高亮的 Rust 源码" width="100%" />
</p>

- **文件树与访达**：内置 Seti 图标文件资源管理器，并提供完整四视图 **访达**（图标 `⌘1`、列表 `⌘2`、分栏 `⌘3`、画廊 `⌘4`）与 **空格键快速查看**，同时支持按项目目录浏览文件的「访达」与浏览会话的「Agent Finder」。
- **原生文档与媒体查看器**：**CodeMirror 6** 代码编辑器（默认只读，可切换编辑并 `⌘S` 保存）、**Markdown** 排版预览与支持触控板双指缩放的 **Mermaid** 流程图、原生 **PDF**、基于 macOS Quick Look 的 **Office 与 iWork** 文档预览（`docx` / `xlsx` / `pptx` / `pages` / `numbers` / `key`）、平滑缩放平移图片查看器、基于 **AVKit** 的硬件解码本地视频播放（`mp4` / `mov` 大文件按需秒拖）、内嵌回环 **JupyterLab**（`.ipynb`），以及针对数兆以上 **JSONL** 日志的分页查看器。
- **持久化 WebGL 终端**：基于 **xterm.js WebGL** 渲染的真登录 PTY 终端。具名终端关闭标签页或刷新界面后仍在后台持续运行（类 tmux 断开与重连，支持 2 MB 滚动历史回放），并支持 `OSC 7700`（`tcb` 命令）向 Studio 推送结构化任务与状态块。
- **原生内置浏览器**：在 macOS 上以原生 `WKWebView` 嵌入标签页（`⌘L` 智能地址栏），支持 Safari 网页检查器且无 iframe 跨域限制，直接在 Agent 旁边调试 `localhost` 服务或查看 TensorBoard。

### 跨连接器收藏与出处回溯

在任意对话消息上右键即可**收藏**整条内容，或在长对话中打上橙色**标记**。**收藏**页支持跨所有连接器统一检索保存过的提示词、结论与标记，完整保留来源连接器、会话、目录与时间戳；支持行内备注、一键复制带出处的 Markdown 引用，或直接**跳到原处**高亮定位历史回合。

<p align="center">
  <img src="docs/assets/favorites.png" alt="Vibing Studio 收藏视图，汇集 Claude Code、Codex、Antigravity 与 DeepSeek Harness 的关键回复" width="100%" />
</p>

### 跨设备协同与内建远程桌面

- **macOS 原生版（`app/`）**：纯 Swift 5 + AppKit + WKWebView，支持安全隔区 **触控 ID** 设备密钥登录、面向本地助手的 Seatbelt 沙盒、系统通知与程序坞角标，以及保留系统权限的原地热更新。
- **iOS / iPadOS 版（`ios/`）**：通用 SwiftUI + WKWebView 原生应用，经中转连接你的 Mac 或 Linux 主机，内置 **灵动岛与锁屏实时活动（Live Activities）**，无需打开 App 即可随时查看正在运行的 Agent 状态、计时与最新输出。
- **Linux 无头服务器版（`server/`）**：面向远端 GPU / 开发机的零桌面守护进程（`vibing-studio-server`），在 **设备 → 添加服务器** 中复制一条配对命令即可完成安装——无需 root，自带 Node 运行时，自动配置 systemd / cron 开机自启与定时自更新。
- **内建远程桌面（`rdp.js`、`macdesk.js`）**：集成静态链接的 **FreeRDP 3** 客户端（`vs-rdp`，支持 macOS 钥匙串凭据、`.rdp` 导入、H.264/AVC444、剪贴板与音频）连接 Linux / Windows 桌面；同时支持基于 `ScreenCaptureKit` + `VideoToolbox` 的 **Mac 对 Mac 硬件 H.265 / H.264 屏幕共享**，无需开启系统 VNC 即可在标签页内直接操控另一台 Mac。
- **可选实时翻译**：按需将 Agent 的任务清单、思考过程与回复翻译为 7 种语言（中、英、日、韩、法、德、西），自动保留代码块与标识符，配备三级缓存。

---

## 架构设计

<p align="center">
  <img src="docs/assets/architecture.svg" alt="Vibing Studio 分层架构图" width="100%" />
</p>

### 仓库结构

| 目录 | 职责说明 |
| :--- | :--- |
| `app/` | macOS 原生应用（**Swift 5 + AppKit + WKWebView**）：本地桥接（`Local.swift`、`ClaudeCode.swift`）、原生浏览器与 AVKit 视图（`WebPanes.swift`）、静态链接 FreeRDP 助手（`RdpPanes.swift`、`Helpers/vs-rdp.c`）、Mac 对 Mac H.265 屏幕共享（`ScreenShare.swift`）、触控 ID 设备密钥（`AuthKey.swift`）、原地更新器（`AppUpdate.swift`）。 |
| `ui/` | 跨平台共享工作台界面（`terminal.html`）：TUI 引擎（`live.js`）、GUI 外壳（`studio/gui.js`）、工作区框架（`studio/studio.js`、`claudeapp.js`）、各连接器（`claude.js`、`codex.js`、`ext.js`、`dsh.js`、`pi.js`）、活动监视器（`trace.js`）、访达（`dash.js`）、收藏（`clips.js`）、远程桌面（`rdp.js`、`macdesk.js`）以及内置的 CodeMirror 6 / xterm.js / Mermaid。 |
| `windows/` | 将共用的 Electron 桌面应用打包为 Windows x64 安装程序。 |
| `linux/` | Linux 桌面版（Electron + `@lydell/node-pty`），实现完全一致的 `window.nadosNative` v1 桥协议，打包 `x64` 与 `arm64` 的 `AppImage` 和 `.deb`。 |
| `ios/` | iPhone / iPad 通用原生应用（**SwiftUI + WKWebView** + `Widget/VSIslandWidget.swift` 灵动岛实时活动组件）。 |
| `server/` | Linux 无头服务器守护进程（`vibing-studio-server`）及带校验的一键安装脚本（`install.sh`）。 |
| `web/` | 可选且可自部署的 Cloudflare Workers 后端（静态界面托管、GitHub OAuth / 通行密钥 / P-256 设备认证、D1 同步、Durable Object 多设备中转、可选翻译缓存）。 |
| `tools/` | 编译打包、本地证书签名、FreeRDP 静态构建、发布流水线、无头浏览器冒烟测试与隔离式 macOS 端到端回归测试（`tools/e2e/run.py`）。 |

---

## 安装与上手

### 下载桌面版

在仓库首页选择 **Releases**，按下表下载与你的平台和架构相符的安装包。

| 平台 | 处理器架构 | 安装包文件 | 说明 |
| :--- | :--- | :--- | :--- |
| **macOS 14+** | Apple 芯片（M 系列） | `Vibing-Studio-*-macOS-AppleSilicon.zip` | 解压后将 `Vibing Studio.app` 拖入「应用程序」 |
| **macOS 14+** | Intel（x86_64） | `Vibing-Studio-*-macOS-Intel.zip` | 解压后将 `Vibing Studio.app` 拖入「应用程序」 |
| **Windows** | x64 | `Vibing-Studio-*-Windows-x64-Setup.exe` | 运行安装程序，为当前 Windows 用户安装。 |
| **Linux** | x86_64 | `Vibing-Studio-*-Linux-amd64.deb` / `x86_64.AppImage` | `sudo apt install ./Vibing-Studio-*.deb` 或 `chmod +x` 直接运行 |
| **Linux** | ARM64 | `Vibing-Studio-*-Linux-arm64.deb` / `arm64.AppImage` | AppImage 版本支持自动检查并原地更新 |

Windows 版内置本机 PowerShell 终端和文件浏览器。使用 Agent 前，请先安装并登录对应的 Windows CLI。调用 Bash 的工作流还需要 Git for Windows。

### 三步开始使用

1. **确保本机已安装并登录至少一个编程 Agent**（如 `claude` 或 `codex`）。
2. **启动 Vibing Studio** — 已安装的连接器会自动识别，也可在 **设置 → 连接器**（`⌘,`）中手动开关与配置。
3. **点击左侧 Agents 树中的任意会话** 即可阅读完整记录、继续对话，或将标签页拖至一侧进行分屏对比。

### Linux 无头服务器接入

如需接管远端 Linux 主机（`x86_64` 或 `arm64`，`glibc ≥ 2.28`，无需桌面环境或 root 权限），在 Vibing Studio 中打开 **设备 → 添加服务器**，在目标机器上执行生成的一次性配对命令（`curl -fsSL <服务地址>/s/<一次性口令> | sh`）即可。安装后可通过 `vibing-studio-server status | logs | update` 管理服务。

---

## 常用快捷键

<details open>
<summary><strong>工作台与对话快捷键速查</strong>（点击展开或收起）</summary>

| 范围 | 快捷键 | 功能 |
| :--- | :--- | :--- |
| **工作区** | `⌘T` / `⌘W` | 新建会话 / 关闭标签页 |
| | `⇧⌘P` / `⌘P` | 命令面板 / 快速打开 |
| | `⌘B` / `⌥⌘I` / `⌘J` | 切换主侧栏 / 辅助侧栏 / 底部面板 |
| | `⇧⌘\` / `⌥⌘\` | 标签页概览（调度中心） / 应用 Exposé |
| | `⌃⌘1` / `⌃⌘2` | 切换 VS Code 风格 / Claude Desktop 风格 |
| | `⌘K Z` | 切换禅模式 |
| | `⌘L` / `⌘Y` / `⌘,` | 智能地址栏 / 历史记录 / 设置 |
| **对话中** | `Esc` | 中断当前正在生成的回合 |
| | `⌃B` | 将正在运行的前台命令移至后台（Claude Code） |
| | `⌃O` | 展开或收起全部工具调用细节 |
| | `Tab` | 将消息排入下一回合队列（Codex） |
| | `⌃X ⌃S` | 立即发送排队中的消息（Claude Code） |
| | `↑` *（空输入框）* | 取回全部排队消息重新编辑 |
| | `⇧Tab` | 循环切换权限模式（Claude Code） |

</details>

---

## 隐私、本地优先与自部署

- **核心数据默认严格留在本机**：所有编程 Agent 的历史记录（`~/.claude`、`~/.codex`、`~/.dsh`、`~/.pi`、AGY 记录）、CLI 凭据、Hooks 与 MCP 配置、本地终端、文件编辑、活动监视器指标及 RDP 密码（存于 macOS 钥匙串）均留在本机。发送消息直接调用各工具自身进程与账号，不经 Studio 服务端中转模型请求。
- **离线可用**：完成首次登录后，macOS 与 Linux 桌面版均缓存会话凭据，断网状态下可直接从内置本地界面启动。
- **可选后端完全支持自部署（`web/`）**：跨设备中转、收藏同步、设备列表与按需翻译运行在轻量级 Cloudflare Worker（`web/`，D1 + Durable Objects）上，采用 TLS 传输、不可导出 P-256 设备密钥质询认证以及主机级接入审批策略（每次确认 / 首次确认 / 验证码确认 / 直接允许）。可随时将客户端指向你自部署的 Worker 或本地开发服务：
  ```bash
  # macOS
  defaults write beer.paimon.terminal serviceURL https://your-worker.example.com

  # Linux
  VS_SERVICE=https://your-worker.example.com ./Vibing-Studio.AppImage
  ```

---

## 从源码构建

### macOS 原生版（Swift 5 + AppKit + WKWebView）

需要 **macOS 14+** 与 **Xcode 命令行工具**（`swiftc`、`codesign`、`iconutil`），无需打开 Xcode IDE。

```bash
# 可选：生成持久化本地签名证书，避免重编后 macOS 重置辅助功能 / 录屏等权限
./tools/signing-identity.sh

# 在仓库根目录编译 Vibing Studio.app（DEV=1 允许 ad-hoc 开发签名）
DEV=1 ./tools/build-app.sh
open "Vibing Studio.app"

# 调试版（开启 Safari 网页检查器），并指向本地开发服务
CONFIG=debug DEV=1 ./tools/build-app.sh
open "Vibing Studio.app" --args --url http://localhost:8787/terminal.html
```

### Windows 桌面版

在已安装 Node.js 和 npm 的 Windows 或 macOS 上，从仓库根目录执行。构建完成后会输出 x64 安装包的路径。

```sh
node windows/build.mjs
```

### Linux 桌面版（Electron）

```bash
# 本地开发运行（Linux 与 macOS 均可直接运行）
./linux/build.sh dev --url http://localhost:8787/terminal.html

# 打包 AppImage 与 .deb（支持 x64 / arm64）
./linux/build.sh dist x64
./linux/build.sh dist arm64
```

### iOS / iPadOS 原生版（SwiftUI + 灵动岛）

需要 macOS、Xcode 及 [`xcodegen`](https://github.com/yonaskolb/XcodeGen)。

```bash
cd ios
./build.sh          # 编译并安装到已连接的 iPhone / iPad
./build.sh iphone   # 仅安装到 iPhone（或 ./build.sh ipad）
```

### 本地网页端与 Worker 开发

```bash
# 首次初始化本地 D1 数据库表结构
cd web && npx wrangler d1 execute native-agent-desktop-os-web --local --file schema.sql

# 启动热更新界面服务 + 本地 Wrangler Worker（端口 8787）
# （在 web/.dev.vars 中配置 SESSION_SECRET 与 DEV_LOGIN 即可本地免密登录）
node web/dev/run.mjs --port 8787 --ip 127.0.0.1
```

### 运行测试

```bash
# 无头浏览器工作台冒烟测试
python3 tools/smoke_headless.py ui

# 隔离式 macOS 端到端回归测试（独立测试 bundle ID 与合成家目录，不触碰用户数据）
python3 tools/e2e/run.py
python3 tools/e2e/run.py --build fav_ui eco_embed   # 重编测试 App 并运行指定用例
```

---

## 开源许可

Vibing Studio 基于 [**MIT License**](LICENSE) 开源。

<p align="center">
  <sub><a href="app/README.md">macOS 原生实现说明</a> &middot; <a href="tools/e2e/README.md">端到端测试指南</a> &middot; <a href="docs/CHANGELOG.dev.md">开发日志</a> &middot; 问题反馈请使用仓库的 Issues 页</sub>
</p>

### 本机会话间投递

启用 Studio 的本机 Codex 连接器后，Studio 会安装 `~/.local/bin/studio-session` 和 Codex 的 `vibing-studio-sessions` 技能。Codex 可以查找本机的 Codex 和 AGY 会话，然后直接投递。收件方可以在原会话看到正文和发送方的回信地址。发件命令从 Codex 环境读取当前线程 ID。

```sh
studio-session list '项目名称片段'
studio-session send '连接器:UUID' '请把构建结果发回这个会话'
```

也可以按唯一的完整标题发送。Codex 使用原生队列并尝试恢复会话，AGY 使用 Studio 的发送通道。投递回执表示消息已入队或已交给连接器。双方可以用同一工具回信。

### 会话通信 MCP（本机）

Studio 在新建或接管 Google Antigravity 会话时，使用连接器的 Python 3.9 或以上版本，从安装包加载消息工具，自动填入当前会话地址。每个收件会话都沿用自己的地址。终端里独立运行的 `agy` 需要由 Studio 接管后才能用这套自动接入。

手动接入支持 stdio MCP 的客户端时，可用 `python3 -B "/完整路径/ui/studio/session_mcp.py" --session "连接器:会话ID" --title "会话名称"`。在客户端配置中将命令和各参数分开填写。同一会话重连时沿用原 ID，不同会话各用自己的 ID。

工具 `list_sessions` 返回已注册的收件地址，`send_message` 将消息写入收件箱，
`read_messages` 按顺序读取，可用最后一条的 ID 继续。收件方通过发送方 ID 回复。
消息保存在当前用户的本机 SQLite 数据库中。收件方下次读取时可见，离线期间也能收件。
处理完消息后调用 `acknowledge_messages(through=消息ID)`。确认位置跨重启保存，默认读取尚未确认的消息。传 `after=0` 可以回看历史。

MCP 客户端可用 `find_conversations` 搜索 Studio 会话，调用 `message_conversation` 直接投递。`list_sessions` 和 `send_message` 用于离线邮箱。
