# 上游连接器 Issue 与版本追踪

用于集中跟踪各外部 Agent CLI / 连接器的上游 Bug、性能问题、已提交反馈与版本变更，并与 Vibing Studio 的本地绕过代码一一对应——**上游修好并升级后，即可对照此表清理本地 workaround 或接入新能力**。

- 快速核对状态与最新版本：`python3 tools/check-upstream.py`
- 隐私约定：本文档不得写入任何个人姓名、用户名、GitHub 账号、邮箱、设备标识、会话 UUID 或本机绝对路径；提交上游反馈时同样执行脱敏。
- 上次全量核对：`2026-12-08`

## 连接器版本总览

| 连接器 | 上游仓库 | 已测本地版本 | 上游最新版本 | 发布日期 | 连接器代码 | 上次核对 |
|---|---|---|---|---|---|---|
| Google Antigravity (`agy`) | [google-antigravity/antigravity-cli](https://github.com/google-antigravity/antigravity-cli) | `1.5.30` | `1.5.30` | `2026-12-12` | `ui/studio/ext.js`, `agy_sessions.py`, `agy_acp.py` | `2026-12-13` |
| Claude Code (`claude`) | [anthropics/claude-code](https://github.com/anthropics/claude-code) | `2.1.332` | `v2.1.339` | `2026-12-07` | `ui/studio/claude.js` | `2026-12-07` |
| Codex (`codex`) | [openai/codex](https://github.com/openai/codex) | `0.177.3` | `rust-v0.177.3` | `2026-12-11` | `ui/studio/codex.js` | `2026-12-12` |
| pi (`pi`) | [earendil-works/pi](https://github.com/earendil-works/pi) | `1.8.0` | `v1.8.0` | `2026-12-03` | `ui/studio/pi.js` | `2026-12-07` |
| DeepSeek Harness (`dsh`) | —（待补充） | — | — | — | `ui/studio/dsh.js` | `2026-12-07` |
| Teyvat (`genshin`) | —（自有后台通道） | — | — | — | `ui/studio/teyvat.js` | `2026-12-07` |

---

## Google Antigravity (`agy`)

> 许可性质：闭源预编译 Go + cgo 单体二进制（`license: None`），仅通过 GitHub Issues 跟踪反馈。

### 追踪中的 Open Issues

| Issue | 状态 | 类别 | 参与 | 摘要 | 对 Vibing Studio 的影响 / 本地绕过 / 可移除条件 |
|---|---|---|---|---|---|
| [#2381](https://github.com/google-antigravity/antigravity-cli/issues/2381) | `open` | `acp` | 本项目提出 | `1.5.26` 本地 HTTP 启用 CSRF 鉴权后，建议通过官方 `agy conversations` 子命令或 `agy acp` 暴露 `rename`、`rewind` 与结构化 `ask_question` 回复接口 | `ui/studio/agy_sessions.py` `session_rpc()` 在 `0.3.3 Dev 1` 已对 CSRF 拒绝对话给出清晰引导提示；待上游开放官方 CLI / ACP 接口后迁出内部 HTTP RPC |
| [#1741](https://github.com/google-antigravity/antigravity-cli/issues/1741) | `open` | `acp` | `+1` | 允许 hooks 或本地受信任客户端获取 language server 地址/token | 同 `#2381` 相关，关注官方授权接入方式 |
| [#2351](https://github.com/google-antigravity/antigravity-cli/issues/2351) | `open` | `memory` | 本项目提出 | 建议内置按宿主内存缩放的默认软上限 `GOMEMLIMIT` 与空闲堆释放（`FreeOSMemory`），同时保留用户显式环境变量 | `ui/studio/agy_acp.py` 在 `0.3.2 Dev 26` 新增 `_default_gomemlimit()` / `_agy_env()`（`≤18 GB` 设 `512MiB`、`≤38 GB` 设 `768MiB`、更高 `1024MiB`）。上游内置后可评估移除 |
| [#2264](https://github.com/google-antigravity/antigravity-cli/issues/2264) | `open` | `memory` | 已附数据 / `+1` | 恢复长会话时按 compaction 边界懒加载历史步骤，使常驻内存接近 `O(W)` 而非 `O(n)`（已在 `1.5.25` 补充 macOS arm64 16 GB `footprint` 数据） | 长会话单进程 `312–965 MB`（峰 `1.67 GB`），目前只能依赖 `GOMEMLIMIT` 与建议适时新开会话 / `/compact` |
| [#2302](https://github.com/google-antigravity/antigravity-cli/issues/2302) | `open` | `acp` | `+1` | 共享 `agy acp` server 在 `session/close` 后不清理 Active Workspaces 与 `AGENTS.md` 规则，跨会话泄漏并挤掉全局规则（`1.5.25`） | **阻塞共享单进程 ACP 复用**；Studio 维持「一会话一 `agy acp`」隔离以避坑。此 issue 修复并验证后再评估多会话复用 |
| [#2178](https://github.com/google-antigravity/antigravity-cli/issues/2178) | `open` | `memory` | 关注 | macOS 下 `agy acp` 偶发在 ~40s 内暴涨至 16–34 GB RSS（报告于 `1.5.22`） | `agy_acp.py` 的 `GOMEMLIMIT` 与空闲/僵尸回收可降低并发堆积风险 |
| [#2017](https://github.com/google-antigravity/antigravity-cli/issues/2017) | `open` | `memory` | `+1` | `run_workflow` / subagent 结束后每个仍滞留 ~335 MB Go 堆与 4 个目录 FD 直到 `agy` 退出 | 空闲 20s 快速退出 + 僵尸硬回收可及时释放；关注上游彻底修复 |
| [#1039](https://github.com/google-antigravity/antigravity-cli/issues/1039) | `open` | `memory` | 关注 | 极端场景 CPU 飙高与快速 OOM | 长期监控 |
| [#2130](https://github.com/google-antigravity/antigravity-cli/issues/2130) | `open` | `acp` | `+1` | 被遗弃的非 daemon `run_command` 存活时，`agy acp` 无限期挂住 `session/prompt` | `agy_acp.py`（`0.3.2 Dev 26`）新增 5 分钟漏终态清理与 30 分钟无子进程僵尸硬回收；`0.3.2 Dev 21` 补齐二次 `Esc` `--force` `SIGINT` |
| [#1899](https://github.com/google-antigravity/antigravity-cli/issues/1899) | `open` | `acp` | 关注 | `/swarm` 结束后 `session/prompt` 无限期挂起 | 同上，依赖超时回收与 `--force` 中断兜底 |
| [#2202](https://github.com/google-antigravity/antigravity-cli/issues/2202) | `open` | `status` | `+1` | SSE EOF 或服务端重启后会话永久卡在 `RUN_STATE_RUNNING` | `ui/studio/ext.js` 在 `Dev 21` / `Dev 27` 新增无头孤儿状态清理、`hasCompletedLastTurn()` 与终端空闲帧 5s 释放兜底 |
| [#2320](https://github.com/google-antigravity/antigravity-cli/issues/2320) | `open` | `status` | 关注 | `1.5.25` 非 daemon 后台 `run_command` 挂起 ~10h 无唤醒 | 影响后台任务状态展示与提醒 |
| [#2321](https://github.com/google-antigravity/antigravity-cli/issues/2321) | `open` | `acp` | 关注 | Windows ACP 子 shell 进程未回收成为僵尸（跨平台参考） | 关注 macOS 是否存在同类回归 |
| [#2251](https://github.com/google-antigravity/antigravity-cli/issues/2251) | `open` | `status` | 关注 | `/swarm` monitor 将正在跑后台命令的 worker 误报为 stalled | Studio 的 `workingStuckInfo()` 已排除 `runningCommands` 与活跃 `run_command` |
| [#2121](https://github.com/google-antigravity/antigravity-cli/issues/2121) | `open` | `acp` | 关注 | 自动更新重命名运行中二进制导致 `agy acp --process-per-session` 失败 | Studio 的 `connection_for_send()`（`ui/studio/agy_sessions.py`）通过 inode 检查分代迁移，且 `Dev 26` 为退位旧代 worker 增加 2 分钟空闲回收 |
| [#1530](https://github.com/google-antigravity/antigravity-cli/issues/1530) | `open` | `acp` | 关注 | `session/new` 传入 `mcpServers` 强制 `ForceAllToolsEager` 并可能丢弃被淘汰工具 | `agy_acp.py` 通过 `session/resume` 注入 `vibing-studio` MCP，关注后续 `session/new` / `resume` 行为变化 |
| [#1298](https://github.com/google-antigravity/antigravity-cli/issues/1298) | `open` | `perf` | 关注 | 历史图片每轮全量重传，浪费带宽与上下文 | 影响多截图长会话速度与稳定性 |
| [#2328](https://github.com/google-antigravity/antigravity-cli/issues/2328) | `open` | `perf` | 关注 | Auto-compact 忽略内联图片字节预算 | 同上 |
| [#2094](https://github.com/google-antigravity/antigravity-cli/issues/2094) | `open` | `perf` | 关注 | `read_file` 读取的大图/视频跨轮内联导致长停顿 | 同上 |
| [#1641](https://github.com/google-antigravity/antigravity-cli/issues/1641) | `open` | `perf` | 关注 | 后台任务输出文件每秒整文件重写（极端写入数百 GB） | 可能触发 Studio `fileRevision` / 磁盘高负载 |
| [#2093](https://github.com/google-antigravity/antigravity-cli/issues/2093) | `open` | `perf` | 关注 | 后台任务完成通知嵌入未截断的超大 stdout | 可能导致 transcript 体积激增与解析变慢 |
| [#1629](https://github.com/google-antigravity/antigravity-cli/issues/1629) | `open` | `status` | 关注 | `statusLine` 与窗口标题载荷缺少 `conversation_title` | Studio 自行从本地 transcript / DB 读取标题 |
| [#2327](https://github.com/google-antigravity/antigravity-cli/issues/2327) | `open` | `quota` | 关注 | CLI 状态栏常驻显示额度 | 参考项（Studio 底栏已展示） |
| [#1884](https://github.com/google-antigravity/antigravity-cli/issues/1884) | `open` | `acp` | 关注 | 并发启动 / print 模式自动恢复其他存活会话（`1.5.24` changelog 已修交互与 `-p`，headless server 仍保留） | 持续观察是否完全关闭 |

### 已关闭参考（Closed）

| Issue | 状态 | 解决版本 | 摘要 | Studio 后续动作 |
|---|---|---|---|---|
| [#1447](https://github.com/google-antigravity/antigravity-cli/issues/1447) | `closed` | `1.5.20` | `executor_metadata` SQLite 严重膨胀（单会话 500–715 MB） | 已验证修复；旧大库可用 `agy conversations compact <id>` 离线收缩 |
| [#1811](https://github.com/google-antigravity/antigravity-cli/issues/1811) | `closed` | `1.5.17+` | 原生会话内省与 `agy agentapi` | 仍无轻量增量 transcript 订阅流；Studio 侧可继续做 JSONL 偏移量增量读取 |
| [#1590](https://github.com/google-antigravity/antigravity-cli/issues/1590) | `closed` | `1.5.2` (ACP) | `agy_acp_server` 缺失 `/usage` 命令 | 已恢复 |

### 上游已有能力 / 变更与 Studio 适配状态

- **重载时的用户输入**（本地适配，未认定为上游缺陷）。`ext.js` 保留待核对的 ACP 消息，恢复时不重发。`agy_sessions.py` 在同一数据库快照内补读最近已完成的用户输入，按步骤编号优先使用正式日志。若上游支持通过稳定的消息 ID 查询提交状态与正文，可用该接口替换按文本和步骤核对的逻辑。
- **`agy usage --json`**（**已在 `0.3.3 Dev 1` 接入**）：`ui/studio/agy_sessions.py` `weekly_quota()` 已优先调用官方 `agy usage --json`，告别冷启动 PTY `agy --settings` 抓 `statusLine`（旧版 `agy` 自动回退）。
- **`1.5.26` 本地 `LanguageServerService` 启用 CSRF 鉴权**（**待上游提供官方外部接口**）：`1.5.26` 对本地 `http://127.0.0.1:<port>/exa.language_server_pb.LanguageServerService/*` 强制校验 `x-antigravity-csrf-token`（仅对 `agy` 自身拉起的子进程下发 `ANTIGRAVITY_CSRF_TOKEN`）。外部客户端直调会返回 `unauthenticated: missing CSRF token`，影响 Studio 的 `--rename`、`--rewind` 与非 tmux/iTerm2 下的 `--answer-question`；`0.3.3 Dev 1` 已转为清晰中文提示引导用户改在 `agy` 终端执行 `/rename` / `/rewind`，待上游在 `agy conversations` 或 `agy acp` 开放官方接口后迁移。
- **`agy models`**：原生列出可用模型（已接入）。
- **`agy conversations compact <id>`**：收缩历史膨胀的空闲 `.db`（默认保留备份）。

---

## Claude Code (`claude`)

> 参考基线：交互细节与快捷方式对齐 `2.1.281`（见 `CLAUDE.md`）；上游最新版 `v2.1.339`（本地 `2.1.332`）。

| Issue | 状态 | 类别 | 参与 | 摘要 | 对 Vibing Studio 的影响 / 本地绕过 / 可移除条件 |
|---|---|---|---|---|---|
| *（暂无待跟踪条目，遇到上游 bug 或新增本地绕过时补充）* | — | — | — | — | — |

---

## Codex (`codex`)

> 上游最新版 `rust-v0.177.3`（本地 `0.177.3`）。

| Issue | 状态 | 类别 | 参与 | 摘要 | 对 Vibing Studio 的影响 / 本地绕过 / 可移除条件 |
|---|---|---|---|---|---|
| [#67538](https://github.com/openai/codex/issues/67538) | `open` | `daemon` | 关注 | 长任务可能使本地服务长时间停在排空阶段。此时仍能读取会话，但创建、恢复和发送请求可能被拒绝。 | `codex.js` 区分 `serverShuttingDown` 和普通重连。持续排空 15 秒后，用户可确认重启。`codex-daemon.js` 提供自动更新开关。升级后用长任务触发优雅重启，确认新请求能在有限时间内恢复且不会重复投递，再评估移除恢复入口。 |

---

## pi (`pi`)

> 上游最新版 `v1.8.0`（本地 `1.8.0`）。

| Issue | 状态 | 类别 | 参与 | 摘要 | 对 Vibing Studio 的影响 / 本地绕过 / 可移除条件 |
|---|---|---|---|---|---|
| *（暂无待跟踪条目，遇到上游 bug 或新增本地绕过时补充）* | — | — | — | — | — |

---

## DeepSeek Harness (`dsh`) / Teyvat (`genshin`)

| 连接器 | Issue / 追踪链接 | 状态 | 类别 | 摘要 | 对 Vibing Studio 的影响 / 本地绕过 |
|---|---|---|---|---|---|
| *（暂无待跟踪条目）* | — | — | — | — | — |

---

## 维护约定

1. **何时新增**：每当在 `ui/studio/` 为某个连接器的上游缺陷写 workaround、或向上游提交/评论 issue 时，顺手在本文件对应连接器表格补一行（写明绕过文件与可移除条件）。
2. **何时核对**：升级本机任意连接器 CLI 后，或定期发版前，运行 `python3 tools/check-upstream.py`，把状态变为 `closed` 的条目核实解决版本后移入「已关闭参考」，并评估是否删除对应 workaround。
3. **脱敏红线**：禁止记录个人姓名、用户名、GitHub 账号、邮箱、主机名、会话 ID/标题或本机绝对路径。
