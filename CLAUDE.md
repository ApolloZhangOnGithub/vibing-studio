# Vibing Studio：在这个项目里干活的硬规则

这些写在这里，是因为光靠「记住」没用：上下文一压缩就忘。每次开工前照着做。

## 不能拖垮这台 Mac

- **不开 iOS 模拟器。** `ios/build.sh sim` 默认拒绝；只有用户明确同意时才用 `ALLOW_SIM=1`，开了 10 分钟后自动关。测 iPhone / iPad：装到连着的真机，用 `ios/build.sh`（`iphone` / `ipad` 只装一种）。
- **项目在「文稿」里，会被 iCloud 同步。** 编译产物、测试截图、日志、临时文件都不要放进来：放 `~/Library/Caches/VibingStudio/` 或会话自己的临时目录。部署的冒烟测试结果已经写在 `~/Library/Caches/VibingStudio/smoke/`。
- **可能卡住的命令都带超时**（simctl、xcodebuild、devicectl、网络请求）；卡住了先停掉自己起的进程，不要干等。
- 一直开着的采样（Agent 活动底下那条）只在看得见时跑，看不见就停。

## 不碰用户的东西

- 写入任何文件时都要保护用户身份，包括 LICENSE、源码、文档、示例和验证记录。署名使用项目或贡献者的统称，路径使用相对路径，示例使用虚构值。提交前检查新增内容中的姓名、用户名、邮箱、个人账号、设备标识和本机绝对路径。
- 不删文件：要挪走的用 `mv`（废纸篓或备份目录）。
- 不自己退出、重启 Vibing Studio。原生部分的新版只放进待更新：`tools/stage-app.sh`，用户点「重启以更新」时才换。
- 测试不写 `studio.json`、不往用户正在用的会话里送键、不 attach 用户的会话。
- 不打开、不点名用户具体的会话内容；修问题按通用的做法修。

## 界面

- 验证会话功能时默认使用 TUI。只有明确要求检查 GUI 时才切到 GUI。
- 不用 emoji；不用符号字符（箭头、✻、◷ 之类）当图标，用画的 SVG；Claude 橙色的星号不能当图标。
- 文字用专业、简洁的说法；中英文都要有（`ui/studio/i18n.js`）。
- 和 Claude Code 2.1.281 的样子、行为保持一致（快捷键、提示文字、排队消息的逻辑）。

## 发布

- 界面：`tools/deploy.sh`（语法检查、冒烟测试、更新构建号、装成 App 的本地界面、从 `web/` 上线网站）。改了用户看得到的东西，在 `ui/studio/changelog.js` 最前面加一条。
- 网页端在 `web/`（Worker、中转、登录页；界面就是 `ui/`）。**`teyvat-mac-simulator` 已经开源，Vibing Studio 的代码一行都不要放进去，也不要从那里部署。**
- 原生（macOS）：见上面「待更新」。iPhone / iPad：`ios/build.sh`。
- 本地界面更新走 `tools/install-ui.sh`，发布走 `tools/deploy.sh`。开发更新入口自动分配 Dev 号，更新说明以 `{ pending: true, items: … }` 和 `## Unreleased` 起草，由管线填入版本和日期。
- 开发版标记为 X.Y.Z Dev N，在目标版本内递增。每过一个自然日，`Z` 版本号由 `tools/version.py dev` 自动 `+1` 并记录日期到 `tools/version-date.txt`（从 `Dev 1` 重计）；跨天未更新 `Z` 时，`tools/version.py check-daily` / `verify` / `release`、`tools/copy-ui.sh` 与 `app/build.sh` 会直接报错中止。正式发布 X.Y.Z 成功后，开发转入下一个补丁版本的 Dev 1。跨版本时通过 `NEXT_DEV_VERSION` 指定下一开发线。
- 每次发布维护两份按版本对应的日志。先回看上次发布以来的工作会话、实际操作和验证结果。开发日志写入 docs/CHANGELOG.dev.md，记录实现原因、涉及模块、实测证据和验证缺口。公开说明写入 ui/studio/changelog.js，使用中英文，从用户视角说明哪里变了、如何使用、哪些问题得到修复。
- 连接器上游追踪写入 `docs/UPSTREAM_ISSUES.md`：在 `ui/studio/` 为上游 CLI 缺陷新增绕过、向上游提交/评论 issue、或升级本机连接器 CLI 时同步更新；用 `python3 tools/check-upstream.py` 核对最新版本与 open/closed 变更，上游已修复的条目及时评估移除本地绕过。
- 发版前实际运行并核对本次修改的功能。涉及 RDP 时才运行对应的 RDP 用例。验证普通界面时使用应用内容快照，避免调用系统录屏或截取桌面。发版脚本自己收拾旧的安装包、旧的构建（`tools/prune-releases.sh`）。
