# Vibing Studio 开发日志

公开版说明见 [changelog.js](../ui/studio/changelog.js)。以下按实际交付版本记录实现与验证。0.2.9 Dev 1–13 的原分发标识为 0.2.8.1–0.2.8.13。

## 0.3.8 · 2026-12-13

- 将 0.2.9 公开版之后的 0.3.0 至 0.3.8 开发记录按交付结果汇入本版。工作台更新页和 GitHub 说明共用中英文内容，开发日志保留各次调整。先前试用的独立进度标签、低额度推断和重复资源读数不再展示。
- 发布前核对会话中的实际操作及纠正，复查聚焦与拖动、长会话和输入法、消息投递、连接器状态、通知、文件及资源监控的记录。未发布的移动端原型和本机临时文件不进入本版。此版本只发布 GitHub 桌面包。
- 对照构建日期、当时的更新说明与会话纠正，补记 0.3.0 Dev 44–58、0.3.1 Dev 13、25、28–32 及 0.3.5 Dev 4–23 的变更。旧版补记不代表本轮重新测试了所有历史功能。
- 发布候选使用界面构建 866 和 Mac 构建 392。Apple 芯片版直接启动，Intel 版经 Rosetta 启动，分别核对中英文更新页。Apple 芯片版中实际点开内存图并切换至 1h，核对展开态下划线、无提示文字和历史曲线。两份 Mac 包通过签名校验，七份桌面包内的界面清单与发布源码一致。Windows 和 Linux 只做包内容及架构检查，未在相应系统中启动。

## 0.3.8 Dev 33 · 2026-12-13

- `ui/studio/studio.js` 保留状态栏各资源的按钮。停留后预览，点击固定，再次点击、按 Esc 或点击外部关闭。`ui/panes.css` 让展开状态与 TUI 额度入口共用下划线。单指标面板只保留图，读写和上下行数值保留在「更多」各图下方。
- `ui/live.js` 在底栏文字刷新时复用未变化的操作按钮、曲线容器与时间选择控件。额度图先用 `ui/studio/local.js` 的缓存，在原位置更新历史。鼠标穿过同一额度行内的间距时保持当前曲线。
- 资源按固定时间段汇总，五分钟前的完整区间按 30 秒平均值留存。采样间隔超过 65 秒时断线，固定图表时保留纵轴范围。Mac 本地状态栏启用时，窗口隐藏期间降低采样频率，避免隐藏期间连续丢失历史。休眠期间不补造数据。
- 独立 Mac TUI 打开未发送的 Codex 草稿，读到 473 条本机额度记录。切换到 1h，观察到入口仍有下划线。悬停内存可预览，移入图内切换时段仍有下划线。实点磁盘、更多和 Esc，核对两条吞吐量曲线及下方读数。重新启动独立窗口后，1h 图仍有较早的实测样本，间隔留空。未对所有连接器和长时间休眠逐一复测。

## 0.3.8 Dev 32 · 2026-12-13

- macOS 资源图增加本机 24 小时采样备份。隔离 TUI 跨进程恢复原有磁盘读数，检查读写和网络数据落盘。24h 刻度相隔 6 小时，读数左右边缘与图框对齐。
- 本机前台 Codex 追加消息接收后超过 8 秒未回执时，检查 iTerm2 前台 Codex 选择框，需匹配会话和原生三项选项。复用授权面板，禁止自动提交。实际读取返回无选择框，未验证真实窗口的选择与提交。4% 额度记录未产生检查终端提示。

## 0.3.8 Dev 31 · 2026-12-13

- 删除按周额度推测终端等待选模型的三处提示，保留实际投递状态。资源图按所选时长定位，默认 5 分钟，读数左右分列，隐藏窗口时保存采样。

## 0.3.8 Dev 30 · 2026-12-13

- 状态栏文字悬停使用下划线。资源图可选 5m、1h、24h，按入口记住选择。启用的指标在打开图表前采样，按小时轮转保存最近一天，五分钟外降采样。采样不足所选时长时以真实首末点铺满图框。
- Codex 周额度剩余 5% 及以下时，按重置时间去重提醒检查终端中的模型选择。额度详情与等待超过 8 秒的追加消息也显示提示。不能从额度判断原生选择框是否打开，不代选模型。
- 独立 Mac TUI 测得图框两边各 13px，曲线横坐标 0 至 300。打开前有缓存，选择 1h 后切换入口再打开仍为 1h。读取实际 4% 额度记录触发提醒。隔离实例使用非持久化 WebKit，未验证正式应用跨进程恢复，也未触发原生模型选择框。

## 0.3.8 Dev 29 · 2026-12-13

- 状态栏恢复 Occupied 与 Left。CPU、GPU、内存、磁盘剩余和电池分别打开单图。三点单独打开磁盘和网络双线图，移除切换按钮。复用额度图的悬停与曲线，固定一分钟本地时钟横轴，当前读数放在各自图下。
- Codex 追加请求获接收后仍可能因 Computer Use 等待而未写入本轮。按调用 ID 显示等待状态，区分回合中断与无回执，迟到的回执清除对应失败状态，不自动重发。
- 独立 Mac TUI 实点三点看到双线与下方四个读数，通过状态栏动作接口打开五张单图并核对真实采样。三条已保存的中断记录经 TUI 状态接口均显示回合中断。未再次触发工具长等待，未模拟迟到回执。

## 0.3.8 Dev 28 · 2026-12-13

- 状态栏 Disk 和三点按钮共用磁盘与网络浮层，底栏移除网络速率。复用额度图的绘制、切换和悬停读数，按实际采样时长显示最近一分钟，网络保留 6 秒滑动平均。
- 独立 Mac TUI 实测点击 Disk 显示上下两张单色图，R/W 与 ↑/↓ 数值同时可见，点击 W 和 ↑ 后独立切换。使用本机自然流量。

## 0.3.8 Dev 27 · 2026-12-13

- 状态栏沿用 More 三点图标，显示最近 60 秒磁盘读取、写入双线图，共用刻度。网络箭头使用固定 MB/s 和右对齐等宽数字，按实际采样间隔计算近 6 秒均速。暂停采样时清空历史。
- Mac TUI 观察到 R 6.00、W 0.84 MB/s 和上行小于 0.01 的读数，确认曲线更新、再次点击收起、按住跨过刷新后松开及 Esc 关闭。使用本机现有流量。

## 0.3.8 Dev 26 · 2026-12-13

- TUI 后台标签收到回合更新后合并处理，已完成的回复和进度、任务标题按现有翻译设置入队，不为翻译重绘后台面板。每次取批优先当前会话，后台按先后顺序，回复保留一个并发位置。翻译统计增加前后台批次数。
- AGY 协调 ACP 增量、历史文本和规划帧，匹配已保存的回复后移除临时重复段，规范化空白，修正同一步完成状态的更新方向。保留独立历史条目。
- Mac TUI 重新读取 1401 个回合，截图中的性能分析提示在原始历史与显示数据中都只有一条。会话保持后台时 5 个任务进入一批后台请求，混合请求时前台先发。隔离窗口未登录，服务返回 Not signed in，未验证在线回填，未复现实时重复的瞬间。

## 0.3.8 Dev 25 · 2026-12-13

- 普通和固定标签共用单行预览标题，按缩略比例对齐终端状态标记。Mac TUI 中分别打开两种后台标签预览，确认标题与状态点、历史星号左缘对齐。
- Codex Effort 和 Service tier 菜单按输入方式控制焦点框。Mac TUI 鼠标打开 medium 无框，方向键下移至 high 有框且勾选仍在 medium，鼠标点回 medium 后只保留悬停背景与勾选。

## 0.3.8 Dev 24 · 2026-12-13

- Codex 额度读取失败不再按两分钟清空快照。首次读取期间从本机历史匹配账号和用户，周额度到重置时间失效。修复刷新回调引用不存在的 rts 造成的异常。Mac TUI 在验证会话中先后读取到 weekly 13% left，缓存时间与本机额度日志相符，单独实时请求也返回 13%。没有人为断开在线会话，未连续验证两分钟断网。
- 固定标签显示原有错误及重连红点，位置和大小跟随未读蓝点，冲突时红点优先。隔离 TUI 固定本地 Codex 会话后观察到 Error 状态右上角红点，未截到重连过程。

## 0.3.8 Dev 23 · 2026-12-13

- 跨会话长消息移除末尾的独立收起按钮，复用 ui/live.js 的命令组点击、选区保护和标题锚定。待投递消息重绘队尾，已接收消息重绘所属回合。Mac 隔离 TUI 实点来源行，标题位置保持不变，点击正文收起，再点 + 18 lines 展开、点灰底空白收起。未操作用户的在途消息。

## 0.3.8 Dev 22 · 2026-12-13

- 手动提交能进入 Codex 当前回合，跨会话报告却一直留在原生队列。session_delivery.py 查询最新回合，运行中用 turn/steer 并核对 turnId，空闲时保留原生队列。写入回执不明时不自动重投。独立本地 Ollama 会话实测 studio-session 返回 submitted，队列为零，报告出现在 TUI。未验证模型回答，未迁移旧积压，已启动的 MCP 需重新加载工具。
- codex.js 与 live.js 将未送达报告留在队尾，收到后按实际接收位置显示。跨会话长文保留来源和两行预览。独立 TUI 点开 + 16 lines 后显示完整内容，点收起恢复。未实测在线压缩。
- live.js 将 AGY 定时任务数和倒计时接入底栏详情弹窗。10 个隔离 AGY 会话都没有运行中的定时任务，未实点。
- ttu-core.js、live.js、panes.css 在回复公式中按连续上下标排版。已在 Mac TUI 核对 short、win、t、outcome 的大小与基线。

## 0.3.8 Dev 21 · 2026-12-13

- AGY 的后台请求在页面重载后仍能运行，原页面中的临时用户消息却会丢失。ui/studio/ext.js 让这些消息沿用按主机和会话区分的本地待确认记录。ui/live.js 在重载后显示原文并提示正在核对。未匹配的消息在会话空闲且经过至少 12 秒后成功读取历史，才可取回草稿。恢复过程不重发。ui/studio/perf.js 增加待确认条数、等待时长、最近读取时间和保存失败标志，不采集消息内容。
- ui/studio/agy_sessions.py 从同一分支的最近 64 个步骤中补读最多 8 条已完成的用户输入，按步骤号与两份日志合并，优先保留日志中的附件信息。用 AGY 1.5.30 对照 10 个独立验证会话，除缓存版本外，完整输出与旧版一致。TUI 读取一个含 7 条输入的会话，顺序与数据库相符，待确认数为 0。再次传入当前版本标记时返回未变化。
- 在独立 Mac TUI 窗口中提交仅限本机的命令并立即重载。观察到原文和核对提示，随后出现「投递未确认」。点「取回草稿」后输入框恢复原文，清空再重载没有重复提示。未向模型发送消息，尚未实测在线回复到达时的合并。

## 0.3.8 Dev 20 · 2026-12-13

- ui/live.js 按跨会话消息格式的空行分隔来源和正文，ui/studio/clips.css 将来源与箭头统一为蓝色。在独立 Mac TUI 窗口核对两条历史消息和一条未发送的原生队列消息。队列时间使来源末字换到下一行，末字仍为蓝色，时钟与排队图标为灰色，正文和普通消息保持原色。

## 0.3.8 Dev 19 · 2026-12-13

- ui/studio/clips.css 将终端跨会话消息的蓝色从整行外框移到开头的提示箭头。ui/live.js 让排队预览与历史消息共用箭头标记，保留收藏、标记的颜色优先级和待回答问题的红框。
- 在独立 Mac TUI 窗口对照普通输入、跨会话历史消息和原生队列写入的新消息。普通输入的箭头为黑色，两条跨会话消息均为蓝色箭头，灰底与正文保持原样，整行无蓝框。安装后从未加载的会话查看排队消息，箭头也为蓝色，队列图标和时钟为灰色。隔离环境的本地模型返回 503，未验证模型回复。

## 0.3.8 Dev 18 · 2026-12-13

- Mac 的 system.load 按需在后台读取实体磁盘和网络接口的累计字节数，排除磁盘镜像、回环和隧道。每个窗口按设备保留一次采样，按实际间隔计算每秒速率，处理接口计数回绕、新设备和长时间暂停。原生接口通过 info.systemIO 标明支持情况。
- 状态栏在 Disk 之后按 R、W、Up、Down 排列。两组速率默认开启，右键选择记录在 statusRates，沿用 statusStats 里已有的电池等选项。底栏隐藏时暂停采样，窄窗口精简说明文字。
- 在独立 Mac TUI 窗口查看 1,323 和 693 像素宽度下的实时读数。核对系统磁盘和网卡计数，在右键菜单关闭再打开磁盘读写，网络继续更新。单独关闭网络后，窗口存储中只保留 diskIO，网络读数为空，磁盘仍在更新。窄窗口打开 JSON 文件时能同时显示文件类型、编码、四项速率和电池。进入聚焦后底栏隐藏，退出后读数恢复更新。
- 固定标签的预览标题恢复单行，移除重复图标。按标题自然宽度定位，保持缩略图尺寸，整行超出窗口宽度时才省略。在上述 TUI 窗口分别悬停当前会话及后台文件标签，确认短标题只显示文字，长文件名在缩略图下方向右展开且完整可见。

## 0.3.8 Dev 17 · 2026-12-13

- ui/studio/codex.js 区分服务发出的等待标记与真正需要手动处理的请求。即时模式读取并核对请求时先不提示，已确认的应用访问在自动提交期间不进入待处理列表。读取或提交失败恢复手动提示。已结束的请求也不再从较旧的会话目录进入列表。ui/studio/studio.js 和 ui/live.js 共用原有通知渠道，成功回执直接打开会话。ui/studio/ext.js 和 i18n.js 增加仅在即时模式下显示的本机通知开关，默认关闭。
- 在 Mac 独立 TUI 窗口搜索 Computer Use，切换自动、超时和逐次确认三种模式。开启通知后切走再切回，开关保持开启。隔离环境没有产生新的 Computer Use 应用访问请求，自动授权回执、提交失败回退及授权过程中的右下角提示未实测。
- ui/studio/studio.js 原先在每次采集完成事件时把当前固定标签也标成未读。ui/live.js 在窗口回到前台、切换标签和切换分组时同步固定标签的已读位置，ui/studio/browser.js 避免重新绘制旧蓝点。用独立 Codex 服务执行本地命令，前台完成未亮蓝点，后台完成有蓝点，分别用快捷键和点击完成通知返回，蓝点消失，切走后没有再亮。
- ui/studio/overview.js 和 overview.css 按预览宽度测量标题，最多显示两行。实际悬停前台与后台固定标签，确认第二行与首行文字左对齐，超长标题在第二行末尾省略。
- ui/live.js 的 Codex 思考强度菜单直接显示已有选项，首次读取期间保持隐藏，刷新时保留焦点。ui/studio/codex.js 忽略早于本次选择的读取结果。在独立 TUI 会话将 medium 切为 high，关闭再打开仍勾选 high，方向键可切至服务档位，Codex 的 thread/read 也返回 high。

## 0.3.8 Dev 16 · 2026-12-13

- ui/studio/codex.js 原先要求应用显示名与工具参数相同。核对本机 Computer Use 实现和 Dock 的应用信息，界面显示 Dock，调用参数为 com.apple.dock。现分别校验确认文案和应用标识，标识格式只对来源明确、仅含应用参数的应用访问请求生效。仍核对本机会话、空表单、审批范围与请求摘要，不保存永久授权。即时模式在提交期间保留输入焦点，失败后显示手动选项。
- 在隔离的 Mac 窗口实际切换手动、超时和即时模式，确认只有超时模式显示默认 60 秒。原请求已结束，日志只记录了接受结果。没有复现一条新的待授权请求，未实测自动提交和失败后的手动确认。
- ui/live.js 在终端对话区上下沿复用按行滚动，按住鼠标时随滚动更新选区。Shift 点击按原起点延伸或反选，补入旧消息时尽量保留已选节点，选区释放后恢复远处内容的按需绘制。重新排版后清除旧坐标的优先级，补入历史时按新增高度补偿当前视口。
- Mac 独立 TUI 窗口实测向上、向下拖出正文，短拖各移动一行，松手后停住。向前和向后跨九屏 Shift 选取，读取系统选区确认中间的 55 行均在。补入更早一页后可连续改变选区终点。拖选后用 Ctrl+O 折叠，末行仍在原处，Shift 点击仍能从原起点向两侧选取。拖到文末时选区未包含输入框和状态栏。未实测持续数秒按住鼠标越界。

## 0.3.8 Dev 15 · 2026-12-13

- TUI 切回后台会话时，复用的页面可能按零高度计算首屏。此时若历史还不足一屏，向上补入消息会推低末行，即使滚动值始终为零。ui/live.js 在排版前测量会话区，更新输入栏后补足可见行。ui/panes.css 让仍需补历史的短页面贴底，切换筛选条件后重新判断。
- macOS 独立 TUI 窗口里，原先末行从 258 移至 762 像素。修复后，首次打开、补入历史、切走再切回时末行均在 762 像素。只看用户消息时正文从 532 增至 560 像素，滚动值保持为零。完整短会话和切换后的系统消息均从顶部开始。上翻后切换标签并分屏，Codex 和 Antigravity 原消息的顶部偏移分别维持在 −112 和 −84 像素。
- 本地图片被移动后，回复中的图片引用读不到文件会静默关闭。ui/live.js 和 ui/studio/studio.js 复用已记录的文件标识查找原图，保留对话内附图的回退。未找到时悬停显示原路径，Mac 上点击可重新选择图片，解码成功后才记录关联。预览只保留一个位置检查计时器。
- 用真实 PNG 的新旧路径在独立 TUI 窗口检查悬停提示、重新定位、放大及再次打开。绕过预览缓存按旧路径重新读取，返回的 1,064,084 字节与原图大小相同，旧路径仍为空。验证窗口使用独立存储，未改写原会话，未验证跨进程重启。

## 0.3.8 Dev 14 · 2026-12-13

- TUI 切回后台标签时，原来先显示旧布局，下一帧之后才恢复滚动位置。分屏调整还可能让后台滚动位置归零。ui/live.js 在切换当次按新尺寸补齐可见区域，更新输入框后恢复贴底状态或原消息的行偏移，后台滚动事件不再改变阅读位置。屏幕外的历史仍分段加载。
- 在独立 macOS 窗口切换已有的 Codex 和 Antigravity 验证会话。上下分屏后切回，输入栏越界从 202 像素降到 0，正文已贴底。往上翻后切到其他标签再左右分屏，切回时两条会话中原消息相对可视区顶部的偏移分别保持在 −112 和 −84 像素。未向运行中的会话发送消息。GUI 的分屏偏移未在本版处理。

## 0.3.8 Dev 13 · 2026-12-13

- Antigravity 压缩上下文后，实时回复仍引用压缩前的提问。ui/studio/ext.js 记录续写段所属提问和压缩步骤，处理增量读取从压缩记录后开始、实时回复先于历史记录到达的情况。实时刷新、历史去重和 ACP 输出使用同一定位规则，跳过排队消息。
- ui/live.js 与 ui/studio/gui.js 共用实时内容合并逻辑，先合并再筛选，避免图形视图的正文和最终回复模式漏掉正在生成的内容。
- 用本机 6 次压缩后的 293 条匿名步骤记录调用新旧定位函数。旧版均指向压缩前的提问，新版均指向对应续写段。独立 macOS 窗口打开已有的 AGY 验证会话，检查终端和图形视图，并在图形视图切换完整、正文、最终回复。未在运行中的会话触发新的压缩。

## 0.3.8 Dev 12 · 2026-12-13

- ui/live.js 在鼠标按下提问时阻止 WebKit 将焦点从输入框移到题干，保留原有的已读切换、右键菜单与键盘操作。终端状态行分栏时，左侧文本已从原行移出，渲染动画时也检查这段文本，避免把内部占位字符画成方框。
- macOS 独立窗口中，在中文草稿中间点击提问并继续输入，插入位置保持不变。选中一个字母后切换已读再输入，只有选中的字母被替换。已读时未读框消失，题干没有焦点虚线框。隔离的 Codex 会话执行 45 秒本地命令时，右侧显示模型和思考强度，左侧动画正常变化，结束后显示完成时间。

## 0.3.8 Dev 11 · 2026-12-13

- 设置 › 连接器 › Codex 新增 Computer Use 应用访问选项。只在本机保存选择，默认逐次手动确认，超时默认 60 秒，可设为 1 至 86400 秒。修改设置会同步到已打开的会话。
- ui/studio/codex.js 按会话共用请求读取与计时。仅处理本机已打开且可写的 Codex 标签中、来自 cua_repl 的应用访问确认。校验线程、审批元数据、空表单及应用名，提交时由原有桥接层复核完整请求摘要。自动回复只允许本次，不保存永久或会话授权。手动处理或关闭标签会取消计时，提交失败保留手动入口。
- Mac 的会话订阅接收 thread/status/changed，保留原有低频查询。使用隔离的 Codex CLI 0.177.4 服务，实际订阅收到 idle 和 subscribed，空闲会话没有弹出授权面板。无待处理请求时，单独读取请求按预期超时。
- 在 macOS 独立开发窗口实测三个选项，确认初始选中「不授权」。超时从 60 秒改为 75 秒，重新载入后模式与数值均保留。切到即时或手动模式后时间输入框隐藏。隔离环境没有真实的 Computer Use 授权请求，未验证实际放行、倒计时提交和手动取消之间的竞争。未在用户会话中代为授权。

## 0.3.8 Dev 10 · 2026-12-13

- ui/studio/codex.js 在首次打开会话时沿用会话列表刚读到的等待状态，随即向本地服务核对。只读会话和历史预览不继承待处理请求。
- 在独立 macOS 窗口刷新本地 Codex 列表，先打开一个标签，再用待处理入口打开另一个尚未打开的会话，确认第二个标签被选中且正文完整。该会话当时空闲，未验证有实际待批准请求时的面板。

## 0.3.8 Dev 9 · 2026-12-13

- 消息菜单增加「另存为 Markdown…」。终端和图形视图共用消息原文，缺少正文的图片消息保留附件标识。macOS 通过 System.swift 的系统保存面板选取位置，按 UTF-8 原子写入。网页使用浏览器的文件选择器或下载。
- ui/live.js 先为待处理按钮留宽，再按字段安排额度、模型和思考强度。原来末行拼接的提示会截断额度，按下时也容易被输入框重绘打断。按钮、通知中心和横幅现在都通过 openWaiting 定位原会话，重开已收起的请求并保留回答草稿。
- ui/studio/studio.js 汇总已打开会话和连接器的等待状态，区分提问与授权，修复首次等待漏报以及窗口失焦仍被视为正在查看的问题。Codex 在窗口隐藏时仅对已订阅且仍在工作或等输入的会话低频检查状态，系统通知遵循原有开关和勿扰设置。
- macOS 独立窗口实测两个本地 Codex 标签，调用待处理跳转入口后原标签被选中且未重复打开。右键取消保存未生成文件，再次保存含标题、加粗、相对链接和代码块的消息，输出 97 字节，与消息原文逐字节一致。隔离环境没有实际待审批请求，未实测等待按钮的动态出现、授权面板恢复和系统通知点击。网页下载未实测。

## 0.3.8 Dev 8 · 2026-12-13

- 旧版只按目标路径标记已访问，导致新回复引用同一文件时直接显示紫色。ui/live.js、ui/studio/gui.js 和 ui/studio/studio.js 按会话、消息或来源文档以及同一目标的出现次序区分链接。终端换行前标记引用，工具路径按调用区分。ui/panes.css 补充同一文件在其他位置点过时的青绿色。旧记录只有路径，按青绿色显示。网页访问记录和清除历史的时间范围保持原有行为。
- 在独立 macOS Studio 中打开有 7 处链接指向同一个文件的文档。旧版点击一处后 7 处全紫。新版依次点开第 4、3 处，只有这两处变紫，另 5 处青绿，其他文件仍为蓝色。改变正文宽度、重新载入后颜色保持。另一份文档点击跨行链接的后半段，打开了目标文件，两段均变紫。用同一段文档核对实际终端和图形视图的渲染输出，7 处链接的编号逐项一致。独立环境未登录，未在用户的对话里实点。
- 另在 Dev 7 点击第 4 处，原窗口直接载入 Dev 8 后，7 处旧记录均显示青绿色。再点击第 4 处，仅该处变紫。

## 0.3.8 Dev 7 · 2026-12-13

- 内置访达在分栏里每次换选中项都会重新排序并生成沿途各目录的全部行。ui/studio/dash.js 和 dash.css 改为按可见范围加缓冲区绘制本地分栏及大目录的列表、图标和画廊。保留完整目录用于搜索和键盘定位。复用未变化的目录和排序，合并多层目录读取后的刷新，打开新目录时清理过期列表。搜索、计数和预览单独更新，保留输入焦点。
- 在独立 macOS Studio 中对照同一组三层目录（893、1,230、807 项），从第二项连续下移到第五项。内置性能日志记录的三次按键处理合计从 4,626 毫秒降至 9 毫秒，开启预览后为 16 毫秒。输入 13 个字符筛到唯一匹配，清空后恢复 807 项。分栏按前缀、列表和图标按 End 均可到达末项，画廊用方向键切换后标题与预览一致。另在 2,040 个 JSON 的目录中核对首尾定位和搜索。未能用自动化滚轮稳定触发分栏滚动，未测量触控板惯性滚动帧率。原生单目录 5,000 项读取上限未改。
- ui/studio/ficons.js 修正 Seti 默认文件图形的横向裁切中心。重开原会话核对文件夹、CSV、JSON 三行链接，图形居中，文字起点和下划线范围保持一致。

## 0.3.8 Dev 6 · 2026-12-13

- 上一版在矩形路径上移动 SVG 虚线，点会偏离网格，且用了四行。移除 ui/studio/browser.js 中的运行图形。ui/studio/studio.css 改用终端字符 ⠏、⠹、⠼、⠧，每帧 150 毫秒，六个位置只亮四个。动画跟随标签栏，更新标题和状态节点时沿用原来的节奏。
- 在独立 macOS Studio 的 Codex 会话里运行 iostat 66 秒，连续截图核对四帧的点位与标题位置。关闭指示动画后显示原来的运行圆点，重新开启并切到历史记录后后台标签仍显示字符。命令结束后恢复绿色空闲点，原有错误数不变。

## 0.3.8 Dev 5 · 2026-12-13

- 普通会话标签运行时在图标与标题之间显示 SVG 点阵。「设置 › 布局 › 编辑区 › 标签运行指示动画」默认开启，关闭后恢复标题右侧的运行圆点。保留其他状态颜色，跟随系统减弱动态效果设置。
- 固定标签的前台和后台预览共用无边框、左对齐的图标和标题。通知选中对应标签后清除其未读蓝点。回到底部按钮按会话内容区的实际高度定位，避开输入框分隔线。
- Codex 筛选优先使用已保存的完整统计。历史分界处的回合标识通过核对后，只补算新增部分。对照已存索引把按时间和内容匹配的旧忽略记录关联到回合，分段加载期间不更新错误角标。
- 在独立 macOS Studio 中运行本地命令，检查运行指示的两种设置和前后台悬停预览。在两个同名会话间从 Studio 通知列表打开目标固定标签，切走后蓝点未重新出现。向上滚动后按钮与横线分开，点击能回到底部。逐条忽略 4 条错误并重新载入，筛选仍显示总数 9、错误 0。未单独点击系统横幅，未实测重启应用后数 GB 会话的缓存恢复。

## 0.3.8 Dev 4 · 2026-12-13

- 聚焦标签组时，标签和概览隐藏关闭按钮，标签右键和「更多」菜单不再列出关闭选项，macOS 菜单同步禁用关闭命令。保护覆盖关闭确认前和实际移除标签时，避免中键、快捷键、批量关闭和跨窗口移出破坏聚焦中的标签组。仍可切换标签和复制到新窗口。
- 在独立 macOS Studio 中打开「更新内容」和「历史记录」并聚焦。按 ⌘W 和中键点击后台标签后两张标签仍在，切换标签正常，右键和「更多」菜单均无关闭项。退出聚焦后关闭按钮恢复，按 ⌘W 只关闭当前标签。

## 0.3.8 Dev 3 · 2026-12-13

- 修复 macOS 窗口下沿偶尔拖不动。仅在内容区加拖动条时，距底边 4 点处可以调整高度，距底边 1 点处仍会漏掉。现在由 DesktopWindow 从按下到松手统一接收底边内侧 5 点的拖动，沿用 WebController 的整行对齐、触觉反馈和最小高度，两个角保留系统缩放。
- 在独立 macOS 窗口从距底边 1 点处上拉、下拉，再隐藏状态栏并左右分屏后上拉，实际高度依次为 504、434、518、448 点。宽度始终为 777 点，回读保存的窗口位置确认顶边坐标保持在 698 点。

## 0.3.8 Dev 2 · 2026-12-13

- 后台固定标签复用标签页预览，图标和标题置于预览下方，当前标签保留原提示。在独立的 macOS Studio 中把固定的 Codex 会话切到后台，悬停时预览约 361 × 240 像素，标题栏与预览等宽且紧贴下沿。前台标签保持选中，蓝点保留，移出后预览和标题消失，点击固定标签后蓝点和保存的未读标记清除。

## 0.3.8 Dev 1 · 2026-12-13

- 修复固定标签的未读蓝点。原先只有点击标签本身会清除蓝点，下一次轮询还可能补标已经看过的回复。会话面板现在分别记录确认时间，点击标签、正文、输入框、侧栏会话或概览卡片，以及从终端或图形界面发送消息时，清除对应标签的标记并保存布局。悬停和自动切换不确认已读。
- 在隔离的 macOS Studio 中，用本地 Codex 会话执行命令。旧版点击输入框后仍有一个蓝点。修复后点击输入框或正文均清零，下一次完成重新亮起。分屏打开同一会话，完成后在轮询之前点击一侧，只有另一侧亮点。分别在终端和图形界面提交消息，确认本地会话收到消息，只有发送侧的蓝点消失。侧栏选中和概览选中均可清除，取消概览不清除。检查了保存的标签状态，未连接线上模型。

## 0.3.7 Dev 7 · 2026-12-12

- 标签页跨组拖动时，松手前的轻微位移会让蓝色插入线变成分屏落点。`ui/live.js` 在按下时记录抓取位置，保留蓝线指示的插入位置，离开标签栏时留出 8 个 CSS 像素的容差。快速拖到远处仍按新位置放下。鼠标丢失指针捕获后，已亮线的拖动继续接收松手事件。
- 在独立 WebKit 工作台拖动「更新内容」和「历史记录」。旧版在蓝线右侧约 110 像素处、松手前下移 3 像素会把两组拆成三组。新版在相同位置正确插到第二组末尾。实测同组排序、跨组首尾插入、快速松手、释放指针捕获、按 Esc 取消和主动拖入正文分屏，重新载入后标签顺序与保存的布局一致。

## 0.3.7 Dev 6 · 2026-12-12

- 终端回复里的相对路径原来只有蓝色下划线。现在排版前按会话目录解析，复用 Studio 的文件打开和访问记录。在已安装的版本中分别点击本页的 `changelog.js` 和「连接器上游记录」，均打开对应文件，后者还核对了文档正文。截图未包含目标地址，未核实原链接的文件是否存在。
- Codex 以回合 ID 记录忽略状态，兼容之前的错误键。统一标签、筛选菜单和底栏对未处理错误的判断。隔离会话连续两次遇到相同的 503，忽略首条后刷新和重开均为零，第二次只显示一个提醒。未触发真实 429。
- 修复关标签后会话仍被两处全局引用、关窗口后任务面板仍有订阅的问题。待发送内容先保存，仍在投递时保留运行时。整窗关闭前有两条订阅，修正前还剩一条，修正后订阅和注册的运行时均为零。筛选菜单计算完数量后只缓存索引和错误键，实测四个回合的会话只保留末尾一条，选中筛选后仍能读回四条。
- 限制 Markdown 缓存的总字符数并跳过流式中间结果。已加载的后台标签停止重复预热，运行时统一驱动状态计时。空闲的 Codex 标签合并只读查询，延长空队列和无目标时的查询间隔。四个空闲标签连续三个 30 秒窗口的本机命令退出次数由 75、71、74 降至 17、14、14。性能日志增加会话引用、已载入回合、正文块和缓存大小的汇总。
- 新版四个空闲 Codex 标签运行 10 分钟。除启动和结束的窗口外，19 个完整的 30 秒窗口平均退出 14.7 个本机命令，正文始终为 10 个块，无订阅的回合数始终为零。WebView 内存从启动时的 359 MiB 降至 197 MiB，期间 CPU 均值约 1.9%。
- 主窗口使用旧版时，WebView 在 30 分钟内从 1165 MiB 升到最高 3433 MiB，曾在相邻两次采样间从 3190 MiB 回落到 1832 MiB。加载新版后，四个会话工作期间连续采样 7 分钟，内存从 1122 MiB 到 1236 MiB，范围 988–1548 MiB，CPU 均值约 16.8%。同期 14 条性能记录中，载入回合数 254–258，正文块数 46–56，未发现无订阅的回合。两段采样的时长和负载不同，仍需观察整夜使用时的内存低点和 CPU 占用。
- Codex 暂停接收新请求时，状态栏直接说明本机服务正在等待已有任务结束。窄分屏优先保留重启入口。按[连接器上游记录](UPSTREAM_ISSUES.md)中的 #67538 在独立环境复查 Codex 0.177.3。后台命令运行中请求正常停机，新请求返回 `serverShuttingDown`。第 3 秒显示等待原因，第 17 秒可选重启。让原命令自然结束，服务恢复后待发消息只进入会话一次。

## 0.3.7 Dev 5 · 2026-12-12

- Codex 在排空期间仍能读取会话，却会拒绝新请求。终端和图形视图根据写入或订阅返回的 `serverShuttingDown` 或 `Server is draining` 单独计时。持续 15 秒后提供重启入口，提示会中断所有会话的后台任务。重启后重新核对旧回合，唤醒等待重试的请求。上游问题见 [#67538](https://github.com/openai/codex/issues/67538)。
- 单次、顺序和批量请求共用 WebSocket 关闭逻辑。完成握手的连接退出时发送 6 字节掩码关闭帧。旧版三类请求各出现一次握手告警。实时订阅还监听宿主输入管道关闭，隔离窗口退出后连接立即释放。修正后连续 70 次初始化，未新增握手告警。
- 设置里的 Codex 自动更新开关在写入前重新读取服务配置，只修改 `updater.autoUpdateEnabled`。在隔离目录中实际开关并回读，保留了远程控制设置、功能开关和原有的 `0600` 文件权限。自然排空后冷启动时，显式传回已有的功能开关，避免 CLI 将其清空。
- 隔离运行 Codex 0.177.3 和 Studio，长任务期间触发优雅重启，复现 `-32600`。核对了提前不显示入口、取消、确认、重启后原回合中断与待发消息仅写入一次。普通连接重试保留重试次数，不显示重启入口。模型端点离线，未验证在线生成。
- 另一轮等待完整的 180 秒，后台任务仍在运行，未发送的原文可重试、编辑或取消。任务自行结束后再连接，新服务保留原功能开关，收到一条用户消息。

## 0.3.7 Dev 4 · 2026-12-12

- 二档曾把预览位置留给最后一次工具调用，遇到文件编辑时又隐藏了它。终端和图形视图现在从末尾选择最近一条可见的普通命令，其余工具和后续文件变更留在同一个命令组。
- 隔离窗口只读查看本次工作记录。同一组 13 次调用以文件编辑结束，旧版只显示 Run 13 commands，新版显示 Run 12 commands 和一条 Explored 预览。切换到图形视图，另一组 5 次调用也保留一条预览，展开其余 4 项能看到文件变更，收起后预览仍在。新回复后仅有文件编辑时，编辑仍然收起。

## 0.3.7 Dev 3 · 2026-12-12

- Codex 长回合的开头可能超出历史分页范围。会话列表显示运行中但缺少回合标识时，从 app-server 读取最新回合的标识和开始时间，恢复底栏计时与实时订阅。公开进度标题跟随回合，兼容摘要增量、完成事件和会话记录，追加消息和上下文压缩保留标题。
- 终端与图形视图显示 Codex 接收追加消息后的等待时长。仅在同一回合的请求日志显示仍在等待响应时提示「等待模型响应」。本机记录中，四条消息均在前一个请求返回 HTTP 408 后进入当前回合。
- 隔离运行 Codex 和 Studio，打开正在执行命令的会话，底栏用时与原生开始时间一致。另一次在读取历史前连续追加四条消息，界面显示四条接收提示，命令结束后同一回合写入四条独立回执，待发区清空。两种记录均解析出相同的公开标题。隔离服务未连接在线模型，未实测在线标题切换和中文翻译。

## 0.3.7 Dev 2 · 2026-12-12

- Codex 二档将文件变更并入命令组，包括回合末尾的编辑。三档同一补丁内各文件之间空一行，新增与修改沿用 Update。隔离窗口只读打开本次四文件编辑记录，二档展开命令组能看到四个文件链接，收起后差异行归零。三档核对了四个标题之间的三处空行。图形视图展开后，后三项的上边距各为一个行高。

## 0.3.7 Dev 1 · 2026-12-12

- Codex 底栏把运行中的命令和起始时间按调用 ID 传到详情弹窗。隔离 app-server 实际运行 iostat，点击运行计时可见命令及递增用时。断开模型服务时观察到 Reconnecting 和重试次数。进度用时移到右侧，在共用弹窗上核对首行坐标，未验证在线标题翻译。
- 二档折叠按屏幕行预览命令输出。实际执行 SQLite 查询，单行 JSON 换到三行。按文件事件还原动态补丁，回读本次会话的新增与修改记录，展开新文件核对 97 行。会话列表简洁、完整视图使用并排的图标按钮。
- 追加与排队消息按客户端 ID 对照接收事件和会话记录，时间留在首行右侧。在隔离会话连续发出两条相同的长消息，一条在当前回合落盘，另一条在下一回合落盘，各出现一次，服务端队列清空。

## 0.3.6 Dev 5 · 2026-12-11

- Codex 终端与图形视图共用推理强度、服务档位双栏选择器。仅开启时在强度后附上 Fast。底栏菜单的「服务档位」只控制显示。隔离窗口中从 low Fast 连选 medium 与 Default，实查会话先写入 medium、priority，再写入 medium、default。图形视图重开后显示 medium，切回 Fast 并隐藏和恢复标记，实际档位仍为 priority。
- 去掉独立的 Progressing。当前进度标题替换 Working，标题弹层按该项开始时间计时，重复收到同标题不重置。隔离会话实际运行命令时无进度标题，确认显示 Working 和计时。隔离服务没有模型登录，未验证在线标题、译文切换和该项计时。

## 0.3.6 Dev 4 · 2026-12-11

- 对话增量重画后重新应用收藏、标记和会话来源。隔离会话中收藏消息、展开最后一条命令后，标记前后均为 #ed6392。最新命令按对话内容定位，跳过本地记录和待发项。用两行真实命令核对了预览、展开后的两行命令及版本输出。
- Codex 读取和切换会话的 serviceTier，和思考强度独立。在隔离的 app-server 通过底栏先关再开，核对了设置事件和会话记录中的 default、priority。底栏按需显示 Progressing，仅从公开摘要提取标题，沿用任务翻译。
- 终端和图形视图共用逐行与整条回复设置。补齐原生命令记录与终端追加输入。隔离服务未登录模型服务，完整的在线分片回复和进度标题翻译仍待核验。
- 聚焦时保留编辑器操作。隐藏标签后实测可见筛选、密度、聚焦和更多。系统状态栏菜单移除当前 Agent 用量项，新增电量开关。插拔电源前后核对了 Discharging 和 Charging。

## 0.3.6 Dev 3 · 2026-12-11

- 底栏在裁剪右侧字段前先移除中断快捷键提示。运行中的排版函数在 93 列显示完整状态，在 77 列保留 Goal、周额度、模型和推理档位，在 63 列才继续收起额度。未向真实账户发送消息。
- Codex 授权行增加整行悬停反馈，键盘焦点独立标识。隔离窗口中验证了重读按钮两端悬停、聚焦和退出。未操作真实应用授权。已有选项的提问可显示编号及折行，无选项的自由问答沿用原样。
- 文件浏览器按可用宽度调整视图菜单与预览。实测 653 像素分屏可见预览操作，388 像素分屏可切换列表、搜索和导航。Mac 打开目录时等待原生能力列表，使用 fs.openFolder 区分打开目录和选中文件。实测点击按钮后同一访达窗口由 4 个标签增至 5 个，再开另一目录增至 6 个。原生接口切回已有目录时返回 reused，标签数不变。未验证缺少辅助功能权限时的系统回退。

## 0.3.6 Dev 2 · 2026-12-11

- 分屏输入区的状态行按行高占位并顶端对齐，消除 WebKit 在左侧内容为空时生成的基线差异。独立窗口内，修复前两栏上边线相差 2.875 个 CSS 像素，修复后两栏的上下边线分别位于 818、846，状态行均位于 860。Chromium 两个分屏同时显示 Working 时也已对齐。
- Codex 在提交消息的请求开始时记录发送阶段。查询会话、保存附件或新建线程时刷新，可手动重试。提交后丢失回执则保留为投递未确认，按客户端消息 ID 与日志和服务器队列核对。隔离的本地服务中，重试只写入一次，队列请求发出后立即刷新，回执到达后只剩一条队列记录。
- 远程连接按请求 ID 管理待发内容、截止时间和分块响应。用本地中转和独立主机断连 60 秒后重连，已过期的文件查询没有发出，未过期的查询正常返回。
- AGY 历史搜索兼容步骤信息新增的检查点字段。验证会话首次建索引和从 SQLite 重读都命中 4 条。会话统计、错误和通知共用按参数启动的 Python 进程，Windows 文件锁改用 msvcrt。隔离主机实测带空格的组件路径、写入错误和重载后读取，数据库完整性检查通过。Windows 原生分支尚未在真机运行。
- 文件编辑器严格检查 UTF-8，保留 BOM，GB18030 回退仅作只读预览。实测 GBK 文件内容可读且无编辑入口，带 BOM 的 UTF-8 文件保存后原有字节不变。Electron 的原子写入保留原文件普通权限位，实测 0755 和 0600 均未改变。
- iOS 原生输入框等待网页确认接收，发送期间防止重复点击。失败、切换会话或草稿已改变时保留草稿。通用 iOS 构建通过，在浏览器中验证空输入、会话不匹配、已有草稿和成功接收。未在 iOS 设备运行。此条和 Electron 权限修复需要对应客户端重新构建。
- 发布后切换开发线不再重复消费更新说明。使用旧版本副本验证默认补丁号、自定义下一版本和重复执行，缺少说明的普通开发更新仍会被阻止。部署检查依赖缺失时返回失败，部署脚本要求明确的成功结果。已有 Chromium 冒烟检查和版本同步检查通过。

## 0.3.6 Dev 1 · 2026-12-11

- Agents 侧栏在高亮搜索词和计算显示宽度前，把会话标题中的换行和连续空白合并成空格。普通列表、置顶列表及打开的会话共用这一步。实测时，一条 AGY 标题高达 88 像素，侵入了相邻行。修复后检查的 103 条都在各自的 22 像素行内。用原来换行后的词搜索能命中并高亮，悬停和切换等宽字体后标题都只占一行。

## 0.3.5 Dev 26 · 2026-12-10

- 将分页 JSONL 预览的翻页按钮和页码移入文件路径导航行。用 74 页的实际文件验证了前后翻页和输入页码跳转，第一页、第二页和末页的正文与原文件逐页核对一致。将窗格从 451 像素拆分至 225 像素后，路径与控件仍在同一行，正文紧接其下，两侧页码可独立操作。

## 0.3.5 Dev 25 · 2026-12-10

- 修复 Codex 更新标题显示 `${path}` 的问题。脚本中的补丁调用和执行器的文件变更记录可以使用不同的 ID。会话读取器通过路径和增删行关联两条记录，以执行器记录的文件为链接目标。在独立 Mac 窗口回放原始编辑记录，核对标题和链接，并点击打开了对应的 JSON 文件。
- 区分 Codex 服务收件与当前回合读入追加消息，记录两次确认的时间。此次现场追加在同一秒送达服务，约 38 秒后写入会话。独立窗口追加时显示了服务已收件，读入后待发送数回到零。
- 修正后台终端等待时显示 `stuck` 的误报。Codex 会话按实际未返回的日志读取请求判断读取延迟。独立窗口等待后台命令 44 秒并收到回复，期间正常显示等待。回放现场记录时，后台代码单独启动的命令出现一次，包含退出码和三行输出。
- 同一脚本内启动并轮询命令时，实测守护进程只广播命令开始和结束。使用已安装的界面运行 23 秒命令，状态栏按实际开始事件计时，退出后清除活动状态，待发送数为零。

## 0.3.5 Dev 24 · 2026-12-10

- macOS 原生桥为异步回复和会话文件操作分配独立执行队列。现场采样和独立复现均显示，WebKit 发起的屏幕使用时间查询占满 Swift 的 8 个共享工作线程。AppKit 和网页仍处理点击，旧桥却无法返回文件读取和聚焦快照。
- 原生日志 `SessionHealth` 按窗口、页面和请求序号记录收件、回复、读档进度、输入事件计数和队列延迟。日志只记录计数和操作名等诊断信息，省略消息、文件路径、击键内容及快照图像。
- 正常重载继续走 WebKit 的导航流程。若 1.5 秒后仍未开始导航，只重试当前窗口已验证来源、已经在本机生成的那份页面。登录和联网请求继续使用原有流程。实测正常重载直接进入新文档，工作线程耗尽时重试一次进入新文档，启动快照撤下后继续读取原会话。
- 重载后按请求序号找到另一条挂起的请求 `rdp.hosts`。子进程、管道及超时处理改用独立队列。相同负载下，原先等了一分钟还未返回的主机列表在 18 毫秒内返回。
- 在独立 Mac 窗口连续打开并关闭 9 次网页，实际读取会话文件并取得 JPEG 快照。本机待更新的签名版本在相同负载下重载后，重新打开原来的 AGY 会话，显示 7 轮历史并继续轮询。两次点击聚焦按钮后窗口恢复原尺寸。随后从 Studio 发往 Codex 验证会话的消息在 5.3 秒内收到回复，正文和会话文件均有记录，待发送数由 1 回到 0。测试期间保留了用户窗口，系统中文输入法候选面板尚未单独验证。

## 0.3.5 Dev 23 · 2026-12-10

- 输入框失焦时清理残留选词状态，记录会话提交与收件时刻。

## 0.3.5 Dev 22 · 2026-12-10

- 为前台会话每 30 秒记录输入事件数、界面延迟和消息读取进度，便于定位卡顿。

## 0.3.5 Dev 21 · 2026-12-10

- 发送前已在底部的会话继续跟随，上翻阅读时保持原位。重开筛选菜单先显示上次计数，再更新变化。

## 0.3.5 Dev 20 · 2026-12-10

- 区分消息收件和回合开始。收到回执后清除相应待发送标记，确认开始时再显示 Working。

## 0.3.5 Dev 19 · 2026-12-10

- 取消根据事件静默时间推断 Codex 正在深度思考的逻辑。

## 0.3.5 Dev 18 · 2026-12-10

- 在输入法选词期间暂缓同步草稿，避免确认候选时误发送。

## 0.3.5 Dev 17 · 2026-12-10

- 完成通知省略回合耗时。

## 0.3.5 Dev 16 · 2026-12-10

- 恢复 Studio 前台通知，默认显示 10 秒，悬停暂停倒计时。

## 0.3.5 Dev 15 · 2026-12-10

- 发消息时保留阅读位置。此版将前台通知改用系统横幅，下一版恢复应用内通知。底部跟随在 Dev 21 补齐。

## 0.3.5 Dev 14 · 2026-12-10

- 默认不在 Codex 用户消息灰底内添加上下空行。

## 0.3.5 Dev 13 · 2026-12-10

- 重新打开长会话时复用已有筛选计数，忽略后隐藏操作按钮。

## 0.3.5 Dev 12 · 2026-12-10

- 手动启动 Mac 客户端时载入待更新版本。此版短暂提供撤销忽略，下一版收起该操作。

## 0.3.5 Dev 11 · 2026-12-10

- 后台重载后恢复会话输入焦点，保留 WebKit 使用中的输入视图。

## 0.3.5 Dev 10 · 2026-12-10

- 微调终端中 emoji 与相邻文字的位置。

## 0.3.5 Dev 9 · 2026-12-10

- 把忽略操作单独放在错误正文下方，长错误也能操作。

## 0.3.5 Dev 8 · 2026-12-10

- Codex 终端收到完整行时更新正文。文件链接兼容未转义的路径空格。

## 0.3.5 Dev 7 · 2026-12-10

- 在 Mac 上接入 Codex 增量回复。下一版调整了终端显示分片的时机。

## 0.3.5 Dev 6 · 2026-12-10

- 会话列表支持 Ctrl 或 ⌘ 点选、Shift 连选和右键批量归档或取消归档。

## 0.3.5 Dev 5 · 2026-12-10

- 将 Codex 会话当前模型和下一条消息的模型选择分开显示，底栏显示当前值。

## 0.3.5 Dev 4 · 2026-12-10

- 固定标签预览采用直角边框，保留标签图标和标题，移除工作目录。后续版本又按会话预览调整了布局。

## 0.3.5 Dev 3 · 2026-12-10

- 额度图先绘制当前采样点，再读取历史。Mac 在异步保存草稿期间保持普通事件循环，完成或超时后通过 AppKit 正常退出。

## 0.3.5 Dev 2 · 2026-12-10

- 统一固定标签页悬停文字预览卡片 `.tov-pin-tip` 样式为 Vibing Studio 原生浮层设计规范（`ui/studio/overview.css`、`ui/studio/overview.js`）：使用 `--st-canvas`、`--st-line`、`--st-shadow`、`--st-r-md`、`--st-font`、`--st-fs`，与菜单/步骤卡片/搜索下拉完全一致。

## 0.3.5 Dev 1 · 2026-12-10

- 优化固定标签页悬停预览为 Safari 风格圆角文字预览卡片（`ui/studio/overview.js`、`ui/studio/overview.css`、`ui/studio/webview.js`）：
  - 悬停 `st-pinned-tab` 时直接在标签下方（底栏模式在上方）弹出 `.tov-pin-tip` 文字卡片，显示加粗标题（最多 3 行自动折行）与次行辅助信息（网页域名、Agent 连接器+目录+运行状态、文件目录或类型），并加入 `webview.js` 挖孔列表避免被原生 WebView 遮挡；
- 新增所有 5h 与每周额度重置提醒通知，归入独立「额度」类别不与消息合并（`ui/studio/local.js`、`ui/live.js`）：
  - `local.js` 的 `recordQuota()` 实时派发 `tsu-quota-snapshot` 事件；
  - `live.js` 新增 `initQuotaResetWatcher()`，同时支持实时快照窗口滚动检测与定时到期检测（持久化去重于 `tsu-quota-reset-watch-v1`），并在 `notifGroupMeta()` 中将 `kind === "quota"` / `system:quota` 归入独立的 `quota`（额度）分组，不再与会话消息或系统通知合并；后台失焦时同步发原生系统通知。

## 0.3.4 Dev 2 · 2026-12-09

- 彻底修复包含超大 `compacted` 单行记录（>16MB）的 Codex 长会话只显示最后几行、往上拉不动且底栏错显 `Jump to bottom ↓` 的问题：
  - `ui/studio/codex.js`：`readPage()` 改为先在当前读取的 `block` 内查找 `\n`，跨大行时以数组线性暂存分块（避免 O(N²) 拷贝），且仅在真正解析出完整行并推进偏移（`start + first < consumed`）时才允许 `MAX_SCAN` 提前返回，不再卡死在 `start === end`；
  - `ui/live.js`：`Jump to bottom ↓` 显示条件增加 `!atBottom()`，内容不足一屏或已在最底部时不再误显示。

## 0.3.4 Dev 1 · 2026-12-09

- 修复切回 Codex 等长会话标签页或滚到顶部附近时，视口下方整段对话显示为空白但滚动条和 `Jump to bottom ↓` 仍在的问题（`ui/live.js`）：
  - `farIO`（`IntersectionObserver`）增加 `!screen.clientHeight` 与零宽高（`boundingClientRect.height <= 0 && width <= 0`）保护，防止切换标签/重排瞬间的假离屏回调把视口内块误标为 `.cvfar`（`content-visibility: hidden`）；
  - `P.revealNear(destination, force)` 移除 `top === 0` 时的提前 `return` 并支持 `force` 跳过 32ms 节流，`resumeHistory()` 切回标签页时立刻调用 `P.revealNear(undefined, true)` 释放视口附近所有 `.cvfar` 块。

## 0.3.3 Dev 18 · 2026-12-08

- 修复在终端重启 `agy`（`agy resume`）后 Studio 长时间自动连不上终端、且底栏状态错停在上一轮 `Worked for ...`（`idle`）的问题（`ui/studio/ext.js`）：
  - `follow()` 检测到 `rt.headless()` 会话的 `.db-wal`/日志变动时，立刻启动 `watchPlanner()` 并触发 `refreshAgy()` + `updateScreen()` 秒级重连新 `tty`；
  - 将窗口可见但未聚焦（用户正在旁边终端操作）时的 `refreshAgy()` 间隔从 60s 缩短至 10s；
  - `syncHistoryPlannerFrame()` 收到活跃 `plannerFrame` 时同步刷新 `lastLiveFrameAt`，并在 `load()` 命中活跃帧/运行中命令时立即拉起 `watchPlanner()` 与推送 `status`。

## 0.3.3 Dev 17 · 2026-12-08

- 优化底栏步骤计数在多步并行时的展示（`ui/live.js`）：收集所有 `status === "in_progress"` 的 1-based 步骤序号，多步同时进行中时显示为 `1&2/3 steps`、`1&2&3/4 steps`（超过 3 步紧凑显示 `1&2+N/M steps`），单步进行中直接显示实际步骤序号。

## 0.3.3 Dev 16 · 2026-12-08

- 彻底修复 `⌘R` /「重新载入以更新」后原生桥接卡死（发送消息卡在「正在发送给 Agent…」、`watch-planner` 全部消失不重启）与 macOS 中文输入法脱离的问题：
  - `app/Sources/Bridge.swift`：`window.reload` / `window.reloadAll` 改为 `DispatchQueue.main.async` 异步派发，避免在 `WKScriptMessageHandlerWithReply` 的 `replyHandler` 返回前同步触发 `loadSimulatedRequest` 破坏 WebKit IPC 通道。
  - `app/Sources/Local.swift` + `app/Sources/WebController.swift`：新增 `Local.cancelPageWork()` 在 `didCommit` 时清理上一页残留的 `jobs`/`procs`/`execPend`（保留 `ptys` 供 `pty.attach` 接回）；在 `didFinish` 中当窗口为 `isKeyWindow` 时重新调用 `window.makeFirstResponder(webView)`，避免 `loadSimulatedRequest` 后 macOS 中文输入法（`NSTextInputContext`）脱离。
  - `ui/studio/ext.js`：补充 `pageshow` 监听重置 `pageUnloading = false`，并将 `--send-iterm` 超时从 45s 收紧至 20s。

## 0.3.3 Dev 15 · 2026-12-08

- 修复开启回复翻译（「只显示译文」）时 AGY 与 Codex 回复完全没有流式输出的问题：
  - 根因：AGY `plannerFrame.answer`（`ui/live.js:8407`）与 Codex `codexLiveText`（`ui/live.js:8380`）同时设置了 `whole: true` 和 `streaming: true`；而 TUI（`ui/live.js` 正常模式、筛选模式、`trN()`）与 GUI（`ui/studio/gui.js` 正常模式、`translateReply()`）在触发翻译和隐藏为 `…` 时只检查 `!p.whole`，忽略了 `p.streaming` / `p.acpLive`，导致每一帧流式输出都被当成已完成段落送去翻译并隐藏成 `…`。
  - 修复：统一用 `textStm = !!(p.streaming || p.acpLive || stm)`（GUI `textStreaming`）保护流式输出，流式阶段实时渲染、不发无效半截翻译请求、不被 `…` 遮住，等流式结束后再触发翻译。

## 0.3.3 Dev 14 · 2026-12-08

- 彻底修复 AGY 思维链结束转入工具调用/翻译瞬间消失的问题：
  - `ui/studio/agy_sessions.py`：`_query_planner_frame()` 在前一个活跃 `step_type=15` 刚完成且最新行已切到工具步（`step_type != 15`）时，先补发一次 `done=True` 的完整思考帧，避免直接发 `clearFrame` 导致丢失末尾内容和闪烁。
  - `ui/studio/ext.js`：`watchPlanner` 收到 `clearFrame` 时不再立即清空带正文的 `rt.plannerFrame`，改为标记 `done: true, clearedAt` 并触发 `follow()`；将 `syncHistoryPlannerFrame()` 移至 `applyMessages()` 之后，仅在历史已落盘或超时后才清掉 `rt.plannerFrame`，确保思维链从流式 → 翻译 → 落盘全程零空窗。
- 修复闲置 Codex 会话打开卡死黑屏 30 秒以上的问题（`ui/studio/codex.js`）：
  - `seedFilterHistory()` 改为按需懒构建（`rt.filterReady()`），不再在每次打开标签页时自动后台全量解压/解析数百 MB `.zst` 或数 GB `.jsonl` 日志把主线程和原生桥接打满；
  - `preloadQuestions()` 延后到首屏历史渲染之后执行，并对超大日志（`.zst` > 8MB / `.jsonl` > 32MB）跳过自动全量扫描（打开问题筛选时仍按需执行）；
  - 为 `.zst` 归档会话新增 IndexedDB 缓存（`cx-zst-v1:`），命中后毫秒级秒开；`cx-origin:` 持久化到 `localStorage`；`readPage()` 回溯上限限制为 16MB，大页 `feedLine` 每 16ms 让出主线程。

## 0.3.3 Dev 13 · 2026-12-08

- 修复开启「只显示译文」后思维链在翻译过程中整段消失（变成单个 `…` + 大片空白）的问题：
  - `ui/studio/translate.js`：`thought()` 在翻译请求未返回时改为保留 `source` 原文并返回 `pending: true`，不再覆盖为 `"…"`。
  - `ui/live.js` 与 `ui/studio/gui.js`：移除将 `pending` 思维链清空为 `"…"` / 空白行的分支，翻译期间保持原思维链可见，译文到达后原地无缝切换并保留点击切换原文功能。

## 0.3.3 Dev 12 · 2026-12-08

- 修复 AGY 运行状态行残留终端右对齐 `↓` 箭头和大段空白的问题（如 `Working (22s · searching web for 2s        ↓)`、`Working (32s · generating...        ↓)`）：
  - `ui/studio/agy_sessions.py`：`parse_terminal_screen()` 剥离行尾独立 `↓`/`↑` 指示符并折叠连续空白。
  - `ui/live.js`：`agyWorkingActivity()` 同步剥离行尾 `↓`/`↑` 与多余空白，确保 `generating...` 尾随省略号也正常清理。

## 0.3.3 Dev 11 · 2026-12-08

- 为 Markdown 表格新增行内代码未转义竖线 `|` 容错（覆盖 TUI、GUI 与 Markdown 文档预览）：
  - `ui/live.js`：新增 `fixTableCodePipes()` 并导出到 `TSU_MD.fixTableCodePipes`，仅在真实 GFM 表格行（跳过围栏代码块）按原始未转义 `|` 切分超出分隔行列数时，将闭合反引号（含多反引号与连续 `||`）内的未转义 `|` 补转义为 `\|`，避免严格 GFM 解析器丢弃后半截单元格内容。
  - `ui/studio/gui.js`：升级 GUI 表格行 `cells()` 切分逻辑，支持 `\|` 转义与闭合反引号内竖线保护。
  - `ui/studio/studio.js`：Markdown 文档预览同步经过 `TSU_MD.fixTableCodePipes()`。

## 0.3.3 Dev 10 · 2026-12-08

- 通过 `tools/stage-app.sh` 编译并放入待更新目录新版 macOS 原生 `Vibing Studio.app`，使以下已完成的 Swift 原生修复正式生效：
  - `app/Sources/WebController.swift` + `Bridge.swift` + `AppDelegate.swift`：`⌘R` 刷新直走 `reloadPageNow()`（`stopLoading()` + `showLocal()`），避免旧版 `location.reload()` 在 `loadSimulatedRequest` 页面上卡死 `WKWebView` 原生桥接、输入法与拖拽；
  - `app/Sources/WebView.swift`：修复接管拖放后误调 `super.draggingEnded` 弄坏 `WKWebView` 拖放状态导致拖图失效的问题；
  - `app/Sources/AppDelegate.swift` + `DesktopWindow.swift`：修复 `⌘Q` 退出偶发卡死。

## 0.3.3 Dev 9 · 2026-12-08

- 修复在输入框右键选择「粘贴为纯文本」（或粘贴含 `\r` / `\r\n` / `\u2028` / `\u2029` 的短文本）后出现换行错位、第 2 行缺失 2 格缩进、方块光标与中文输入法候选框漂浮在第 1 行右侧的 bug：
  - 根因：macOS `WKWebView` 中 `document.execCommand("insertText", false, text)` 不会把 `\r` 规范化为 `\n`（实测 `ta.value` 直接保留 `\r`），而 `wrapKeep()` 仅按 `\n` 切分且 `TTU.visibleWidth("\r") === 0`、`TTU.ansiToHtml` 原样透传 `\r`，于是 `caretRow` 仍留在第 1 行、光标横坐标累加后续文本宽度，同时 WebKit 在 `white-space: pre` 中遇到原始 `\r` 强制折到第 2 行第 0 列。
  - 修复：`ui/live.js` 新增 `normalizeClipboardText()` 与 `sanitizeTextareaLineBreaks()`，在 `insertClipboardText()`、`pasteFromClipboard()`（同步改为 `ta.focus({ preventScroll: true })`）、`TSU_CHAT_PASTE.text()`、`V.pasteText()` 与 `V.inputChanged("input")` 统一规范化 `\r\n` / `\r` / `\u2028` / `\u2029` → `\n`；同时加固 `wrapKeep()` 按 `/\r\n|\r|\n|\u2028|\u2029/g` 切行并精确维护 `offset`，并在 `P.drawCaret()` 过滤非 `\n` 换行符。

## 0.3.3 Dev 8 · 2026-12-08

- 修复点击折叠条目（压缩摘要、工具调用等）向上顶走标题而非原位向下展开的问题：`ui/live.js` `onTranscriptClick` 对所有 `^\d+:` 键的 `.grp` 同步最新回合索引（避免前置加载历史后 `data-key` 失配导致锚点查询失败），并在 `drawTurn()` 后立即与下一帧 `rAF` 二次以 `user` 模式钉死原 `y0`（脱离贴底自动跟随），确保标题纹丝不动、展开内容原位向下生长。
- 优化 AGY 压缩单行文案：`ui/live.js` 改为 `● 已压缩 xM 上下文至 y，耗时 z`（英文 `● Compacted xM context to y, took z`）。
- 大幅提速 AGY 重启/重载历史加载：`ui/studio/ext.js` 原本将 `fileRevision`（含 `.db-wal` mtime/size）传给 `TSU_LOCAL.cachedHistory(scope, before)`，导致重启期间 `.db-wal` 只要变动 1 字节就整份丢弃 IndexedDB 缓存并全量重下 20MB gzip；改为无条件先读取本地缓存秒开（Stale-While-Revalidate），命中缓存时直接填充 `knownPrefix` / `turnHashes`，后台紧接着用 `--known-prefix` 仅增量拉取最新变动回合。

## 0.3.3 Dev 7 · 2026-12-08

- 更新后默认改为在后台标签页打开「更新内容」并新增设置项：
  - `ui/live.js`：`ws.newTab(spec, opts)` 支持 `{ background: true }`（插入当前标签右侧但不切走焦点、`p.off = true`）；
  - `ui/studio/studio.js`：`openPage()` 透传 `opts.background`，在 `SET_DEF` / `设置 › 通用` 新增 `afterUpdateChangelog`（`background` 后台打开默认 / `foreground` 前台打开 / `off` 不自动打开）；
  - `ui/studio/changelog.js`、`ui/studio/browser.js`、`ui/studio/i18n.js`：`afterUpdate()` 按 `afterUpdateChangelog` 打开更新内容，并在 `browser.js` 中保留后台打开的 `.tab-notes-dot` 未读圆点直到点开查看后再清除，同步补齐英文词条。

## 0.3.3 Dev 6 · 2026-12-08

- 优化 AGY 上下文压缩记录为对齐 Codex 风格的极简单行样式：`ui/live.js` 将原本两行居中横线+副行收拢为单行 `● 已压缩上下文 · N 步 · pre → post · 耗时`（英文 `● Context compacted · ...`），点击或 `ctrl+o` 仍照常展开/收起摘要。

## 0.3.3 Dev 5 · 2026-12-08

- 精简 AGY 压缩分隔条副行文案：`ui/live.js` 移除副行末尾的 `ctrl+o 查看摘要` / `ctrl+o to see summary` 提示字样（点击分隔条或 `ctrl+o` 仍照常展开/收起 Markdown 摘要）；`ui/studio/agy_sessions.py` `_recent_db_planners()` 同步放宽 `step_type=23` 查询条件至 `status IN (3, 5)`。

## 0.3.3 Dev 4 · 2026-12-08

- 修复重启或缓存升级（如 `v5 → v6`）时多标签并发加载大 AGY 会话互相饿死再次报「Studio AGY 历史记录读取超时」，以及报错后标签仍亮绿点的问题：
  - `ui/studio/ext.js`：`readAgy()` 对 `--session` 引入跨标签串行队列 `runSerializedSessionLoad()`，防止多个大标签并发抢占 JS 主线程与 `TSU_LOCAL.read` 桥接导致 30s 分块超时；同时将 `--session` 的 `exec` 与分块读超时从 45s/30s 放宽至 90s，并在 `load()` `finally` 走 `reset` 时同步补发 `status`。
  - `ui/live.js`：`tabStatus` 补入 `V.studioErrorLabel()`、`V.errorLabel()` 与 `V.reconnectLabel()`，确保 `Studio` 错误或连接器错误出现时标签红灯立即刷新而不再停留绿灯。

## 0.3.3 Dev 3 · 2026-12-08

- 补齐 AGY 上下文压缩（`compact`）历史与实时状态显示（对齐 Codex / Claude Code）：
  - `ui/studio/agy_sessions.py`：`step_times()` 同步解码 `step_type=23`（`CHECKPOINT`，含历史 `status=5` 与最新 `status=3`）的起止耗时与 `f30` 步数区间（`f12 - f11`）；`_recent_db_planners()` 同步合成最近未刷盘的 `step_type=23` 记录确保 `/compact` 后即时显示；`history()` 处理 `CHECKPOINT` 输出 `role: "compact"` 独立回合（提取 `<summary>` 正文、记录 `pre` / `summaryTokens` / `steps` / `duration`，由下一条 `PLANNER_RESPONSE` 回填精确 `post`，并设置 `final_at`），同步新增 `_query_compacting()` 在 `history()` 与 `watch_planner()` 推送实时压缩状态（缓存键升级为 `planner-steps-v15`）。
  - `ui/studio/ext.js`：将 IndexedDB 缓存键升级为 `agy-history-branch-v6`，在 `applyMessages()` 与 `cacheHistory` 分页中同步 `compact` 独立回合边界及回合中自动压缩后的 `cont: true` 续接回合；接入 `rt.compacting`（来自 `watch_planner`、`history` 与终端状态行）并在 `hasCompletedLastTurn()` 支持末尾 `last.compact`。
  - `ui/live.js`：`turn.compact` 为 AGY 渲染居中 `── 已压缩上下文 ──` / `── Conversation compacted ──` 分隔条与自适应折行统计副行（点击或 `ctrl+o` 展开 Markdown 摘要，复用现有翻译与过滤逻辑）；`workRows()` 在 AGY `rt.compacting` 时显示紫色 `Compacting conversation…` 计时行，标签页与置顶图钉自动复用 `.tab-compact-dot` 紫灯。

## 0.3.3 Dev 2 · 2026-12-08

- 修复多 `agy` 实例并存（如无头 `agy acp` 卡住后用户在终端 `agy --resume` 继续）时 Studio 停在旧回合不更新的问题：`ui/studio/agy_sessions.py` 的 `branch_rows()` / `rows()` 遇到带 `\n` 的损坏/交错 JSONL 行改为 `continue` 跳过（不再 `raise` 导致整次 `history()` 失败并在前端被 `catch` 吞掉），同时新增 `_stamp_matches()` 将 `.db` 与 `transcript.jsonl` 的时间戳比对放宽至 ±2 秒容差（缓存键升级为 `planner-steps-v14`）。

## 0.3.3 Dev 1 · 2026-12-08

- AGY 额度查询迁至官方 `agy usage --json`：`ui/studio/agy_sessions.py` 新增 `_weekly_quota_cli()`，在 `weekly_quota()` 中优先调用 `agy usage --json` 解析 `command.data.groups[].buckets`（零 PTY 冷启动、零额外内存峰值），失败时自动回退旧版 PTY `agy --settings` 抓 `statusLine`。
- 适配 `agy 1.5.26+` 本地 `LanguageServerService` 启用 CSRF 鉴权：`ui/studio/agy_sessions.py` `session_rpc()` 在收到 `csrf` / `unauthenticated` 报错时按方法名映射为清晰中文提示（引导在 `agy` 终端使用 `/rename`、`/rewind` 或直接回复），并更新 `docs/UPSTREAM_ISSUES.md` 记录 `1.5.26` 变更与 `agy usage --json` 接入状态。

## 0.3.2 Dev 31 · 2026-12-07

- 修复 AGY 发送新消息时偶发与上一条提问粘连、短暂吞掉中间 Agent 刚回的消息几秒后再恢复的问题：
  - `ui/studio/agy_sessions.py`：将 `_trailing_db_planners(path, max_logged_step)` 升级为 `_recent_db_planners(path, limit=20)`（缓存键升级为 `planner-steps-v13`），与 `history_rows()`、`errors` 一同按 `(step_index, _from_db)` 做 `heapq.merge` 去重——即使新提问 `M2 (step N+2)` 比上一轮回复 `R1 (step N+1)` 更早落盘到 `transcript.jsonl`，也能从 `.db` 精准插回 `step N+1` 避免 `R1` 短暂消失。
  - `ui/studio/ext.js`：`send()` `finally` 阶段为 `latestText` / `latestThought` 附加 15 秒 `_keepUntil` 保护期（不再立刻从 `activeTexts` / `activeThoughts` 失效），在 `transcript.jsonl` 完成刷盘前防止增量 `load()` 抹掉刚流式画出的回复。

## 0.3.2 Dev 30 · 2026-12-07

- 修复 Vibing Studio 偶发「窗口仍可滚动，但 `⌘R`、菜单栏 `窗口 → 重新载入页面` 与 `⌘Q` 退出均无响应，只能强制退出」：
  - `app/Sources/WebController.swift`、`app/Sources/Bridge.swift`、`app/Sources/AppDelegate.swift`：新增 `WebController.reloadPageNow()`（对 `loadSimulatedRequest` 载入的本地界面直接 `webView.stopLoading()` + `showLocal(...)`，避免 WebKit 对 simulated request 静默忽略 `webView.reload()` / `location.reload()`），`flushAndReload()` 改调 `reloadPageNow()` 且超时定时器加入 `.modalPanel` + `.common` runloop mode；桥接层新增 `window.reload`。
  - `app/Sources/DesktopWindow.swift`、`app/Sources/AppDelegate.swift`：`⌘Q` 改为 `DispatchQueue.main.async { NSApp.terminate(nil) }` 避免在 `performKeyEquivalent` 内重入终止；`applicationShouldTerminate` / `flushThenQuit` 增加 `terminating` / `willTerminateRan` 保护（二次 `⌘Q` 直接收尾退出），在 `finalizeBeforeExit()` 清理隐藏 `standby` 窗口，并在 `reply(toApplicationShouldTerminate: true)` 后挂 1.5s 兜底防止 AppKit/WebKit 吞掉退出回执导致永不退出（原生改动待下次重编 macOS `.app` 后生效）。
  - `ui/live.js`：`TSU_TERM.reload()` 在 Studio 模式（无 `TSU_DESK`）下不再因 `persistAll()` 返回 falsy 静默 `return`，为 `reloadingPage` 增加 3 秒超时复位防永久锁死，并优先通过 `nadosNative.call("window.reload")` 触发原生直载（旧原生壳自动回退 `location.reload()`）。

## 0.3.2 Dev 29 · 2026-12-07

- 修复 `Dev 27` 导致超大 AGY 会话重启恢复报「AGY 历史记录读取超时」的回归：`ui/studio/ext.js` `readAgy()` 此前将分块 `TSU_LOCAL.read()` 与纯内存 gzip `reader.read()` 共用 `exec` 阶段的 45s `AbortController`（重启并发加载 8.6 MB gzip 历史时易撞总 45s 线被腰斩，且远程 `ticket` 主动 `controller.abort()` 也会误触发）；改为 `exec` 完成后立即 `clearTimeout(timer)`、分块 `TSU_LOCAL.read()` 使用独立 30s `readWithTimeout()`、移除纯内存 `reader.read()` 中断，并将 `JSON.parse` 切片时长由 5ms 调至 16ms。
- 修复终端挂载 AGY 会话在后台 `1 task(s)` 运行期间最新一轮已完成回复丢失且持续卡在 `Working (stuck for ...)`：
  - `ui/studio/agy_sessions.py`：`history()` 新增 `_trailing_db_planners()`（并将缓存键升级为 `planner-steps-v12`），当 `agy` 已将完成的 `step_type=15, status=3`（`PLANNER_RESPONSE`）写入 SQLite `.db` / `.db-wal` 但因后台任务保持 trajectory 运行尚未刷盘到 `transcript.jsonl` 时，直接从 `.db` 合成缺失的尾部思考与回复正文并回填 `finalAt`；同时放宽 `parse_terminal_screen()`，在窄终端窗口省略右侧 `auto · model · effort`、仅展示 `? for shortcuts` 或 `esc to interrupt` 时仍结合上方 composer 边框正确识别终端帧。
- 分离「Studio 自身错误」与「连接器/Agent 错误」语义色表与状态灯：
  - `ui/studio/studio.css`、`ui/panes.css`、`ui/studio/fonts.css`：新增独立命名的 `--st-err-studio*` 与 `--st-err-agent*` 语义 token（当前共享 danger 色值）及 `.vs-studio-err` / `.vs-studio-err-tag` / `.tab-studio-err-dot` / `.pin-tab-studio-err-dot`。
  - `ui/studio/ext.js`、`ui/studio/dsh.js`、`ui/live.js`、`ui/studio/browser.js`：历史读取失败改为 `{ studioError, at, parts: [] }`，对话区渲染为带 `Studio` 标签的红色错误行（不再使用灰色 `note`），`V.studioErrorLabel()` + `tabLight()` 立即点亮 `.tab-studio-err-dot` 红灯（不再误亮绿灯）。

## 0.3.2 Dev 28 · 2026-12-07

- 修复 AGY `Web Search(...)` 工具调用折行未对齐：`ui/live.js` 原先按 `P.cols - 2` 折行并仅给 `searchRows[0]` 拼上 `● Web Search` 前缀，遗漏了后续续行的 2 格悬挂缩进；改为对 `i > 0` 统一前置 `"  "`，与 `Web` 首字母及下方 `⎿` 严格对齐。

## 0.3.2 Dev 27 · 2026-12-07

- 修复 `Working (XXs)` 耗时偶发跳秒（如 `25s → 27s → 29s`）：
  - `ui/live.js`：`workRows()` 与 `agyWorkingActivity()` 将传入 `F.dur()` 的运行中耗时先按 `Math.floor(ms / 1000) * 1000` 向下取整，消除 `fmtDur()` `Math.round()` 在 `.5s` 边界受定时器抖动跳秒；新增 `workingClockKey(now)` 同时追踪主耗时与运行中命令的真实整秒（替换 `tick()` 的 `Math.floor(Date.now() / 1000)` 墙钟整秒门控，消除 `started % 1000` 相位拍频跳秒）；在 120ms `updateWorkingSpinner()` 轮询中监测 `workingClockKey` 边沿并调用轻量 `renderInput(false, false)`（`frame(false)` 避免首帧递归），使 AGY / DSH / Codex / Claude / pi 全部严格逐秒递增。
  - `ui/studio/ext.js`：抽出 `emitWorkingClockIfTicked()` 并移至 `loading || checking` 提前返回之前，同时改按 `Math.floor((now - started) / 1000)` 门控，避免大 `transcript.jsonl` 异步重载（0.8–1.8s）期间冻住非 `fsash`/GUI 计时器。
- 修复终端挂载 AGY 会话已完成却在 Studio 卡住不刷新且残留 `Working (stuck for ...)`：
  - `ui/studio/agy_sessions.py`：`parse_terminal_screen()` 改为扫描末尾 6 行非空文本（修复窄窗状态栏 `/tasks` 折行导致 `lines[-1]` 失配返回 `{}`）、兼容 `[─━―]{6,}` 分隔线与右缘截断的后台任务状态（如 `runn` / `comp` / `fail` / `canc`），并在存在 `? for shortcuts` 且无 `esc to interrupt` 时清除盲文误判。
  - `ui/studio/ext.js`：新增 `hasCompletedLastTurn()`（`rt.finalAt >= last.at` 且无运行中前台工具）防止后台 `1 task(s)` 任务残留 `summaryWorking` / `cascadeWorking` 误判忙碌；`rt.state()`、`updateScreen()`、`follow()` 与 `syncHistoryPlannerFrame()` 在终端帧确认空闲（`hasTerminalFrame && !terminalWorking`）后 5 秒自动释放过期 `plannerFrame` / `runningCommands` 与 `historyToolWorking`；`terminalWorking` 由 `true → false` 时清空 `revision` 触发立刻重载；`follow()` 新增运行中 15s 停滞复检（45s 清 `knownSource`）；`load()` `catch` 重置 `knownSource` / `knownPrefix` 并记录 `console.warn`；`readAgy()` 为分块 `TSU_LOCAL.read()` 与 gzip `reader.read()` 补上 `controller.signal` 45 秒超时保护，防止 `loading` 永不归零。
- 底栏 `N Steps Done!` 保留时长由 `10s` 调整为 `60s`（`ui/live.js` `STEPS_DONE_MS = 60000`；出现新待办步骤时立即清空切回进度显示，展开任务弹窗期间保持显示）。

## 0.3.2 Dev 26 · 2026-12-07

- 修复中文 Markdown 粗体包含行内代码时 `**` 错位裸露 Bug：`ui/live.js` `cjkEm()` 原先按 `` /(`+[^`]*`+)/ `` 切段后对每段独立跑 `emFix()`，导致 `` **大头确实是 `agy` 本身**（... `` 跨反引号失配并把后续 `**` 错挪到括号/逗号之后；改为 `maskInlineCode()` 精确匹配反引号长度替换为私有区占位符 `\uE000idx\uE001`，再在整行上以 `**` 分隔符栈配对（忽略转义 `\*`、3 个及以上 `*`、空白相邻非法开闭符与未闭合孤立 `**`，支持粗体内单 `*` 及 3+ 围栏代码块）。
- 统一语义色表、圆角阶梯与玻璃细线 Design Tokens：`ui/studio/studio.css` `:root` 与 `html.light` 正式定义 `--st-focus`、`--st-accent`（跟随 `--st-focus` 兼容 Claude/macOS 主题覆写，同步修复 `ccinfo.css`、`clips.css`、`devices.css`、`eco.css`、`rdp.css`、`vsplit.css` 原先引用未定义 `--st-accent` 退回 `#0a84ff` 的问题）、`--st-accent-fg` / `--st-on-accent` / `--st-accent-soft` / `--st-accent-ring`、`--st-info` / `--st-success` / `--st-success-soft` / `--st-warn` / `--st-warn-fg` / `--st-warn-soft` / `--st-danger` / `--st-danger-fg` / `--st-danger-soft` / `--st-dnd`、`--st-mark-fav` / `--st-mark-flag` / `--st-mark-both`、`--st-brand-claude`、同心圆角 `--st-r-xs..xl` / `--st-r-pill` 与 `--st-hairline` / `--st-hairline-soft` / `--st-glass-blur` / `--st-glass-sat`，并将 `studio.css`、`clips.css`、`askpop.css`、`macos.css` 中的散落硬编码色值与通知/控制中心圆角统一迁移至上述 token。
- 优化 Studio 侧 `agy` 进程内存与僵尸回收（基于现有 `agy` 二进制）：
  - `ui/studio/agy_acp.py`：新增 `_default_gomemlimit()` / `_agy_env()`（`env.setdefault("GOMEMLIMIT", ...)`：<=18 GB `512MiB`、<=38 GB `768MiB`、更高 `1024MiB`）；拆分 `last_io`（仅真实 RPC/stdout 更新）与 `last_bg_check`（20s 轮询节流）；新增 `_has_live_work_children()`（忽略无孙进程的空闲 `session_mcp.py`）、`_is_retired_marker()` 与 `_transcript_quiet_for()`，实现 5 分钟静默核验并清理漏终态 `background` `toolCallId`、旧代 worker 2 分钟静默回收、30 分钟零 I/O 且 transcript 未变动且无活跃子进程僵尸硬回收，并在 `finally` 关闭阶段为 `terminate()` 增加 3s `kill()` 兜底。
  - `ui/studio/ext.js`：`refreshQuota(force)` 将冷启动 `agy --settings` PTY 探针周期从 5 分钟/1 分钟放宽至 15 分钟/3 分钟，窗口 `document.hidden` 时跳过，并通过 `localStorage`（`tsu-agy-weekly-next` + `storage` 事件）跨窗口共享冷却与最新额度结果。

## 0.3.2 Dev 25 · 2026-12-07

- 通知中心清空后自动关闭弹窗：`ui/live.js` `toggleGlobalNotifications()` 在 `clear-all` 淡出顶部操作栏与列表后先调用 `closeSessionNotifications()` 再执行 `TSU_NOTIF.clear()`，避免闪出「没有通知」空卡片；新增 `archiveAndMaybeClose()` 同步覆盖 `clear-group`、`dismiss`、`cancel` 与非会话卡片点击清空最后一条的场景（原本无未读时主动点铃铛仍保留「没有通知」提示）。

## 0.3.2 Dev 24 · 2026-12-07

- 拆分「专注模式」（是否打扰）与「通知详细度」（`推荐` / `最详细`），默认屏蔽前台可见会话通知：
  - `ui/live.js`：新增 `notifDetail`（`tsu-notif-detail-v1` 跨窗同步，默认 `recommended`「推荐」 / 可选 `verbose`「最详细」）与 `TSU_NOTIF.detail()` / `setDetail()` / `isSessionForeground()` / `isStudioFocused()` / `shouldNotify()`；新增 `isPaneShownInDoc()`、`visibleSessionIdsInDoc()` 与轻量跨窗口可见会话心跳 `tsu-notif-fg-wins-v1`（覆盖当前激活标签、同屏可见分屏面板、同会话多开可见副本、聚焦模式隐藏的非当前 `.tgroup`、以及多窗口同屏可见状态；窗口最小化/遮挡即 `document.hidden` 时视作后台）；在 `TSU_NOTIF.push()`、`showNotifBanner()` 与 `syncNotifButtons()` 实时 `unsent` 横幅循环统一加 `shouldNotifySession()` 守卫；控制中心 `toggleControlCenter()` 将「专注模式 › 标准」文案校准为「允许提醒 / 按详细度弹出」，并在其下方新增全宽分段卡片「通知详细度」（`推荐` · 仅后台会话 / `最详细` · 含前台全部）。
  - `ui/studio/studio.css`：新增 `.st-cc-detcard`、`.st-cc-dethd`、`.st-cc-detsub` 与 `.st-cc-seg.is-full` 样式（沿用 `7px / 5px / 3.5px` 同心圆角）。
  - `ui/studio/studio.js`：`noteTick()` 的 `api_error` 与 `done` 分支（保留 `TSU_LEDGER.recordError()` 遥测与 `p.finishedAgent` 标签点分离）以及 `needsList` 轮询的 `waiting` 分支统一改用 `TSU_NOTIF.shouldNotify()` 与 `TSU_NOTIF.isStudioFocused()`，同步修复 `waiting` 在应用前台重复弹系统通知及重载初次扫描误弹；在 `SET_DEF`、`SET_ABOUT`、`setv()`、`loadSettingsFile()` 与「设置 › 通用」新增并双向同步 `notifDetail`。

## 0.3.2 Dev 23 · 2026-12-07

- 移除顶栏控制中心按钮角标圆点：`ui/studio/studio.css` 删除 `.st-lay button[data-l="control"].is-focus-work::after` 与 `.is-focus-dnd::after` 蓝/紫圆点样式，`ui/live.js` 同步移除这两个状态类的切换（控制中心按钮保持干净单色，专注/勿扰状态保留在 `title` 提示与通知铃铛上）。

## 0.3.2 Dev 22 · 2026-12-07

- 修复切换标签组聚焦模式时 `.st-tacts` 右端操作图标横向位移 26px：`ui/live.js` `drawActs()` 将随 `st-focus` / 分组数 / 右键隐藏条件显隐的 `[data-t="switch-group"]` 与 `[data-t="split"]` 移至 `tmuxButton` / `filterButton` 左侧，使 `[message-filter]`、`[text-filter]`、`[pop-terminal]`、`[focus]`、`[lay]` 与 `[more]` 严格锚定于标签栏右端（单分组进入/退出聚焦、多分屏 `split` ↔ `switch-group` 1:1 互换、隐藏 `split` 及跨标签类型切换时常驻按钮均为 0px 位移；`bindFocusHoldPreview()` 的 `rightDist` / `btnOffsetX` 同步保持零偏移，消除单分组退出聚焦后原位落到分屏按钮的问题）。

## 0.3.2 Dev 21 · 2026-12-07

- 修复 AGY 后台/无头会话 `Esc` 报「该会话没有在终端前台运行」与假忙碌死锁：
  - `ui/studio/agy_acp.py`：`exchange()` 新增可选 `timeout` 避免卡死套接字阻塞中断；`handle()` 的 `interrupt` 分支支持 `force` 参数，且在 `not loaded`（卡在 `initialize` / `session/resume`）或 `force=True` 时向 `agy acp` 子进程发送 `SIGINT` 并返回 `forced: True`。
  - `ui/studio/agy_sessions.py`：新增 `_active_markers()`（覆盖当前与旧代 `agy-runs` 锁文件）、`_session_agy_owners()`（扫描 `presence/*.lock` 及 `--conversation` / `--resume` / `-r` 后台进程）、`_signal_agy_pid()` 与 `_signal_acp_children()`；`interrupt(sid, force=False)`（新增 `--force`）按序处理：Studio ACP 套接字（`3s` 超时，兼容未返回 `forced` 的旧代守护进程并自动回退信号子进程）→ `stream-json` 进程 → 前台终端 `Esc` → 非前台终端/独占外部后台 `agy` 进程（拒绝误杀多会话共享进程）→ 无任何存活持有进程时返回 `{"interrupted": False, "idle": True}` 而不再误报「该会话没有在终端前台运行」。
  - `ui/studio/ext.js`：`rt.interrupt()` 支持 1.2–25s 内二次 `Esc` 自动升级 `--force`，收到 `res.idle` 时立即清理残留 `plannerFrame` / `runningCommands` / `historyToolWorking` / `terminalWorking` / `_stall` 及超时 `sending` 并触发刷新；`syncHistoryPlannerFrame()` 与 `follow()` 补齐 `lastLiveFrameAt` 与无存活持有进程（`!workingSince && cascadeWorking !== true && tty === ""`）自动释放残留 `plannerFrame` / `runningCommands`，修复 `plannerWatch` 存活导致假忙碌死锁的问题。

## 0.3.2 Dev 20 · 2026-12-07

- 通知横幅与通知中心内容/层级全面升级：`ui/studio/studio.js` 新增 `notifPlainText()`、`notifExtractToolHint()`、`summarizeTurnForNotif()` 与 `summarizeWaitingForNotif()`，修复原先 `noteTick()` 依赖各连接器未实现的 `rt.tail()` 导致正文恒空的问题——优先提取最后一次工具调用之后的最终回复文本（或 `phase === "final"`，回退 `turn.answer`），去除 ANSI/代码块/Markdown 语法与链接 URL 并脱敏主目录路径，同时汇总真实轮次统计（`>= 3s` 耗时、改动文件名、命令数、子任务数、失败项；纯工具无正文轮次回退改动文件或最后命令）；`needsList` 等待确认同步提取 `ask_question` 问题、待执行命令或最后文本；`api_error` 补齐 `HTTP xxx` `detail` 与 Bearer/路径脱敏；补上 `!p.program.loadingSession` 防止切会话加载历史误弹窗，并同步改进原生 `N.call("notify")` 文案。
- `ui/live.js` 新增共享 `notifDisplayParts()` 统一驱动 `showNotifBanner()` 与通知中心 `cardHtml()`（兼容旧 SQLite 历史记录）：会话通知首行加粗直接显示 `sourceName`（会话名），次行按 `kind` 展示 `is-meta` 统计或 `is-warn`（琥珀）/ `is-err`（红）状态，纯文本短回复省略废话副标题；横幅/面板上限微调至 `368px`、停留 `6s` / `8.5s` 并同步更新控制中心「预览横幅」示例；`ui/studio/studio.css` 补齐 `.st-nf-sub.is-meta/.is-warn/.is-err` 浅深色样式并将 `.st-nf-body` 放宽至 3 行截断。

## 0.3.2 Dev 19 · 2026-12-07

- `Agent Sessions` 简洁模式悬停 Token 条改为实底贯通整行：`ui/live.js` `setupCompactTokenFlyout()` 与 `ui/studio/studio.css` 移除 `.ts-row-fly` 上触发 `html.termapp .terminal-style-ui { background: transparent }` 的 `terminal-style-ui` 类，改用 `var(--st-bg2)` 叠 `linear-gradient(var(--st-hover))`（选中行 `.is-cur` 叠 `--st-active`）确保浅深色全主题 100% 不透明无透字，配 `0.5px` 外环与轻阴影；由侧栏外侧割裂小标签改为克隆 `.ts-it` 原位覆盖（`left: rr.left`、`top: rr.top`、`height: rr.height`，锁定 `.ts-dn` `min-width` 防抖动并自动展开被省略的长标题，相对时间 `.ts-dt` 仅保留原位一份不再重复），通过 `.ts-fly-wing` 与 `1px × 11px` 细竖线 `.ts-fly-sep` 贯通跨过侧栏分隔线衔接 `in+out+cache`（无 Token 且未截断时不弹出，右侧停靠 `.st-sright` 自动向左贯通，并补齐 `contextmenu` / `resize` 与滚动裁切隐藏）。

## 0.3.2 Dev 18 · 2026-12-07

- 底栏额度弹窗迷你图重排、直角化、单曲线与完整 `this week` 横轴：`ui/live.js` `showAgentQuota()` 与 `ui/studio/studio.css` 将两张纯单色趋势图由并排双列改为上下两行全宽堆叠（`.qt-charts` `flex-direction: column`，`display: block` 弹窗 + 绝对定位 `<svg>` 与轴标确保 `.qt-charts-wrap` 零固有撑宽，宽度与下方 `.qt-rows` 像素级一致；余额模式 `.qt-rows.is-details` 保底 `240px`）；`.qt-card` / `.qt-plot` / `.qt-svg` / `.qt-tip` 全部改为 `border-radius: 0` 锐利直角细线框；默认仅绘制主 `weekly`（`gemini-weekly` → `weekly`/`7d` → `balance`）单条曲线，不再叠加 `5h` 与 `Third-party`（保留悬停/点击下方明细行无闪烁 `35ms` 防抖切换单条预览，零 `title` 提示），并移除贯穿全高的 `.qt-reset-line` 竖线；将 `computeWeekStart()` 升级为 `computeWeekRange(seriesKey, now)`，使 `this week` 横轴严格映射完整 7 天周期 `[reset - 7d .. reset]`（无有效 `reset` 时回退本地周一 `00:00` → 下周一 `00:00`），数据自左端绘制至 `now`（配圆形 `.qt-enddot` 与虚线 `.qt-nowline`，跨周期不误承接上周 `anchor`，悬停右侧未来区域自动隐藏读数）；顶部 `.qt-bar` 独立置于图框外避免压线（内联 `this week / 7d` 与 `24h / 1h` 可点切换 + 右侧当前序列标签，点击图区同样可切），底部 `.qt-xaxis` 与 SVG 微刻度线精准对齐展示 `M/D` / `HH:MM` / `now` 横向轴标。

## 0.3.2 Dev 17 · 2026-12-07

- 极简单色额度迷你图与对齐恢复：`ui/live.js` `showAgentQuota()` 与 `ui/studio/studio.css` 移除 `PALETTE` 彩色、色点 `.qt-dot`、外置 `.qt-chd` 标题行、`min-width: 468px` 及行 `title` 提示；恢复 `.qt-rows` 原生 5 列 `max-content` 等宽 CSS Grid 对齐与 `fit-content` 原始宽度；将两张 `50px` 高、纯 `currentColor` 单色迷你图移至文字上方，内嵌左上角标签（左图 `this week` ↔ `7d`，按 `weekly` 桶 `reset - 7d` 或本地周一 `00:00` 计算起点；右图 `24h` ↔ `1h`；点击各自切换；`readQuotaHistory` 拉取窗口扩至 `173h`），悬停时以 1:1 HTML 竖线、交点圆点与贴近交点的单色 `.qt-tip` 展示最近曲线值与时间（悬停/点击下方文字行仍可无抖动聚焦对应曲线）。
- 宽列表「最近打开」列 + 简洁模式零动画 `in+out+cache` 悬停展开：`ui/live.js` 新增持久化跨窗同步的 `tsu-session-opened-v1`（自动从 `TSU_BROWSER.history()` 含 8 位短前缀回补，并在 `tw.ws.active` 切换时实时刷新）、`wideHdr` 与 `sessionRow()` 右侧新增 `最近打开`（`.ts-op`，支持 `data-sort="opened"` 与 `··· › 排序`），`SIDE_WIDE_W0` 调至 `676px`；新增 `setupCompactTokenFlyout()`（仅简洁模式 `Agent Sessions` 生效，无任何 `transition`/延迟，贴齐侧栏边缘向右/左展开单行 `.ts-row-fly` 展示带 `+` 号分级着色的 `in+out+cache` 与活跃时间，进入简洁视图自动 `ledgerSeed()`）。
- 收藏与 Flag 仅染行首圆点：`ui/studio/clips.css` 移除全部 `box-shadow` 左右竖线，仅将 `.tdot`（回答圆点）与 `.vs-mark-dot`（`ui/live.js` `askBlock()` 包装的 `❯` 提问箭头）染为 `#ed6392`（收藏）/ `#ff9f0a`（Flag），同时命中时双色渐变（GUI 模式气泡保留左侧 `6px` 小点）。
- 控制中心与通知卡片同心圆角收紧：`ui/studio/studio.css` 改为严格同心桌面比例（`.st-cc-pop` `13px` / `padding: 6px`、`.st-cc-card`/`.st-cc-tile` `7px`、`.st-cc-fopt` `4.5px`、`.st-cc-seg` `5px`/`3.5px`、`.st-cc-ico` `24px`；`.st-nf-card` `11px`、`.st-nf-app` `32px`/`7px`、`.st-nf-deck` `10px`）。

## 0.3.2 Dev 16 · 2026-12-07

- 右上角自动弹出通知横幅（Banner）+ Apple 风格控制中心与专注模式：`ui/studio/studio.js` 在 `.st-lay` 通知铃铛左侧新增 `[data-l="control"]` 双滑块 SVG 按钮（接入 `TITLE_ITEMS`、`SET_DEF.titleBar.control: true`、`layItems`），并在 `noteTick()` / `needsList()` 中通过 `TSU_NOTIF.shouldPop()` 同步抑制勿扰/专注下的原生通知与 Dock `attention`；`ui/live.js` 新增持久化跨窗同步的专注模式（`tsu-focus-mode-v1`：`off` 标准 / `work` 专注 / `dnd` 勿扰）、顶层非阻塞 `popover="manual"` 横幅舞台 `.st-nf-stage`（`showNotifBanner()` 复用 `.st-nf-card`，最多 3 条，`5s`/`7.2s` 自动退回铃铛保持未读、悬停暂停、点 `×` 归档、点卡片直达会话；`push()` 新条目与启动 3 秒后的新投递失败自动弹出；打开通知中心自动清屏）、`toggleControlCenter()` 毛玻璃 Bento 面板（专注模式三选、`系统推送` 开关、不污染 SQLite 的临时 `预览横幅`、`外观` 自动/浅色/深色分段）；`ui/studio/studio.css` 补齐 `.st-nf-stage`、`.st-cc-pop` 及铃铛 `.is-dnd` 静音斜线与控制中心角标；`ui/live.js` 与 `ui/studio/gui.js` `Esc` 拦截加入 `.st-cc-pop`。

## 0.3.2 Dev 15 · 2026-12-07

- Apple 风格极简毛玻璃通知中心重做：`ui/live.js` 与 `ui/studio/studio.css` 回归「通知即未读」模型（仅展示 `!hiddenAt && !readAt`），移除外层白框（去掉 `.st-footer-popover`）、蓝色未读数字胶囊、`全部 / 未读 / 会话 / 系统` 筛选栏、`已收起 N` 按钮、底部 `后台已保留 N 条 · 永不自动删除`、单条已读/未读圆点切换及 `示例` / `已收起` 标签；新增 `TSU_NOTIF.archive()`（同时写入 `read_at` 与 `hidden_at`，SQLite 仍零 `DELETE` 作为暂未开放的历史存档）；改为独立悬浮毛玻璃圆角卡片（`36×36` 圆角方形连接器/系统图标、自然相对时间、悬停左上角圆形 `×` + 滑出动画、点击会话通知直达并清除）、按来源自动叠栈（`.st-nf-stack` 双层背板 + `还有 N 条通知`，点击展开带 `收起` / `×` 组头）与右上角悬浮 `全部清除` 胶囊。
- `Agent Sessions` 胶囊式简洁 / 完整切换 + 活动栏首位恢复：`ui/live.js` 与 `ui/studio/studio.css` 在 `Agent Sessions` 标题右侧新增 `.ts-wseg` 双图标胶囊切换器（`mode-compact` 列表图标共享窄栏 `sidePref.w`、`mode-full` 三栏图标独立记忆宽栏 `sidePref.wideW` 并开启 Token 履历轮询，`@container` 搜索折叠阈值调至 `356px`）；`ui/studio/studio.js` 与 `ui/studio/browser.js` 将 `Agent Sessions` 调回活动栏首位（默认视图），`Tabs` 移至第二位。

## 0.3.2 Dev 14 · 2026-12-07

- `Agent Sessions` 固有宽列表与菜单细节打磨：`ui/live.js` 将 `isWideNow()` 简化为 `isAgentsView()`、移除 `setWide()` 及 `···` 中的「宽列表（Token 履历）」选项，新增 `anyAgentsShown()` 仅在有窗口展示 `Agent Sessions` 时运行 Token 履历轮询；为 `排序`、`按工作目录显示`、`新建文件夹…` 补充 SF Symbols `sym`（`arrow.up.arrow.down`、`folder`、`folder.badge.plus`）以在 macOS 原生菜单正确渲染图标；`ui/live.js` 与 `ui/studio/studio.css` 将 `Tabs` 与 `Agent Sessions` 顶栏的 `···` 移回最右侧对齐，并将菜单锚点改为 `side: "below-right"`。

## 0.3.2 Dev 13 · 2026-12-07

- 底栏 `N Steps Done!` 停留 10 秒且可点击：`ui/live.js` 将完成态停留由 `2000ms` 延长至 `10000ms`、快照 `stepsDoneTasks` 并在 `#agent-tasks` 浮层展开期间保持锚定不消失、修复原先 `wantEarlier()` 误清 `stepsDoneTimer` 的问题；`ui/panes.css` 为 `[data-footer-choice="#agent-tasks"]` 与 `.is-done` 补齐 `cursor: pointer`。
- 额度弹窗 1h / 24h 交互式 SVG 趋势图与设置项：`ui/studio/local.js` 新增带 `stat` 缓存的 `TSU_LOCAL.readQuotaHistory()` 与实时缓冲；`ui/studio/claude.js` / `ui/studio/dsh.js` / `ui/studio/pi.js` 补齐 `quotaConnector` / `quotaBuckets` / `quotaDetails`；`ui/live.js` `showAgentQuota()` 绘制并排 `过去 1h` / `过去 24h` SVG 折线图（悬停擦洗、点击行聚焦/取消聚焦、重置竖线、忽略 1970 哨兵值）；`ui/studio/studio.js` 新增默认开启的 `quotaPopoverCharts`（位于「设置 › 用量」）；`ui/studio/studio.css` 补齐 `.agy-quota-popup` / `.qt-*` 浅深色样式。
- 左侧活动栏 `Tabs` / `Agent Sessions` 拆分 + 宽/窄双组宽度记忆：`ui/studio/studio.js` 新增 `tabs` 活动栏项（首位默认，标题 `Tabs`，提示 `标签`）并将 `agents` 更名为 `Agent Sessions`；`ui/live.js` `LabSide` 精简 `Tabs` 顶栏为 `Tabs ···`、默认视图组名改为 `视图组 N`、移除 `.ts-vgrp-cnt` 计数与粗体、`Agent Sessions` 顶栏左侧仅留标题与 `···`（顶部新增 `排序` 子菜单、`按工作目录显示` 默认关闭、`宽列表（Token 履历）`）、移除底部 `刷新` / `全部折叠` / `隐藏主侧栏`；`Agent Sessions` 独立使用 `wideW`/`agentsW`，其余主侧栏视图共享窄栏 `sidePref.w`（默认 `250px`）；`ui/studio/studio.css` 去掉 `[aria-pressed="true"]` 灰框与分组/标签粗体。
- 右侧辅助侧栏 `History` 轮次时间线：`ui/studio/studio.js` 新增 `historyTimelineHtml()`，支持 `全部 / 改文件 / 命令 / 错误` 筛选、点击跳转正文（`AP.program.reveal`）、上下文压缩分隔线，并在 `asideMenu()` 增加 `倒序排列`、`跳到最新一轮` 与可选 `显示任务与后台详情`；`ui/studio/studio.css` 新增 `.st-ht*` 样式。
- 脱敏 API 错误日志与「活动监视器」页签：`ui/studio/session_ledger.py` 增量升级至 `SCHEMA_VERSION = 4`（保留全部已有 `sessions` 行），新增 `api_errors` 与 `error_scans` 表及 `_redact_text()`（脱敏主目录路径、邮箱、Bearer Token、API Key），支持扫描 AGY `conversations/<sid>.db`（`step_type=17`）、Claude Code JSONL 与 Codex JSONL（排除用户主动中断），暴露 `--error-summary` / `--errors` / `--record-error`；`ui/live.js` `TSU_LEDGER` 暴露 `errorSummary` / `recordError`；`ui/studio/studio.js` `noteTick()` 实时写入；`ui/studio/trace.js` 新增 `API 错误` 懒加载页签。
- 全局持久化通知中心迁至标题栏最右：`ui/studio/studio.js` 将铃铛移至 `.st-lay` 最右（`overview` 右侧）并加入标题栏右键菜单（`st-tb-notifications`）；`ui/studio/session_ledger.py` 新增非破坏性 `notifications` 表（无任何 `DELETE`，仅切换 `read_at` / `hidden_at`）；`ui/live.js` 重写 `TSU_NOTIF`（本地 `localStorage` 镜像、旧 `tsu-snotif:*` 一次性迁移、5 条带 `示例` 标签的初始预览项、按来源图标/会话跳转展示、`全部 / 未读 / 会话 / 系统` 筛选、单条已读/未读切换、`全部已读` 与 `收起`），并移除单面板 `.st-tacts` 中的铃铛按钮；聚焦模式下的通知呈现按用户要求延后讨论。
- 检查更新弹窗文案与换行：`ui/studio/studio.js` `checkNow()` 去除标题末尾 `。`，使用 `\u00A0` 防止 `Dev 13` 拆行并将版本 tag 放入副文案。
- 收藏与 Flag 边框改为仅左右竖线：`ui/studio/clips.css` 将 `[data-favorite]` 与 `[data-pending-flag]` / `.message-flagged` / `.vs-flag` 由四边 `outline` 改为 `box-shadow` 左右内侧 `2px` 竖线（去除上下框线，重叠时左右双线分层，保留 `data-peer-message` 与未答行内问题外框）。
- 修复「置顶」分组及连接器列表排序错乱：`ui/live.js` 新增 `isShownActive()`（与 `sessionRow()` 展示 `活跃中` 的 `paneIndicator` 判定完全一致），让 `cmpBySort()` 在 `sortMode === "time"` 时同样应用 `sortActiveFirst`，扩展 `addPin()` 接收 `(id, active, at)` 并在 `pinnedRows.sort()` 中复用 `cmpBySort`（`pinTime` 作兜底），同步统一 Claude Code / Codex / pi / DSH / AGY / Teyvat 排序器。
- 修复「历史记录」页面图标与完整访问记录：`ui/studio/browser.js` 新增实时 `favHtml()` / `histIcon()`（补齐 `agy` / `dsh` / 全部内置页面 SVG 图标并替换 `FAV.web`/`FAV.shell` 字符符号，同步更新 macOS 菜单 `hIco()` 与 `显示` 菜单项），扩展 `kindOfURL()` 与 `go()` 支持重开所有内置页面，修复 `addressOf()` 硬编码 `kind: "paimon"`，重写 `record()` 与 `sync()` 遍历全部分屏组记录文件/内置页面（含 `changelog`、`settings`、`keys`、`activity`、`devices`、`explorer`、`extension` 等）/网页并支持跨天重访与 60s 内去重（未点击的后台恢复标签不伪造今日访问），保持 `今天访问` 默认展开，并新增一次性 `vs-visited-links` 回补；同步在 `ui/studio/filepanel.js`、`ui/live.js`（外部链接与 `fs.openWith`）及 `ui/studio/dash.js`（Quick Look `TSU_REFERENCE_PREVIEW`）接入记录。

## 0.3.2 Dev 12 · 2026-12-07

- 单会话通知中心（右上角铃铛 + 下拉面板）：`ui/live.js` 新增独立 per-`agentId` 的 `window.TSU_NOTIF`（聚合 `rt.pending()` 投递失败项与 `tsu-snotif:<aid>` 持久通知，独立维护已读/忽略集合）、`notifButtonHtml()`（在多标签组与单标签条 `[data-t="split"]` 右侧插入铃铛 SVG 与未读红/蓝点）、`syncNotifButtons()` 与 `toggleSessionNotifications()`（`popover="manual"` 复用 `.st-footer-popover` 质感，锚定于会话面板右上角向下展开，提供单条忽略 `×`、一键 `清除全部` / `Clear` 及 `查看` / `重试` / `取回草稿` / `移除`）；`placeUnsent()` 补充 `data-li` / `data-at` 以便精准滚动定位；`unsentRows()` 移除底部内联「N 条消息未送达 · 查看」提示条（保留 10 秒 `已取消 · 撤销` 提示）；`ui/studio/studio.css` 补齐铃铛角标与通知卡片样式。
- 右侧辅助侧栏重排与排版细节：`ui/studio/studio.js` 与 `ui/studio/studio.css` 新增 `sideLv()` 并将 `Metadata` 置于首位设为默认标签（一次性迁移 `L.sideMetaDef` 保留后续手动切换），原详情 `(i)` 移至右侧并改为 `MI.history` + 可见文案 `History`（同步更新右键 `secondaryActivityMenu`）；隐藏标题下方重复的独立 `.st-smeta` UUID 行；隐藏 `sessionMetaDetailHtml()` 的 `Token 统计` / `会话信息` 分组标题保留分隔线；通过 `.st-aside > .st-sidehdr` 左内边距 `12px` + `.st-sagent` `margin-left: -6px` 让会话名文字与下方 `Metadata` 字段左缘严格对齐；修复 `asideMenu()`（`···`）在 `Metadata` 标签页下改为展示「刷新元数据」「复制 Session ID」「复制工作目录」与「隐藏辅助侧栏」。
- `Error ID:` 柔和淡红着色：`ui/live.js` `sysLine()` 将 `Error ID:` 行改为浅色 `rgb(180,96,100)` / 深色 `rgb(206,124,130)`，与上方红色 API 错误归组并与下方灰色思考正文明确区分。
- Agents 垂直标签组视图 + 标签页 Pin 槽位 + 顶栏图标统一：`ui/live.js` 为 `Group`、`ws.serialize` / `ws.restore` 增加 `name` 持久化与 `ws.setGroupName()` / `ws.toggleTabPin()`；`runningOnly` 视图按 `ws.groups()` 分组渲染可折叠 `.ts-vgrp-head`（自然命名 `主视图` / `左视图` / `右视图` / `上视图` / `下视图` / `视图组 N`，点击组名就地 `<input class="ts-vgrp-in">` 重命名，未打开的运行中会话归入 `后台运行`），每行左侧预留 `16px` `.ts-tabpin` 槽位显示与切换 `pane.tabPinned`（同步更新宽视图 `.ts-whead.is-flat-run` 左边距为 `40px`）；进入 `runningOnly` 时隐藏 `[data-h="sort"]` 与 `[data-h="flat"]`；`ui/studio/studio.css` 统一顶栏 SVG 光学尺寸为 `14px`、`gap: 2px` 及一致的 `aria-pressed` 底色。
- 连接器分组标题按钮左侧定锚：`ui/studio/studio.css` 将 `.ts-list.ts-dom .ts-row.ts-rhead > .ts-dl.ts-head` 锁定为 `flex: 0 1 166px; width: 166px;`，令各连接器的新建 / 筛选 / 折叠小按钮垂直对齐于固定左列，展开宽视图或拖动侧栏宽度均不再偏移。
- Agents 侧栏树形图标与窄栏搜索折叠：`ui/live.js` 将 `[data-h="flat"]` 的文件夹图标换为层级树形列表 SVG；新增 `[data-h="search-toggle"]` 放大镜按钮，`ui/studio/studio.css` 通过 `@container ts-ahead (max-width: 310px)` 在宽度不足时自动收敛搜索框为右侧图标，点击或输入非空时 `.is-searching` 展开占满顶栏，`Esc` / 留空失焦后收起。
- 聚焦模式切换分组保持目标原始尺寸：`ui/live.js` 新增 `switchFocusedGroup()`（切出前记录当前组聚焦宽高并保留原始 `x/y`），调用 `window.focusTab`（`switchGroup: true`）；`app/Sources/Bridge.swift` 与 `app/Sources/WebController.swift` 在 `focusRestore != nil && switchGroup` 分支中按目标分组尺寸重算窗口宽高并锚定当前左上角（温和限制在 `visibleFrame` 内，保留 `focusRestore` 以供退出恢复）。
- 长按聚焦按钮实时桌面 pre-form 预览：`app/Sources/Bridge.swift` 新增 `window.focusPreview`（`start`/`move`/`end`/`cancel`），`app/Sources/WebController.swift` 使用透明毛玻璃 `NSPanel` 实时跟随 `NSEvent.mouseLocation`（保持 `[◎]` 中心锁在指针正下方，反向退出时额外绘出当前组高亮框），`window.focusTab` 接收 `screenX`/`screenY` 精确落位；`ui/live.js` 新增 `bindFocusHoldPreview()`（短按照旧、长按 240ms 触发实时预览与拖拽、`Esc`/右键取消，旧版原生 App 自动静默回退）。
- AGY `Esc` 中断可靠性与即时反馈：`ui/studio/agy_sessions.py` `interrupt()` 改为 `active_since(sid)` 为真即尝试通过 ACP socket 发送中断（不再仅限 `acp_turn_active`）；`ui/studio/agy_acp.py` 在 `loaded` 为真时无条件转发 `session/cancel` 并 `drain` 读写流；`ui/studio/ext.js` 与 `ui/live.js` 新增 `rt.interrupting` 状态（状态行即时显示 `正在中断…` / `interrupting…`）、返回 `interrupted: false` 或异常时弹出 `notice` 提示、中断后追加 `500ms` / `1600ms` 状态刷新轮询；`ui/live.js` 与 `ui/studio/gui.js` 兼容中文输入法下 `e.code === "Escape"` 并在 `.st-notif-pop` 打开时优先关闭通知面板。

## 0.3.2 Dev 11 · 2026-12-07

- 修复 Codex 多帧 `.jsonl.zst` 截断：`ui/studio/session_ledger.py` 将 `_open_journal` 改为 `_iter_journal_lines`，直接调用 `stream_reader(raw, read_across_frames=True).read(262144)` 按 `\n` 切行，规避 `io.BufferedReader` 在 zstd 帧边界提前结束的问题（`SCHEMA_VERSION = 3`）；实测 327 条盘上 Codex 会话中 253 条含完整 `in/out/cache` 拆分（较 `Dev 9` 的 95 条新增 +158 条），另有 37 条旧/迁移归档仅含 `total_tokens`（`in/out/cache` 均为 0，上限 825,566）未伪造拆分，其余 37 条为 0 token 空会话；热态全量 `stat()` 仅 14ms。
- 顶栏单行定锚 + 排序 + 目录/平铺切换 + 去减号：`ui/live.js` 与 `ui/studio/studio.css` 将 `.st-shdr.ts-ahead` 锁定为 `height: 32px; flex-wrap: nowrap;`，移除顶栏 `[data-h="collapse"]` 减号（保留于 `···` 菜单），在漏斗右侧依次新增 `[data-h="sort"]`（`time`/`total`/`in`/`out`/`cache`/`all` + `活跃会话置前` 开关，支持点击宽视图列头直接排序）与 `[data-h="flat"]`（目录分组 ↔ 平铺列表，作用于全部连接器及已归档，平铺时隐藏各组减号），搜索框始终留在最右弹性伸长。
- 宽视图列头与数值左对齐：`ui/studio/studio.css` 将 `.ts-whead` 左内边距调为 `41px`（`is-flat-run` 时 `24px`）与会话名称精确对齐，`.ts-lg-c` / `.ts-lg-exp` / `.ts-dt` 统一 `justify-content: flex-start; text-align: left;`（列宽 `50/50/52/54px`）。
- 修复排队期间 `running command` 悬浮窗空白：`ui/studio/agy_sessions.py` 的 `_query_running_commands()` 改为仅以 `step_type = 15` 计算 `max_turn_idx`（不被 `step_type = 14` 排队消息越过）并增加 `max_turn_idx - 20` 范围内 `status = 2` 前台命令回退；`ui/live.js` 跳过 `pendingDelivery` 占位回合查找运行中工具。
- 底部「N 条消息未送达」提示条新增「忽略」与「全部移除」：`ui/live.js` `unsentRows()` 与 `onPaneAction()` 新增 `.vs-unsent-dismiss`（按当前失败签名持久化隐藏提示条直至新失败出现）与 `.vs-unsent-clear`（按 `li` 降序一键调用 `rt.cancelUnsent`）；`ui/panes.css` 补齐统一下划线交互样式。
- 修复合并排队消息误报「投递未确认」并优化排队文案：`ui/studio/ext.js` 标记屏幕排队项 `fromScreen: true`，`matchOutboxTurns()` 新增第二遍合并回合匹配（剥离重排/重编号的前导 `[Image #N]` 与 `@path` 后按行段消费匹配）；`ui/live.js` 与 `ui/studio/gui.js` 在 `q.seenInTerminal || q.fromScreen` 时显示「已排队，等待 Agent…」。
- 底部步骤进度恢复橙色 `X/Y steps`：`ui/live.js` 与 `ui/panes.css` 恢复 `current/total steps` 单色橙显示，保留 `Steps Done!` 绿色高亮。

## 0.3.2 Dev 10 · 2026-12-07

- 修复 Codex Token 履历大面积漏统计：`ui/studio/session_ledger.py` 升级至 `SCHEMA_VERSION = 2`（改为 `cur_ver < SCHEMA_VERSION` 避免旧进程降级清库），新增 `CODEX_ROLLOUT_RE` 支持 `.jsonl` 与 `.jsonl.zst` 并从分段文件名 `<threadUuid>_<segUuid>` 提取真实线程 UUID，新增 `_open_journal()`（依次尝试 `compression.zstd`、`zstandard` + `read_across_frames=True` 读取多帧压缩归档、`zstd -dc` CLI），`_sync_codex()` 优先读取最新活跃分段并在无 `token_count` 时按 `mtime_ns` 降序回溯旧分段（实测 Codex 非零统计由 95 条恢复至 290/290 盘上有效会话，热态全量 `stat()` 仅 ~14ms）。
- 流式未闭合链接预补全防「行退」抖动：`ui/live.js` 新增 `stabilizeStreamingLinks(md)`（挂至 `TSU_MD`），仅在 `streaming: true` 路径运行，跳过围栏代码块与未闭合行内反引号，识别尾部未闭合 `[label](url_prefix`（及 `![alt](url_prefix` 折叠为 `[alt]` 避免伪缩略图请求）并生成 `file:///__vs_pending__/<hint>` / `https://__vs_pending__/` / `#vs-pending` 占位链接（提前保留 2 格 `LINK_ICON_CELL` 与对应文件类型图标）；`renderLinkIcons()`、`openFileReference()`、`ui/studio/gui.js` `anchor()`/`replyMd()` 及 `ui/panes.css` `.st-link-pending` 将占位链接设为不可点击；覆盖 TUI `codexLiveText`、AGY `frame.answer`、`acpLive`、密集视图及 GUI 对话与思考块。
- Agents 侧栏「已归档」按目录分组：`ui/live.js` 新增 `drawArchTree()`（压缩目录树，用于 `cc`、`pi`）与 `drawArchDirs()`（平铺目录，用于 `cx`、`agy` 及含 `path` 的 `pm`），`dsh` 复用父子工作区嵌套；统一显示 `(N)` 计数、按最近活跃排序、多目录且总数 >12 时默认收起子目录、搜索时自动展开。
- 宽版侧栏「活跃」列补齐「活跃中」：`ui/live.js` `sessionRow()` 在宽视图且 `!showTime`（非独立终端）时渲染柔和 `DIMC` 的 `活跃中` / `Active`。
- 顶栏与分组按钮定锚 + 宽列表图标重绘：`ui/live.js` 将 `.ts-find` 迁入 `.st-shdr.ts-ahead` 并把 `[filter][wide][collapse][···]` 紧放于 `Agents` 右侧，替换为 `panel-left-open` / `panel-left-close` 风格 SVG（`›` / `‹`），在 `width()` 中维护 `--ts-compact-w`；`ui/studio/studio.css` 令 `.ts-find` 通过 `flex-wrap: wrap` 在宽栏/宽紧凑栏同排伸长、窄栏左对齐折行，`.tside.ts-wide .ts-row.ts-rhead` 锁定 `max(calc(var(--ts-compact-w) - 18px), fit-content)`，并隐藏 `.st-vhead[hidden] ~ .ts-whead`。
- 移除 Token 悬停提示 & 新增右侧 `Metadata` 标签页：`ui/live.js` 去除 `.ts-ledger` 的 `title` 属性、扩展 `TSU_LEDGER` API 并在数据更新时派发 `tsu-ledger-updated`；`ui/studio/studio.js` 与 `ui/studio/studio.css` 在右侧 `.st-sidelv` `(i)` 旁新增 `Metadata` 标签（支持右键菜单隐藏/恢复），展示评级、精确与紧凑 Token 明细、缓存命中率、连接器、Session ID、模型/推理强度、目录、状态、轮次、活跃时间与日志路径（含复制按钮）。
- 紧凑侧栏会话评级染色：`ui/studio/studio.js` 新增设置项 `sessionRankColor`（默认 `true`，位于「设置 › 外观 › Agent 显示」）；`ui/live.js` 在未展开宽列表且开启时启动一次 `--cached-only` 零轮询加载，为 `r1..r6` 会话标题施加 `.ts-rank-tint.ts-lg-rN` 染色。
- 底部状态栏步骤进度改为绿色已完成数：`ui/live.js` 将 `#agent-tasks` 文本由 `current/total`（含进行中 `+1`）改为 `done/total`（真实已完成数），并在按钮构建处拆出 `<span class="st-steps-done">done</span>` 及 `.is-done`（`Steps Done!`）；`ui/panes.css` 分别配深色 `var(--st-green, #4eba65)` 与浅色 `#2d8a4e`。
- 统一 3 位大写紧凑 Token 格式：`ui/agents.js` 定义并导出 `window.TSU_FMT_TOK`（3 位数字 + 大写 `K`/`M`/`B`/`T`，`>= 100` 自动进位为 `0.XX` 下一单位），接入 `agents.js`、`live.js`、`studio.js`、`gui.js`、`ccinfo.js`、`ctxmap.js`、`stats.js`、`pi.js`、`teyvat.js`，并将 `--lg-w-out` 调至 `48px`。

## 0.3.2 Dev 9 · 2026-12-07

- 后台任务悬浮窗排版与无标题去重：`ui/live.js` 新增 `bgSummaryIsCmd()` / `bgStripClock()` 并更新 `bgTrSrc()`，当摘要仅为命令截断前缀时隐藏重复标题行；有标题命令首行左标题右时间、次行左 `$ cmd` 右耗时，无标题命令单行左 `$ cmd` 右侧 `.st-bg-meta` 上下堆叠启动时间与耗时；`ui/panes.css` 新增 `.st-bg-cmd-row` / `.st-bg-meta` / `.st-bg-time` 等宽数字右对齐样式（零额外装饰）。
- 修复并重构宽版 Agents 侧栏 Token 履历：`ui/studio/local.js` 将 `session_ledger.py` 加入 `TSU_LOCAL.studioHelper` 白名单（解决此前静默抛错导致全行 `· · ·`）；`ui/live.js` 扩充 `ledgerPriorityKeys()`（最多 48 条）、增加非 `AbortError` 单次 `console.warn` 与 15s 退避、支持 Teyvat `ty:` `novel_tok` 与 `cache` 段位缩放（`cacheT / 20`）、缺失/零值改用柔和 `–`、插入单行列头 `.ts-whead`、并在 `winW - wantW < 440` 时自动切换 `.ts-wide-float` 浮层（点击主区或按 `Esc` 收起）；`ui/studio/studio.css` 以固定列宽变量（`--lg-w-in/out/ca/dt`）对齐表头、普通行与 `runningOnly` 空时间行，释放更多标题宽度。
- 修复 `thinking` 漏显与 `stuck` 矛盾提示：`ui/studio/ext.js` 新增 `syncPlannerThink()` 追踪未完成且无 `answer` 的活跃 `--watch-planner` 规划帧并并入 `thinkSince()`（接入 `syncHistoryPlannerFrame` / `stopPlanner` / `watchPlanner` 并触发 `status` 事件）；`ui/live.js` 的 `workingStuckInfo()` 在 `stream.thinking`、`thinkSince()` 或活跃规划帧存在时重置并抑制 `stuck` 提示（同步覆盖 `gui.js`）。
- 修复运行中命令误标绿色 `● Ran`：`ui/studio/ext.js` 在 `addEvent` 收到 `role === "tool"` 或 `"thinking"` 时清除中间助手文本留下的 `turn.stats`，并将 `settleIdleTools(allIdle)` 条件收紧为 `if (isLast && !allIdle) continue;`。
- 调整文件标签栏图标顺序与 `ICO.open` 对称度：`ui/studio/studio.js` 将 `PAGES.file.tabActions` 的 `open` 与 `reveal` 互换为「外部打开 → 在 Finder 中显示」，重绘 `ICO.open` 为关于 `x+y=16` 严格对称的圆角路径（`2.8..13.2`，圆角 `1.4`，描边 `1.2`）。
- 修复 Markdown 文件预览异常提前换行：`ui/studio/studio.js` 将 `cellW()` 改为实测隐藏 `<pre class="terminal-style-ui st-doc">` 宽度、扣除 `34px` 内边距并把 `codeWrap` 透传至 `markdownFileHtml()` / `body.dataset.sig`，切换 `codeWrap` 时重绘所有已打开文件面板；`ui/ttu-core.js` 在 `d4` / `wB` / `case "code"` / `Markdown.render` 中新增 `wrapCode` 支持（`wrapCode: false` 跳过代码块折行与 `wr(y, t)` 后处理，缓存键追加 `:nowrap`），并在 `lineNumbers: false && wrapCode: true` 时补回 `iw*2 + nw + 3` 列被剥离的虚拟行号与缩进宽度。
- 抬高图片预览最小缩小下限：`ui/studio/studio.js` 的 `showFileImage` `zoom()` 将最小宽度由 `Math.min(16, naturalWidth)` 调整为视口长边 `18%`（钳制 `96–180px` 且不超过 `fitW`）。

## 0.3.2 Dev 8 · 2026-12-07

- 修复重载/重启闪现旧标签页与未打开窗口：`ui/terminal.html` 将 `studio-window-preview` 升至 `v2`（附带 FNV-1a 布局哈希、`at` 时间戳与 `standby`/`fresh`/`open` 排除），`uncover()` 揭幕即消费删除（同时懒清理遗留 `v1` 预览），`capture()` 截屏前先清空旧值、按 `devicePixelRatio` 缩放至 `1280px` 物理宽（规避 Retina 2× 生成 `2400px` JPEG 超 `550,000` 字符上限导致旧快照永久滞留），移除标签点击/`blur`/`done` 定时截屏以消除 WebKit `LocalStorage` WAL 膨胀，且支持 GUI 视图就绪选择器与 1.5s 连续 flush 去重；`ui/live.js` 在 `persistAll()` 中调用 `TSU_BOOT.invalidate(st)` 并令 `TSU_TERM.reload()` 等待 `TSU_FLUSH()`（上限 450ms）；`ui/studio/studio.js` 仅在原生 `window.reloadAll` 不可用或失败时广播 `vs-ui-reload-all` 并让 `useSite()` 等待 `TSU_FLUSH`；`ui/studio/ext.js` 注册 `activePlannerWatches` 在 `pagehide` 时终止所有 `--watch-planner` 子进程防止重载泄漏；原生 `AppDelegate.swift` / `WebController.swift` / `Bridge.swift` 仅持久化可见或最小化的额外窗口、为 `standby` 窗口设 `isRestorable = false`、为 `reloadAllWindows()` 与 `reloadPage(_:)` 统一补齐带 `0.6s` 超时的 `TSU_FLUSH`、并为 `page.snapshot` 增加可选 `quality` 参数。
- 修复 TUI 连续粗体中文末尾重叠普通中文：`ui/live.js` 的 `P.measure()` 新增 `hanProbe` 与 `boldHanProbe`（`"中".repeat(1000)`）计算 `--ttu-han-ls` 与 `--ttu-bold-han-ls`；`ui/panes.css` 对 `.han-run` 与粗体 `.han-run` 分别应用实测字距补偿，消除 WebKit 合成粗体 `+0.25 CSS px/字` 累计漂移。
- `Working` 状态行增加 `stuck for xxs` 卡顿诊断：`ui/live.js` 新增 O(1) 的 `runtimeProgressSig()` / `workingStuckInfo()`（剥离 `liveStatus` 中的盲文转圈与动态时长、排除前台命令/压缩/重试等待），连续 20s 无变化即在耗时后追加 `stuck for xxs`（≥60s 使用 `waitingColor()` 高亮），同步接入 AGY/DSH/Codex/Claude 等 TUI 分支与 `ui/studio/gui.js`。
- 分屏分隔线触感反馈：原生 `Bridge.swift` 新增 `window.haptic` 调用 `NSHapticFeedbackManager.defaultPerformer.perform(_, performanceTime: .now)`（自动遵循 macOS 触控板触感设置）；`ui/live.js` 的 `bindDivider()` 在首格变化、间隔 ≥180ms 微调或跨过 50% 中线时触发 `.alignment` 触感。
- 新增增量 Token 履历库与宽版 Agents 侧栏视图：新增 `ui/studio/session_ledger.py`（SQLite WAL 存储于 `Application Support/Vibing Studio/session-ledger.sqlite3`，支持 `agy`/`cc`/`cx`/`pi`/`dsh`/`ty`，未变文件单次 `stat()` 跳过、追加日志按字节偏移增量读取与 `step_index`/`message.id` 去重、Codex 尾部快速读取 `total_token_usage`、`fcntl.flock` 单实例锁与 `--budget-ms`/`--priority`/`--cached-only` 分片）；`ui/studio/studio.css` 修正顶栏漏斗图标掩码尺寸（`12px` → `16px`）并加入 `.ts-ledger` 对齐列与深浅色 Codeforces 段位配色（参考 `teyvat-main` `cf-rank.cjs`）；`ui/live.js` 在漏斗右侧新增 `data-h="wide"` 视图切换按钮，独立记忆紧凑/宽版宽度，关闭宽视图、隐藏侧栏或页面不可见时停止轮询。
- 优化 Markdown 表格列宽分配（含文件链接图标列）：`ui/ttu-core.js` 的 `getLongestWordWidth()` 将 CJK 视为可逐字折行单元（保留 `\u3013` 图标与紧随词绑定），`renderTable()` 在窄屏 `E > s` 时先按软分隔符（`_`/`/`/`-`/`..`）依次放宽非图标列与图标列，再按最宽列水位收缩保护短数字列，回收已折行表头列的冗余空列，并优先补齐差 ≤3 格即可单行放下的图标文件名列。
- 代码编辑器单轴滚动与「自动换行」：`ui/studio/studio.js` 为 `lineWheel()` 增加仅在代码编辑器启用的 `axisLock` 单轴锁（140ms 手势重置、垂直轻微优先 `1.35×`、无横向溢出时丢弃 `deltaX`），新增持久化配置 `codeWrap`（默认 `false`）、`MI.wrap` SVG 图标（含 `MI_SVG.wrap = 1` 原生菜单模板图）与 `ED.applyWrap()` 实时切换；`ui/live.js` 在代码文件 `···` 菜单最上方新增独立分组「自动换行」。
- 优化排队用户消息右下角时间戳：`ui/live.js` 的 `askBlock()` 改用完整行宽折行，仅在末行剩余宽度不足 `W(stamp) + 2` 时补空行；`ui/panes.css` 将 `.cx-delivery-time` 改为 `right: 10px; line-height: inherit; opacity: 0.75; pointer-events: none; user-select: none;`。

## 0.3.2 Dev 7 · 2026-12-07

- 修复 Markdown `<br>` / `<br/>` / `<br />` 在表格与正文中未换行：`ui/live.js` 的 `mdLines` `prepareTokens` 将独立 HTML `<br>` token（支持大小写与连续多个）转为 `marked` `br` token（`codespan` 与代码块不受影响）；`ui/ttu-core.js` 的 `renderTable()` 将单元格自然宽度 `o[i]` 改为按 `\n` 拆分后取最大单行宽度，避免含 `<br>` 的列被拉宽；`ui/studio/gui.js` 的 `inline()` 在反引号占位保护后将 `&lt;br\s*\/?&gt;` 转为 `<br>`。

## 0.3.2 Dev 6 · 2026-12-07

- AGY「正在发送给 Agent…」增加实时秒级计时：`ui/live.js` 在 `pendRows` 中根据 `q.at || q.first` 追加 `Ns` / `F.dur(...)` 并在 `placeUnsent` 的 `sig` 纳入当前秒数；`ui/studio/gui.js` 同步为 GUI 视图补齐 `正在发送给 Agent… Ns` 副行；`ui/studio/ext.js` 新增 `screenPendingSeen` 为仅从终端 `screen.pending` 读到的排队消息记录首次出现时间戳 `at`，并在 `follow()` 的每秒 `status` 刷新条件中加入未确认 `terminalOutbox` 与非空 `screenQueue`（即便 `working` 为 `false` 也持续每秒更新）。

## 0.3.2 Dev 5 · 2026-12-07

- 修复 Quick Look 顶部标签条图标丢失与状态点不准：`ui/studio/studio.css` 为 `.ts-qltabs > .ts-qltab .st-ico` 显式补齐 `visibility: visible; width: auto; border-radius: 0; background: none !important` 及 `14×14px` SVG/img 尺寸（覆盖 `ui/panes.css:13` 的 `.tab i { visibility: hidden }`）；`ui/live.js` 的 `syncQlTab()` 新增 `findRealTabPane()` 只读同步 `interactedAgent` / `finishedAgent`（不修改真实 `Pane`），未打开会话将 `tab-fresh-dot` 转为 `ts-inactive-dot` 与侧栏状态点保持一致。

## 0.3.2 Dev 4 · 2026-12-07

- Quick Look 顶部精简标签条与按连接器记忆的 `dense` 密度控制：`ui/live.js` 抽取 `denseButtonHtml(pane)`、`connectorOfAgent(id)` 与 `previewDensityMemory(id)`（键 `vs-preview-density:<uid>:<connector>`，经 `hostKey` 隔离），`makeView()` 与 `cycleTextFilter()` 在 `pane.preview` 模式下读写连接器级预览密度且不污染 `densityMemory(agentId)` 与工作区持久化；`openQuickLook()` 新增 `.ts-qltabs`（不挂 `.gtabs` 以免误入标签页拖拽命中）复用 `titleInto` + `TSU_BROWSER.fav` 绘制无 `×` 活动标签（双击打开）与右侧唯一 `data-t="text-filter"` 按钮，常驻 `rt.on` 同步实时状态灯与标题，并在 `snapQlHeight()` 中扣除 `bar.offsetHeight` 保持 TUI 整行对齐；`ui/studio/studio.css` 补齐 `.ts-qltabs` / `.ts-qltab` 原生风格样式。
- 加固 Quick Look 背景亮度遮罩：`ui/studio/studio.css` 与 `ui/live.js` 改为显式 `void bg.offsetWidth` + `.ts-qlbg.on` 控制显隐，并微调深浅色遮罩对比度（`0.34` / `0.16`）确保所有会话预览背景稳定呈现压暗遮罩。

## 0.3.2 Dev 3 · 2026-12-07

- 精简与校准 Force Touch Quick Look 预览：`ui/live.js` 移除 `.ts-qlh` 顶栏与 `QL_CLOSE_SVG`，新增 `qlRowIdentity` / `resolveQlRow` / `syncQlMark`（挂载 `S.syncQlMark` 随 `draw()` 重绘保持）在侧栏高亮当前预览行 `.ts-it.ql-cur`；`qlRect()` 在侧栏右侧空间 ≥ 420px 时于右侧工作区居中，避免遮挡左侧列表；`snapQlHeight()` 在 TUI 模式下将窗口高度吸附为 `rowH` 整数倍 + `2px` 边框，键盘方向/翻页键同步按 `rowH` 整数倍滚动。
- 修复 Quick Look `Jump to bottom ↓` 下方露字与半行截断：`ui/live.js` 移除 `placeJump()` 里多余的 `+4/+8px` 偏移，`renderStatus()` 闲置态保留 1 行空行给原生 `.botgap` 遮挡并同步 `--ql-row-h` / `--ql-stat-h`；`ui/studio/studio.css` 将 `.ts-ql` 改为 `border-radius: 0`、清理废弃的 `.ts-qlh` 系列规则、恢复原生 `.botgap`（`bottom: var(--ql-stat-h, 0px)`）与 `P.fit()` 整行高度，并将 `.blk.status.live` 改为 `margin-top: var(--ql-row-h)` + `padding: 0 10px` + `box-shadow: inset 0 1px 0 var(--st-line)`（零额外垂直高度），保证闲置与运行态均整行对齐、无半行与露字。
- 修复 Google Antigravity 批量 `edit_file`（`Edits` 数组）仅显示空 `Done`：`ui/studio/agy_sessions.py` 扩展 `edit_file` diff 构造逻辑以支持 `Edits`（列表或 JSON 字符串），多段 `{Target, Replacement}` 之间插入原生 `{"t": "…", "l": ""}` 分隔行（同时兼容 `diffRows` 与 `diffHtml`），缓存键升至 `planner-steps-v11`。
- 加固 AGY 历史步骤排序防乱序：`ui/studio/agy_sessions.py` 将 `branch_rows(path, current=None)` 改为在 `current is None`（SQLite 忙锁回退）时同样按 `step_index` 去重（保留最新偏移）并排序输出，避免 `history_rows()` 与 `heapq.merge()` 收到非单调 JSONL 流；`step_times()` SQLite 超时提升至 `0.6s`，且 `current is None` 时返回 `source: None` 防止缓存未校验快照。

## 0.3.2 Dev 2 · 2026-12-07

- 去除原连接器分组已置顶行彩色图钉的灰色描边：`ui/studio/fonts.css` 对 `.ts-status-slot.ts-pinned-slot[class*="pin-"]:not(.pin-ts-readonly-dot)` 统一将 `color` 设为 `var(--pin-fill)` 并对 `.pin-head` 设 `stroke: none`；`pin-ts-readonly-dot` 与无状态类回退保持空心描边；`pin-tmux-idle-dot` 改为 `svg { opacity: 0.7 }` 避免顶帽与主体重叠处双倍混色。
- 加固 AGY 终端托管会话消息提交与防吞保护：`ui/studio/agy_sessions.py` 新增 `_composer_body` / `_composer_stuck`，iTerm2 的 `send` 分支改为 `newline no` + `delay 0.12` + CR，`Terminal.app` 在 `do script` 后等待 `0.25s` 对比尾部屏幕（`tailText` 限制 12000 字符），若粘贴内容仍滞留在输入框（匹配 `[Pasted text #` 或消息前缀且未进入排队）则补发一次空 `do script ""`；`ui/studio/ext.js` 将 `terminalOutbox` 持久化至 `hostKey("tsu-agy-outbox:" + id)`（过滤大图 base64），修复 `updateScreen` 在 `!entry.accepted && entry.seenInTerminal` 时静默删消息的漏洞，新增 `matchOutboxTurns`（支持 `/rewind` 时间容差并自动清除迟到确认项）、`reconcileOutboxTimers`（离队 4s / 发送后 12s / 重载未确认均转为 `unconfirmed`）及 `rt.editUnsent` / `rt.cancelUnsent`；`ui/live.js` 与 `ui/studio/gui.js` 接入 AGY 的 `unconfirmed` 渲染与 `prependDraft` 草稿取回。
- 修复 Force Touch Quick Look 底部状态行与 `Jump to bottom ↓` 上下倒置/悬空：`ui/live.js` 的 `placeJump()` 避让 `.blk.status.live` 上沿（并在 Quick Look 中留出 4px/8px 间距），`renderStatus()` 在 `P.preview && nofoot` 时裁掉状态块首尾空行并在切换 `.live` 后刷新 `P.placeJump()`；`ui/studio/studio.css` 为 `.ts-qlb > .tpane` 补齐 `position: relative`、令 `> .screen` 撑满高度、隐藏 `.botgap` 并将 `.blk.status.live` 贴底加 `border-top` 与 `var(--st-bg2)` 底色。已通过 `py_compile`、`_composer_stuck` 7 项单测与 `tools/install-ui.sh` 全量 `node --check`。

## 0.3.2 Dev 1 · 2026-12-07

- 停用侧栏小号悬停预览并新增触控板 Force Touch Quick Look 居中实时预览：`ui/live.js` 将 `setupSidebarHoverPreview` 重构为 `setupSidebarPreviews`，以 `ENABLE_SIDEBAR_HOVER_PREVIEW = false` 关闭 `.ts-hpeek` 全部事件监听与 DOM 创建（代码原位保留、零运行时开销），仅保留捕获阶段轻量 `pointerover` 驱动 `syncRowTitle`；监听 `webkitmouseforcewillbegin` / `webkitmouseforcedown`（规范化 `Text` 节点、取消 `DRAG`、抑制后续 `click` 与系统查词）在窗口中央弹出 `.ts-ql` + `.ts-qlbg`（无 `.terminal-style-ui` 透明外环、不对 `#desktop` 设 `inert`），支持行位 FLIP 缩放动效（尊重 `prefers-reduced-motion`）、1:1 实时可滚动 `Pane({ side: true, mirror: true, preview: true })`、用户手动滚动防回拉、`打开` / SVG 关闭按钮、遮罩 `pointerdown` / `Esc` / `Space` 关闭、`Enter` 打开及键盘滚动（`.gv-scroll` / `pane.screen`）；`ui/studio/studio.css` 补充深浅色样式。
- 禁用未译思考块的悬停高亮与点击切换：`ui/live.js` 新增 `thoughtTranslation(turn, source, streaming)` 返回 `{ body, ready }`（`thoughtBody` 改为薄封装），仅在 `expandedThought && trState.ready > 0 && !pending && translatedBody.trim() !== source` 时挂载 `.trsw`（保持 `data-key` 在译文到达前后稳定以免破坏 `refreshTranslatedTurns` 滚动锚定），折叠态手动展开逻辑不变；`ui/studio/gui.js` 同步收紧 `.gv-tr` 条件。
- 原位已置顶会话行图钉按状态灯着色：`ui/live.js` 解析 `.ts-status-slot` 内的状态点类名并附加 `pin-<dotClass>` 到 `.ts-pinned-slot`，保留原状态 `aria-label`；`ui/studio/fonts.css` 为 `.pin-head` 接入 `--pin-fill` 映射全部状态灯色值（`ts-readonly-dot` 保持空心、`tmux-idle-dot` 使用半透明前景色）。
- 聚焦模式置顶图钉移入 `···` 菜单顶部：`ui/live.js` 从顶部 `acts` 移除 `[data-t="focus-pin"]` 按钮，并在 `data-t="more"` 菜单中于 `st-focus` 状态下前置独立的「置顶 / 取消置顶」分组（含 `{ sep: true }` 分隔线）；`ui/studio/studio.css` 清理废弃的 `[data-t="focus-pin"]` 样式。
- 修复 Google Antigravity 后台重启后实时流式内容不同步变空白：`ui/studio/agy_sessions.py` 经跨进程 SQLite 3.45.1 复现确认只读连接在 `-wal`/`-shm` 被解链重建后会静默绑定旧 inode 返回陈旧行且不抛异常；`watch_planner` 改为在每次循环通过 `ensure_db()` 校验 `.db`/`-wal`/`-shm` 的 `(st_dev, st_ino)` 并在变更、`KQ_NOTE_DELETE | KQ_NOTE_RENAME` 或 `sqlite3.Error` 时关闭重开连接（同时捕获损坏 wire bytes 的 `IndexError`）；抽取 `_decode_planner_frame` 与 `_query_planner_frame` 支持尾部 `SYSTEM_MESSAGE` / `CHECKPOINT` / 排队 `USER_INPUT` 并通过 `newer_boundary` 过滤崩溃遗留孤立活动行；新增 `_live_db_state(path, working)` 在 `history()`（含 `unchanged: True`）附带 O(1) `plannerFrame` 快照且不计入 `source` 哈希；`ui/studio/ext.js` 新增 `resolveFrameTurn`、`schedulePlannerPaint` 与 `syncHistoryPlannerFrame`，在 `wasLive && !isLive` 时立即 `follow()`、新 turn 接管帧时重绘旧 `plannerLastTurn` 并在 `cacheHistory` 前剥离瞬态 `plannerFrame`；`ui/live.js` 抽取 `agyFrameTurnOf` 供 `buildTurnHtml` 与 `turnRows` 共用，修复尾部排队输入时 `rowCache` 的 `hasFrame` 失效问题。已通过 `py_compile` 与跨进程 WAL/SHM 重建合成测试（7 项断言全部通过）及 `tools/install-ui.sh` JS 语法校验。

## 0.3.1 Dev 43 · 2026-12-06

- 校准所有竖向图钉图标的尺寸与光学重心：`ui/live.js` 中将侧栏 `ROW_IC.pin`、`originPin` / `pinSlotHtml` 与聚焦工具栏 `[data-t="focus-pin"]` 统一改为 `8.8×9.8`（`x: 3.6..12.4, y: 3.7..13.5, stroke-width: 1.2`），消除原 `10.4×11.6` 偏大且因头部较重导致视觉重心上偏的问题；`ui/studio/fonts.css` 将 `.ts-row[data-ic="pin"] .ts-dic svg` 与 `.ts-status-slot.ts-pinned-slot svg` 统一为 `14×14px`（修复此前标题 `15px`、行内 `13px` 不一致）。
- 重做侧栏会话悬停预览并消除透明外框（液态玻璃环）：`ui/live.js` 与 `ui/studio/studio.css` 严格对齐 `overview.js` / `overview.css` 的 `.tov-hover` 样式（无标题栏、`border-radius: 0`、`1px solid var(--st-line)`、`border-left: 0` 紧贴侧栏右缘、等比微缩真实 `Pane`），移除 `hpBox` 上误加的 `.terminal-style-ui` 类（此前触发 `terminal.css` `padding: 12px 16px` 与 `studio.css` `html.termapp .terminal-style-ui { background: transparent }` 形成透明外圈），显式声明 `padding: 0; backdrop-filter: none;`，并清理已废弃的 `S.syncHoverMark` 引用。
- 消除侧栏完整标题的重复原生悬停气泡：`ui/live.js` 将 `agyRow` 与 `dshRow` 的无条件 `title` 改为 `data-full-title`，并在 `list` 的 `pointerover`（捕获阶段）与 `pointermove` 中通过 `syncRowTitle` 动态比较 `.ts-dn` 的 `textContent` 与 `scrollWidth > clientWidth + 1`，完整显示且无额外信息时移除 `title`，被截断时正常显示全名。
- 修复 Google Antigravity ACP `⚠` API 错误未按红色错误块渲染的问题：`agy` 在 headless ACP 中以 `agent_message_chunk` 形式发送 `"\n⚠ %s\n"` 且偶发不写入 `step_type=17`；`ui/studio/ext.js` 新增 `parseAgyWarningError`、`pushAgyError`、`rememberLiveAcpError` 与按 `agyUserStep`（校验 prompt 文本防 `/rewind` 错位）存盘的 `sessionStorage` 兜底，在流式分片、合片与 `addEvent` 路径将其转为标准 `turn.error` / `agyError`（去掉 `⚠ `、红色圆点与红字、不再触发 `TSU_TRANSLATE.reply` 翻译），并在 SQLite `step_type=17` 到达后自动去重以保留 `Error ID`；`ui/studio/agy_sessions.py` 对独立 `PLANNER_RESPONSE` 警告错误做同类兜底并将缓存键升至 `planner-steps-v10`。已通过 `node --check`、`py_compile` 与合成 Python/Node 单测。

## 0.3.1 Dev 42 · 2026-12-06

- 修复 macOS 原生 `fs.reveal`（在访达中显示）偶发落到 Vibing Studio 窗口下方且总是新建窗口/重复标签的问题：`app/Sources/System.swift` 在调用 `osascript` 与 `NSWorkspace.shared.activateFileViewerSelecting` 前后通过 `NSApp.yieldActivation(toApplicationWithBundleIdentifier:)` / `NSApp.yieldActivation(to:)` 与 `finder.activate(from: .current, options: [])` 主动让出 macOS 14+ 协作激活权，并在 `0.08s`/`0.25s` 仅当 `NSApp.isActive` 仍为真时补一次激活；为 `osascript` 增加 `RevealGate` 单次恢复保护与 `3.0s` 超时回退。`app/Resources/reveal-in-tab.applescript` 改为优先复用已有访达窗口：命中同目录直接切前并 `set selection to {itemToReveal}`（不再重复开同目录新标签）；未命中同目录但存在未最小化访达窗口时，有辅助功能权限则在已有窗口新建标签页，否则直接导航该窗口（保留 Finder 返回历史）；无已开窗口时回退系统默认行为。经 `osacompile`、`swiftc -typecheck` 与 `tools/stage-app.sh` 签名构建至待更新目录（实机窗口层叠与标签切换需用户点「重启以更新」后核对）。

## 0.3.1 Dev 41 · 2026-12-06

- Agents 侧栏悬停完整对话预览：`ui/live.js` 为 `.ts-it` 会话行接入 `setupSidebarHoverPreview`，复用 `new Pane(tw, { side: true, mirror: true, preview: true })` + `makeView(pane, aid)` 渲染完整对话（不抢焦点、不清除未读点、不写入 `tsu-closed-tabs` 或 `studio.json`，关闭时调用 `pane.close()` 触发各连接器 `rt.on` 引用计数归零并停掉 `watch-planner` / 轮询）；`ui/studio/studio.css` 增加 `.ts-hpeek` 样式与 `14px` 透明左桥以便鼠标平推进入滚动；`ui/studio/i18n.js` 补充「打开会话」「正在加载会话…」词条。
- 统一侧栏置顶图钉并消除原位重复状态灯：`ui/live.js` 将 `ROW_IC.pin` 与 `originPin` 替换为与 `[data-t="focus-pin"]` 相同的竖向对称图钉 SVG，在 DOM 模式下将原连接器分组内置顶行的 `.ts-status-slot` 状态灯替换为 `.ts-pinned-slot` 图钉（顶部「置顶」分组仍保留真实状态灯）；`ui/studio/fonts.css` 校准 `.ts-pinned-slot svg` 为 `13×13`。
- 修复 Google Antigravity 前台进程残留与计时偏长：`ui/studio/agy_sessions.py` 中 `_query_running_commands` 仅保留 `idx > max(step_type IN (14,15))` 的活动命令、`running_commands` 在 `summary_working(path) is False` 时直接返回空列表、`history()` 在新 `PLANNER_RESPONSE` / `USER_INPUT` / `STUDIO_API_ERROR` / 服务重启通知到达时关闭未配对的 `tools` 项并把工具 `start_ms` 改为规划完成时间 `times[step_index]`（剔除前序思考耗时），缓存键升至 `planner-steps-v9`；`ui/studio/ext.js` 读取 `event.start_ms` / `event.step` 并将 `keepLive` 限制在 `1.5s` 内；`ui/studio/studio.js` 的 `fgRun` 在 `rt.plannerFrame.step > p.step` 时直接判为非运行态。

## 0.3.1 Dev 40 · 2026-12-06

- 同步隐藏连接器停用态菜单中的对称项「只这次启用（重新打开 App 后停用）」：`ui/studio/extview.js` 的 `extMenu` 注释掉 `Enable Until Restart`，仅保留「启用」；`ext.js` 中的 `C.tmpOff` 与 `i18n.js` 词条维持原样。经 `tools/install-ui.sh` 校验并安装到本地界面目录。

## 0.3.1 Dev 39 · 2026-12-06

- 暂时隐藏连接器启用态右键/齿轮菜单中的「暂时停用（重新打开 App 后恢复）」：`ui/studio/extview.js` 的 `extMenu` 注释掉 `Disable Until Restart` 菜单项；保留 `ui/studio/ext.js` 中的 `C.tmpOff` 与 `ui/studio/i18n.js` 词条便于日后恢复。已通过 `node --check` 校验并经 `tools/install-ui.sh` 同步至本地界面目录。

## 0.3.1 Dev 38 · 2026-12-06

- 微调聚焦模式置顶图钉图标上下比例：`ui/live.js` 中略微上提图钉底座（`y=9.6 → 8.9`）并将下方针尖从 `4` 拉长至 `5`（`y=8.9 → 13.9`），上下重心更匀称。

## 0.3.1 Dev 37 · 2026-12-06

- 修复 Google Antigravity 后台进程残留显示问题：`ui/studio/agy_sessions.py` 补充解析 `manage_task(Action="list")` 返回的权威快照（`No background tasks are currently running.` 及运行列表 JSON，排除同一轮并行工具），支持按 `^Task:\s*(\S+)` 匹配 `Status: DONE/CANCELLED/FAILED` 与多条 `[Message]` 合并的 `SYSTEM_MESSAGE`，并将历史缓存键升级至 `planner-steps-v8`。
- 重绘聚焦模式置顶图钉图标：`ui/live.js` 将 `[data-t="focus-pin"]` 改为竖向饱满对称图钉（`10.4×11` 占比、1.3 线宽），与漏斗、聚焦图标视觉体量对齐。

## 0.3.1 Dev 36 · 2026-12-06

- 修复侧栏 `pi` 图标始终显示灰色的问题：移除 `ui/studio/studio.css` 中仅针对 `.ts-cxl:not(.busy) .pi-logo-svg path` 的置灰规则，并在 `ui/studio/fonts.css` 中为侧栏 `.ts-dic` 内的 Claude Code（`#d97757` / 浅色 `#c96442`）与 Codex（`var(--st-hi)`）恢复各自品牌色，与 Antigravity、Paimon 等保持一致。

## 0.3.1 Dev 35 · 2026-12-06

- 移除底部运行中命令浮层弹窗（`agent-footer-cmd`）条目左侧的灰点：`ui/live.js` 去掉该弹窗分支中的 `<i class="st-tg st-fgdot">●</i>`，并在 `ui/panes.css` 中对无图标行的 `.st-bg-cmd` 清除左缩进使其与标题左对齐。

## 0.3.1 Dev 34 · 2026-12-06

- 重设计辅助侧栏分组标题与统计排版：`ui/studio/studio.js` 与 `ui/studio/tdrawer.css` 去掉分组标题行上嘈杂的 `· 0 运行中 · N 已结束` / `· N 完成 · 0 进行中 · 0 待办` 文字，改为清爽纯标题 + 有运行中项时右侧轻量状态徽章；将非零统计数字以柔和胶囊条（`.st-fstats`）置于各分组展开后的内部顶部，并为顶部元数据区加分隔线与无衬线 UI 排版。
- 优化对话区收藏/标记回复框左右边距：`ui/studio/clips.css` 为 `.tpane .term :is(.message-reply, .blk.vs-flag)` 加上 `margin-inline: -10px; padding-inline: 10px;`（与 `.ask` / `.cx-inline-question` 一致），使粉红/橙色外框左右直接贴齐面板边缘、给 `●` 圆点留出完整 `10px` 呼吸间距。

## 0.3.1 Dev 33 · 2026-12-06

- 在 `tools/version.py` 中移除静默插入空 `items: {}` 条目的回退逻辑，改为强制校验 `ui/studio/changelog.js` 顶部存在非空 `{ pending: true, items: ... }`，未填更新日志直接报错退出；同时补齐 `ui/studio/changelog.js` 中 `Dev 22–32` 的全部中英文发行说明。
- 汇总补记 `Dev 28–32`：平铺运行列表状态点右移与搜索框文案更新（`Dev 28`）；`N shells still running` 修复 `!bgSummary` 覆写并统一 `waitingColor()` 琥珀黄（`Dev 29`）；非聚焦最小宽度接入 `MutationObserver`/`ResizeObserver` 与 `.st-ecol` 实时差值同步（`Dev 30`）；重绘聚焦置顶图标为 45° SF Symbols 风格图钉（`Dev 31`）；macOS 桌面窄窗禁用 `st-phone` 避免隐藏顶栏遮挡红黄绿灯（`Dev 32`）。

## 0.3.1 Dev 32 · 2026-12-06

- 避免 Mac 桌面窄窗口误用手机布局，保留顶栏，防止系统窗口按钮覆盖工作台。

## 0.3.1 Dev 31 · 2026-12-06

- 聚焦置顶按钮试用斜向图钉和蓝色激活样式。图标在后续版本继续调整。

## 0.3.1 Dev 30 · 2026-12-06

- 监听侧栏和聚焦布局变化，及时更新非聚焦窗口的最小宽度。

## 0.3.1 Dev 29 · 2026-12-06

- 后台 shell 的等待状态恢复琥珀色高亮。

## 0.3.1 Dev 28 · 2026-12-06

- 全局运行中与已打开列表将状态点放到会话名右侧，调整侧栏搜索框占位文字。

## 0.3.1 Dev 26 · 2026-12-06

- 修复 `pi` 在侧栏消失的启动回归：`ui/studio/pi.js` 中 `loadModelsJson()` 此前在 `var on` 声明前被调用导致 IIFE 抛出 `TypeError` 而未注册 `window.TSU_PI`，现移至初始化末尾（`on()` 就绪后）调用并通过 VM 加载验证。
- 修复后台 shell 弹窗名称每次点开才重新翻译的问题：统一 `ui/live.js`（底部预热 `renderInput` 与弹窗 `bgTrSrc`）及 `ui/studio/studio.js`（辅助侧栏 `taskRow`）全部按剥离 `[HH:MM:SS] ` 后的纯摘要共用同一翻译缓存 key（与对话正文 `bashRows` 一致）；并在 `ui/studio/translate.js` 中增加 `BroadcastChannel("tsu-translate")` 跨窗口实时同步内存缓存，杜绝多窗重复翻译。

## 0.3.1 Dev 25 · 2026-12-06

- 公开记录将聚焦窗口置顶及单组时隐藏切换入口列入此版。实现过程与 Dev 24 合并记录，详见下条。

## 0.3.1 Dev 24 · 2026-12-06

- 修复长/复杂路径工具调用显示为 `Update(8;;https://code.paimon.beer/terminal.html#vs-file:...)` 的解析截断 bug：`ui/live.js` 的 `clipLine()` 取消了 OSC-8 序列 `256` 字符截断上限，改按真实 `\x07` / `\x1b\\` 结束符完整保留超长编码路径链接。
- 优化聚焦模式顶部操作栏与窗口置顶：`ui/studio/studio.css` 在只有一个标签组（按钮置灰）时自动隐藏标签组切换按钮（`[data-t="switch-group"]:disabled`）；`app/Sources/Bridge.swift`、`WebController.swift` 与 `ui/live.js` 新增原生 `window.alwaysOnTop` 命令与聚焦按钮右侧的逐窗独立「置顶」按钮（`[data-t="focus-pin"]`，退出聚焦时自动恢复普通层级）。
- 统一聚焦与非聚焦模式的内容区最小宽度：`app/Sources/WebController.swift`、`Bridge.swift` 与 `ui/studio/studio.js` / `studio.css` 新增动态 `window.minSize` 同步，非聚焦模式下窗口最小宽度始终等于聚焦内容区最小宽度（`380px`）加上当前可见外围区（活动栏、主侧栏、辅助侧栏、边距），消除两模式缩放行为差异。
- 简化底部 `···` 菜单并固化默认展示：`ui/live.js` 固定默认启用运行状态行、禁用冗余「状态信息」行并移除两者的手动开关，将「任务清单」更名为「步骤清单」；同时在 `ui/studio/pi.js` 启动即刻预读 `~/.pi/agent/models.json` 加速真实上下文窗口加载。

## 0.3.1 Dev 23 · 2026-12-06

- 修复 `pi` 上下文百分比错误（如 `deepseek-v4-pro` 出现 `Context 377% used`）：在 `ui/studio/pi.js` 中直接读取 `~/.pi/agent/models.json` 的 `contextWindow`（并持久化至 `tsu-pi-windows`，结合 `pi --offline --list-models`），修正 `rt.ctx()` 按实际模型窗口（如 `1M`）计算而非硬编码 `200000`，同时在 `compaction` 时重置上下文用量并在 `usage.totalTokens` 存在时直接采用。
- 在辅助侧栏会话名称与 `Session ID` 右侧分别增加独立的复制图标按钮（`.st-scopy`，点击后原地切为绿色对勾维持 `1.4s`），文字本身保持完整展示与正常划选。
- 重做全局浮动提示（`.st-toast`）：移至顶栏下方居中、采用毛玻璃胶囊 + 细边框 + 轻量层级阴影 + 成功操作绿勾图标。

## 0.3.1 Dev 22 · 2026-12-06

- 修复 `pi` 运行中会话同时出现 `* Worked for ...` 与 `* Working...`：`ui/studio/pi.js` 中 `rebuild()` 仅在非活跃且非 `externalActive()` 时调用 `finishTurn()`，`setBusy(true)` 与 `feedEntry()` 收到继续进行的 `assistant`/`toolResult` 时自动清除过早写入的 `auto` 完成统计，`setBusy(false)` 在仍处于 `midTurn()` 时也不再提前结算。
- 调整辅助侧栏元数据区：`ui/studio/studio.js` 与 `ui/studio/tdrawer.css` 去掉 `Session ID` 字样前缀与点击复制交互，直接完整折行展示 Session ID 并支持原生划选。

## 0.3.1 Dev 21 · 2026-12-06

- 在辅助侧栏会话名下方新增可扩展元数据区（`.st-smeta` + `agentMetadata()`）：在 `ui/studio/studio.js` 与 `ui/studio/tdrawer.css` 中展示 `Session ID`（等宽截断、完整悬停提示、点击一键复制并提示），预留结构方便后续继续追加更多 metadata。
- 修复拖出独立窗口后顶栏布局按钮自带蓝色焦点框：`ui/studio/studio.js` 为 `.st-lay` 按钮添加 `tabindex="-1"`、`ui/studio/studio.css` 去除 `.st-lay button` 默认焦点环、`ui/live.js` 在 `applyStandbyOpen()` 中清除 `.bar` 内焦点并在下一帧重新聚焦会话面板。
- 优化拖出窗口浮动提示：`ui/live.js` 与 `ui/panes.css` 为 `.drag-ghost` 增加视口边界夹紧（`8px` 边距，彻底解决边缘截断）与越界（`>24px`）蓝色「新窗口打开」状态徽章（同时适配侧栏会话与标签页拖出）。
- 修复 `pi` 大会话侧栏名称与标签页不一致：`ui/studio/pi.js` 在 `readMeta()` 中保留既有 `h.name`（缓存升至 `v4`），对大文件头尾未命中时用 `grep -aE '"type"[[:space:]]*:[[:space:]]*"session_info"' | tail -n 1` 捞取真实名称，并在 `Runtime.feedEntry` 解析到 `session_info` 时通过 `syncKnownName()` 同步回写 `heads` / `byId` / `LIST` 并触发 `tsu-pi` 刷新侧栏。

## 0.3.1 Dev 19 · 2026-12-06

- 修复连续拖入第 2 张截图失效：在 `app/Sources/WebView.swift` 中按 `draggingSequenceNumber` 跟踪原生接管的外部拖放会话，禁止将自己接管的拖放误转给 `super.draggingEnded`（避免破坏 `WKWebView` 拖放状态机），同时补齐 `standardizedFileURL`、`NSFilenamesPboardType`、`pageZoom` 坐标换算与原始 PNG/TIFF 图像兜底保存。
- 支持直接从侧栏拖出会话创建独立窗口：在 `ui/live.js` 中新增 `dropItemOutside()` 并在 `draggable()` 中将 `outside`（窗口外 `>24px`）判定扩展至 `agent` / `cc` 边栏会话行，拖出窗口外即自动清除窗内落点预览并在松手时跨窗投放或直接打开独立窗口。

## 0.3.1 Dev 17 · 2026-12-06

- 修复多窗口更新版本不一致：在 `ui/studio/studio.js` 中新增 `reloadAllForUpdate()`（跨窗口 `storage` 广播 + 原生 `window.reloadAll`），统一替换所有 UI 重载入口；在 `app/Sources/Bridge.swift` 与 `AppDelegate.swift` 中新增 `window.reloadAll` 并给预热备用窗增加 `standbyStamp` 校验，确保全部窗口一次性同步更新且不复用旧版备用窗。
- 修复重启更新后多窗口丢失：在 `app/Sources/AppDelegate.swift` 中新增 `saveOpenWindows()` / `restoreExtraWindows()`（持久化 `winId`、`remoteMac`、`frame` 到 `UserDefaults`），应用重启后自动恢复所有独立窗口及各自标签页布局。

## 0.3.1 Dev 16 · 2026-12-06

- 为 `pi` 连接器补齐底部栏上下文与共享额度/余额展示：在 `ui/studio/pi.js` 中新增 `PI_QUOTA` 共享缓存与 `rt.footerFields()` / `rt.quotaLabel()` / `rt.quotaDetails()`，按当前模型的服务商自动适配（Codex / Claude / Antigravity 直接复用对应连接器已有缓存零重复查询；DeepSeek `/user/balance` 与 OpenRouter 120s 全局单请求节流 + 失败 300s 退避并持久化）；在 `ui/live.js` 的 `#agent-quota` 气泡中支持渲染余额明细行。

## 0.3.1 Dev 15 · 2026-12-06

- 在 `ui/live.js` 的 `doneLine()` 中将 AGY 完成行分隔符从粗圆点 `•` 统一为细中点 `·`，并将 `N shells still running` 文本改为黄色（`AMBER`）高亮显示。
- 在 `ui/studio/pi.js` 中补齐 thinking/reasoning effort：`dirs()` 读取 `settings.json` 的 `defaultThinkingLevel`，`readMeta()` 提取 `thinking_level_change` 并持久化进缓存（`v3`），`Runtime` 始终回显可点击切换的思考强度（如 `deepseek-v4-pro · high`）。

## 0.3.1 Dev 13 · 2026-12-06

- 公开记录将拖出标签时复用预热窗口列入此版。预热和拖拽清理的实现与 Dev 12 合并记录，详见下条。

## 0.3.1 Dev 12 · 2026-12-06

- 优化拖出标签页成独立窗口速度至 `<10ms`：在 `app/Sources/AppDelegate.swift`、`WebController.swift`、`Bridge.swift` 与 `ui/live.js` 中新增后台预热备用窗口池（`?standby=1` + `window.standbyReady` + `standby.open`），拖出标签页直接复用已预热的 `WKWebView` 并后台补充下一个备用窗口。
- 全面排查并加固窗口“僵死”隐患：在 `ui/desk.js` / `ui/desk.css` 中增加 `showDesktop`/`setStage`/捏合滚轮守卫及 `pointer-events` 兜底；在 `ui/studio/studio.js` 中增加 `document.body` 的 `MutationObserver` 自愈清理残留 `inert`；在 `WebController.swift` 为 `WorkspaceShield` 增加 2 秒安全超时；在 `WebView.swift` 增加 `draggingEnded` 状态清理。
- 修复外部终端退出 AGY 后未完成工具（如 `Update N steps`）一直闪烁计时：在 `ui/studio/ext.js` 中新增 `settleIdleTools()`，在会话非 `working` 时收敛遗留 `running` 工具状态。
- 修复 `pi` 连接器在终端空闲驻留时不显示（`ui/studio/pi.js` 按 `ps`/`lsof -d cwd` 识别活跃目录并标记 `idle` 活会话），并修复 `ui/live.js` 中 `Running N shell commands` 无描述命令重复打印两遍及换行缩进不齐的问题。

## 0.3.1 Dev 10 · 2026-12-06

- 修复 Vibing Studio 窗口偶发「僵死」（会话持续更新但所有鼠标点击/交互失效）：在 `ui/desk.js` 中对 `openMC()`、`openLaunchpad()`、`switchSpace()` 及左上角热角 `pointermove` 监听增加 `html.termapp` 守卫，彻底阻止旧虚拟桌面调度中心（`#desktop.mc`）误触发导致 `#win > *` 被设为 `pointer-events: none`。
- 修复 `pi` 连接器（含 DeepSeek 长思考 / 长耗时 shell 命令）运行中掉状态：在 `ui/studio/pi.js` 中增加本机 `pi` 进程存活检测（`checkPiAlive`）与 `readMeta` 的 `midTurn` 记录（缓存升至 `v2`），`scan()` 与 `Runtime.liveBusy()` 在 `midTurn` 且 `pi` 存活时保持 `live` / `Working` 状态并保留真实起始时间戳 `t0`。
- 修复 Focus 模式最小窗口宽度：`app/Sources/WebController.swift` 中将 `applyFocusFrame` 的 `window.minSize` 改为稳定的 `380×300`（窄分屏保底 `320×240`），避免卡在 `720px` 或挤坏顶栏图标。
- 恢复侧栏只读会话空心圆点（`ui/live.js` `sessionRow` 保留 `ts-readonly-dot`，顶部标签栏继续隐藏）；为全局筛选平铺列表（`sidePref.runningOnly`）每行状态点前补齐对应连接器图标（`flatConnIcon` + `ui/studio/fonts.css`）。
- 底部步骤计数 `X/X steps` 全部完成后原位显示绿色 `X Steps Done!` 2 秒再清除（`ui/live.js`）。

## 0.3.1 Dev 9 · 2026-12-06

- 修复 AGY 排队消息（`pendingDelivery`）错位显示上一轮流式思考/回复：在 `ui/live.js`、`ui/studio/gui.js` 与 `ui/studio/ext.js`（`watchPlanner`）中改为按 `frame.userStep` 精确匹配所属轮次（回退仅取非 `pendingDelivery` 的最近轮次），并记录 `plannerLastTurn` 以在切轮/清空时同步重绘。

## 0.3.1 Dev 8 · 2026-12-06

- 修复 AGY 重试期间错误与思考块顺序错位：在 `ui/studio/ext.js` 中，将实时流式 `liveThought`/`liveTexts` 追加进 `turn.parts` 前先将挂起的 `turn.error` 原位冲刷为 `{ kind: "agyError" }`，且当存在未冲刷 `turn.error` 时禁止把新思考合并到错误前的 `agyThinking`；在 `ui/live.js` 与 `ui/studio/gui.js` 合并 `rt.plannerFrame` 时同样先在 `parts` 中原位插入 `agyError` 并避免结尾 `renderTurnError()` 重复绘制，同时补齐 GUI 视图中 `p.kind === "agyError"` 的内联渲染。

## 0.3.1 Dev 7 · 2026-12-06

- 修复 AGY 流式渲染思考块在正文下方重复出现第二遍的问题：在 `ui/live.js` 与 `ui/studio/gui.js` 合并 `rt.plannerFrame` 时，对 `frame.thought` 与 `frame.answer` 增加已有块正文一致/前缀包含去重，避免 ACP `liveThought` 结束思考（`streaming = false` 且尚无 `step`）转入正文输出时被 `plannerFrame` 再次追加到底部。

## 0.3.1 Dev 6 · 2026-12-06

- 修复 TUI 右边缘渲染截断：在 `ui/live.js` 的 `P.measure()` 中增加粗体探针 `P.boldProbe`，自动测量 WebKit 合成粗体（如 Monaco）相对常规字重的单格加宽量并下发 `--ttu-bold-ls`（同时在 `P.cols` 计算中预留 `2px` 右缘安全余量）；在 `ui/panes.css` 中对 `span[style*="font-weight:bold"]:not(.han-run)` 应用 `letter-spacing: var(--ttu-bold-ls, 0px)` 并在固定宽 `inline-block` 格子上归零，彻底消除粗体行累积右偏与右缘切字。

## 0.3.1 Dev 5 · 2026-12-06

- 重构消息「引用」为 `[Citing #N]` 原子引用块：在 `ui/live.js` 中新增 `window.TSU_CITE`（注册、`<citing n="N">…</citing>` 线缆展开、已发消息折叠与高亮）、在 `TAG_RE` / `truncLong` / `draftImageLinks` / `askBlock` / `V.addCite` 与 `saveComposer` 中接入完整原子块交互；在 `ui/studio/clips.js` 中将 `quoteInto()` 改为调用 `pane.program.addCite()`；在 `ui/studio/gui.js` 中同步支持 GUI 引用芯片与气泡折叠；在 `ui/studio/studio.js`、`ui/panes.css` 与 `ui/studio/studio.css` 中补齐与 `[Image #N]` 一致的蓝色虚线样式、悬停预览浮层与点击查看/复制弹窗。

## 0.3.1 Dev 4 · 2026-12-06

- 在 `ui/live.js` 的 `showFooterDetails()` 中去掉运行中后台 shell 条目左侧的 `▶` 符号，并在 `ui/panes.css` 中让无前置图标的 `.st-bg-row` 下方 `.st-bg-cmd` 左对齐（`margin-left: 0`）。

## 0.3.1 Dev 3 · 2026-12-06

- 修复 `ui/live.js` 底部状态行 `1 shell still running`（`#agy-background`）点击不弹出向上详情气泡的问题：改为转换为 `.cx-footer-choice` 按钮并接入 `showFooterDetails()`（新增 `isBgAll` 分支、按 `item.kind === "shell"` 渲染摘要与 `$ 命令` 及耗时），并兼容所有连接器的空闲后台提示。

## 0.3.1 Dev 2 · 2026-12-06

- 在 `ui/studio/changelog.css` 中将 `.cl-tui code` 从低对比度的 `color: var(--st-dim)` 改为清晰正文色 `var(--st-fg)` 搭配浅底细边小胶囊（`color-mix` 自适应浅/深色主题）。
- 统一 AGY `ask_question` 为 Claude Code 2.1.281 的 `AskUserQuestion` 渲染：在 `ui/studio/agy_sessions.py` 中移除伪造的 `user_message_chunk` 并将 `A1:/A2:` 解析为 `tool["answers"]`（缓存版本升级至 `planner-steps-v7`）；在 `ui/studio/ext.js` 中映射为 `tool.name = "AskUserQuestion"`；在 `ui/live.js`（`askAnswered`）与 `ui/studio/gui.js` 中按 `User answered Antigravity's questions: · 问题 → 回答` 渲染（提问进行中不重复画原始工具行）。
- 修复 AGY 流式输出失效的四处根因：在 `ui/studio/ext.js` 中修复带图片消息 `t.ask === message` 匹配失败（改用 `t.wireAsk === outbound || t.ask === message`）、移除 `event.step === "acp" && turn.answer` 导致的工具后流式全丢弃、在 `tool_call` 时切分流式段落并通过 `liveTexts`/`activeTexts` 防止 `load()` 擦除进行中的流式文本、在 `working` 期间始终运行 `watchPlanner()`；在 `ui/live.js` 与 `ui/studio/gui.js` 中放宽 `plannerFrame` 对 `agyUserStep` 的严格相等条件并避免与 `acpLive` 重复渲染。

## 0.3.1 Dev 1 · 2026-12-06

- 修复 AGY 长会话 `ask_question` 无法提交：在 `ui/studio/agy_sessions.py` 的 `answer_question()` 中改用 `GetCascadeTrajectorySteps(stepOffset=planner_step + 1)` 定位待答步骤（绕开 `GetCascadeTrajectory` 在长会话中截断 `steps` 数组的问题）；在 `ui/live.js` 中为问答顶部栏 `← Q1 Q2 ✓ Submit →` 补充 `askTabs` 点击热区。
- 统一阻塞性输入蓝点提示：在 `ui/panes.css` 新增 `.tab-needs-dot { background: #6eaaff; }`，在 `ui/studio/browser.js` 的 `statusDot()` 中让 `light.needs` 优先使用 `.tab-needs-dot`，在 `ui/live.js` 与 `ui/studio/gui.js` / `ui/studio/gui.css` 中将 `Waiting for your answer` / `inputWait` 统一为 `#6eaaff` 蓝色。
- 新增每日 `z + 1` 自动版本管线与构建报错拦截：在 `tools/version.py` 中增加 `tools/version-date.txt` 日期锚点、`check-daily` 校验与 `dev` 跨天自动 `next_patch()`，并在 `app/build.sh`、`tools/copy-ui.sh`、`version.py verify/release` 中接入硬校验；将今日开发线自动推进至 `0.3.1 Dev 1`。

## 0.3.0 Dev 66 · 2026-12-06

- 修复多行错误块折行错位与搜索缺失：在 `ui/live.js` 中新增 `wrapErrorLines()` 先按 `\n` 拆段再折行并清理软折行续行首空格，使 `sysLine()`（AGY / Codex 及通用错误行）与 Codex 展开错误块严格左对齐；在 `ui/studio/studio.js`（`liveCxHits` / `paimonHits` / `jump`）与 `ui/studio/conversation_search.py`（`messages` / `source_revision`）中纳入 `agyError`、`turn.error`、`turn.err` 与 AGY `STUDIO_API_ERROR`（`step_type=17`），使「打开的 Agent」与「全部 Agent」搜索均可命中并定位到错误块。
- 优化 `ui/studio/studio.js` 的 `taskDet()`：无输出时不再渲染「还没有输出」占位提示，且命令头与输出均为空时不生成 `.td-det` 空容器。

## 0.3.0 Dev 65 · 2026-12-06

- 在 `ui/studio/agy_sessions.py` 中更新 `_parse_step_command()`、`_query_running_commands()`、`recent_commands()`、`enrich_screen_tasks()`、`history()` 与 `owner_has_background()`：解析 `step_payload` 的 `field 148`（已转后台任务）和 `IsDaemon` / `field 148[6] == 1`（常驻进程），将 `_query_running_commands()` 严格限定为真正阻塞在前台的命令（排除已转后台和常驻进程），并在 `recent_commands()` 中优先纳入所有运行中命令以确保长周期常驻进程总能被标记 `daemon: true`。
- 在 `ui/studio/ext.js` 中将 AGY 已转后台命令标为 `asyncLaunched = true`，在 `backgroundWaitSince()` / `backgroundWaitTimeout()` / `follow()` 中排除 `daemon` 进程，避免常驻进程触发橙色 `Working` 或黄色 `Waiting`。
- 在 `ui/studio/studio.js` 与 `ui/studio/i18n.js` 中按「步骤 → 前台进程 → 后台进程 → 常驻进程」重排并重命名辅助侧栏区块（支持 `fam-done-daemon` 展开/收起及中英文切换）。

## 0.3.0 Dev 63 · 2026-12-06

- 修复 AGY 报错后恢复重试时的状态同步延迟：在 `ui/live.js` 的 `V.errorLabel()` 中运行中直接返回空串（避免当前回合尚未写入新完成步骤时 `turn.error` 持续覆盖 `Working` 状态与标签红点）；在 `ui/studio/ext.js` 中让 `rt.state()` 立即采纳 `rt.plannerFrame`（`!done`）与 `rt.runningCommands` 作为运行态信号，并在 `watchPlanner()` 活跃态切换时立刻派发 `status` 事件；在 `ui/studio/agy_sessions.py` 的 `watch_planner()` 中将活跃态精确限定为 `status in (1, 2, 8)`（避免取消 `status=6` 或报错 `status=7` 误判为运行中）。实测 `error (step_type=17) → retry (status=8) → cancel (status=6)` 状态切换全部通过。

## 0.3.0 Dev 62 · 2026-12-06

- 重构 `ui/studio/agy_sessions.py` 的 `watch_planner()` 与 `running_commands()`：SQLite 连接启用 `isolation_level=None`，`kqueue` 同时监听 `-wal`（支持不存在/重建/checkpoint 自动重挂）与 `stdin` EOF 且带 `0.15s` 超时和父进程检查，防止遗漏写入和子进程泄漏；补发新完成但未捕获中间态的 `step_type=15` 回复（含 `field 1` / `field 8` 回退）；使用 `WHERE status IN (1, 2, 8) AND +step_type = 132` 命中 `idx_steps_status` 索引（344MB 会话库实测从 23ms 降至 0.05ms）并在 `watch_planner` 中实时推送 `runningCommands`。
- 在 `ui/studio/ext.js`、`ui/live.js`、`ui/studio/gui.js` 与 `ui/studio/studio.js` 中打通实时流式帧与实时运行命令：`watchPlanner()` 消费 `runningCommands` 并触发 `ST.familyChanged()`，新 `userStep` 到来时立即触发 `follow()`；`live.js` 的 `buildTurnHtml()` 在存在 `rt.plannerFrame` 时跳过 `rowCache` 缓存、`gui.js` 同步注入 `rt.plannerFrame`；辅助侧栏 `studio.js` 直接把 `fgRtm.runningCommands` 渲染为可展开完整 `$ 命令` 的正在运行条目。端到端实测活跃会话实时捕获 `runningCommands`、`stdin` 关闭 8.9ms 退出、以及思考→回复→WAL checkpoint→快速完成步的完整增量流式输出均通过。

## 0.3.0 Dev 61 · 2026-12-06

- 在 `ui/studio/agy_sessions.py` 中新增 `_parse_step_command()`、`recent_commands()` 与 `enrich_screen_tasks()`：读取终端托盘里的 `shell` 任务时，按时间戳与命令前缀从会话 SQLite 数据库的 `step_type=132` 记录回填完整 `CommandLine`、`toolSummary` 与 `t0`（并在 `history()` 的 `background` 条目中同步保留 `summary`），解决 AGY 终端底部托盘自身用 `...` 截断长命令的问题。
- 在 `ui/live.js`（`showFooterDetails` 的 `isBg` 分支）与 `ui/panes.css`（`.agent-footer-bg`）中去掉单行 `.st-cut` 省略裁切，改为自动换行（`white-space: pre-wrap; overflow-wrap: anywhere`）并支持展示摘要 + 完整 `$ 命令`（超长命令在 `12em` 内可滚动），同时与 `.agent-footer-cmd` 对齐最大宽度 `44em`。实测真实会话 SQLite 数据库中截断命令（含精确秒匹配与 +5s 偏移）均可还原为完整命令与摘要。

## 0.3.0 Dev 60 · 2026-12-06

- 改进 `ui/ttu-core.js` 的分词器 `AS()` 与超长词折行器 `DS()`：将链接图标占位符 `\u3013` 与紧随其后的首词/首字绑定（不再被 CJK 正则切为独立词而独自占第一行或孤立在行尾）；超长文件名/路径超过列宽时，在行宽达到 45%（且至少 4 格）后优先于 `.` 之前或 `_`、`/`、`-`、`?`、`&`、`=`、`:` 等分隔符之后断行。实测含长哈希文件名、中文文件名、长路径及纯无分隔符长词的表格（宽度 100）与段落折行（宽度 16–34 及 1–6），逐格 HTML 列宽全部严格对齐为 `[48, 36, 12]` 且无孤立图标。

## 0.3.0 Dev 59 · 2026-12-06

- 在 `ui/studio/dash.js` 的 `itemMenu` 顶层操作区为文件夹补充「在系统访达中打开」、为文件补充「在系统访达中显示」（Windows 对应文件资源管理器），并让 `launch()` 复用原生 `S.revealFile` 与 `fs.openWith`（保留 `/usr/bin/open` 回退）。
- 在 `ui/live.js` 的 `renderLinkIcons()` 中同步移除逐格表格渲染模式为全宽占位符 `\u3013` 生成的第二个空 `1ch` 单元，同时仅清理不含 `width:` 的空样式外层 `<span>` 以保留中文字符占位格。通过 `ui/ttu-core.js` 对含 ASCII/反引号/换行长文件名/中文文件名的 18 行表格 HTML 实测，各行总宽均为 100 格且列宽一致为 `[45, 39, 12]`。

## 0.3.0 Dev 58 · 2026-12-06

- 工作台侧栏的 Agents 列表恢复垂直滚动，并在重绘时保留位置。

## 0.3.0 Dev 57 · 2026-12-06

- 底栏步骤计数优先显示正在执行的步骤序号。

## 0.3.0 Dev 56 · 2026-12-06

- 修复 AGY 中空闲 ACP 进程拦截终端中断请求的问题，支持用 Esc 中断当前运行。

## 0.3.0 Dev 55 · 2026-12-06

- 各连接器将额度和余额历史保存到本地，按账号与机器区分记录。

## 0.3.0 Dev 54 · 2026-12-06

- 其他账号的只读会话在侧栏和标签栏隐藏状态点。

## 0.3.0 Dev 53 · 2026-12-06

- AGY 命令详情补充实际命令、摘要和耗时，并与额度弹窗统一文字样式。浏览其他账号的 Codex 会话时，原图缺失可回退到会话快照，底栏保留当前登录账号的额度。

## 0.3.0 Dev 52 · 2026-12-06

- AGY 底栏的运行命令可点击展开。

## 0.3.0 Dev 51 · 2026-12-06

- 底栏可展开后台终端和 Agent 等待列表。AGY 步骤计数移至右侧，省略零秒计时。

## 0.3.0 Dev 50 · 2026-12-06

- 步骤列表将已完成项置顶，与侧栏共用翻译缓存，可在原文和译文之间切换。

## 0.3.0 Dev 49 · 2026-12-06

- 在 AGY 的底栏菜单标明运行模式所属的连接器。

## 0.3.0 Dev 48 · 2026-12-06

- 修正小数像素宽度下会话状态圆点显示成方块的问题。

## 0.3.0 Dev 47 · 2026-12-06

- 允许只读浏览其他 Codex 账号的本地历史，拦截写入操作。

## 0.3.0 Dev 46 · 2026-12-06

- 用量上限改归提示类别，支持单独筛选和忽略。

## 0.3.0 Dev 45 · 2026-12-06

- 用量上限记录使用红点，忽略后保留原文并隐藏按钮。下一版调整了分类。

## 0.3.0 Dev 44 · 2026-12-05

- 保留 Codex 用量上限的原始消息和可重试时间。

## 0.3.0 Dev 43 · 2026-12-05

- 普通视图原位移除忽略按钮，未读筛选更新相应消息。AGY 错误按回合和发生次序区分，保留旧版已读状态。
- 搜索范围使用右侧带勾的下拉菜单，支持键盘选择。三个侧栏搜索框共用占位文字和行高。
- 原生窗口按设备、会话汇总程序坞角标，等待输入或最近一轮有未读错误时计数。

## 0.3.0 Dev 42 · 2026-12-05

- 外缘调宽与中间分隔线共用可见正文的布局更新。跨列后立即在原消息节点换行；当前分组的列宽按左右分屏比例换算为原生窗口步长。
- 在 macOS 独立窗口打开同一真实 Codex 会话的两个分屏，移动中间线，再通过系统窗口接口分别改变左右边缘。1037–1189 点往返期间，34 张窗口画面中的两栏正文采样区都有文字。标签组概览的当前项实显「当前分组」，标签页概览实显「当前」。

## 0.3.0 Dev 41 · 2026-12-05

- 横向连续调整原生窗口宽度时合并终端正文重排，保留已挂载的消息节点。macOS 独立窗口使用同一 Codex 会话从 840 到 1176 点往返两轮，宽度变化帧的中位间隔从 117 ms 降到 23 ms。最终行宽与正文高度和原版一致。

## 0.3.0 Dev 40 · 2026-12-05

- AGY 终端队列按窗口宽度截短图片路径。Studio 将截短预览与实际提交逐条配对，历史确认后保留配对到终端移除预览。两个图片请求在原生终端与 Studio 中实测各显示、入库一次。

## 0.3.0 Dev 39 · 2026-12-05

- 退出标签组聚焦时，按当前组的屏幕锚点和展开布局中的实际位置放置窗口。允许目标窗口按该锚点越过屏幕上沿，并让过渡画面使用相同坐标。
- macOS 实测当前组左上角的屏幕坐标：直接退出为 (699, 84)，移动窗口并收起侧栏后为 (90, 43)，上下分栏移动窗口并切组后为 (290, 84)。三种情况下退出前后均一致。

## 0.3.0 Dev 38 · 2026-12-05

- 标签组和标签页概览在当前标题下显示「当前」，鼠标移出预览卡片后蓝框回到当前项。

## 0.3.0 Dev 37 · 2026-12-05

- 标签组与标签页概览统一使用常规字重的纯文字标题，移除选中标题的底框。

## 0.3.0 Dev 36 · 2026-12-05

- 聚焦组概览覆盖整个组。后台组按原分栏尺寸参与预览布局，预览副本展开终端离屏文本块以保留正文。
- macOS 独立窗口用两个已有 Codex 会话核对，后台会话与预览的滚动位置一致；按 Esc 和选组后，当前组的标签栏均恢复。

## 0.3.0 Dev 35 · 2026-12-05

- 组切换概览显示各组标签栏，取消搜索框、组号与地址行。

## 0.3.0 Dev 34 · 2026-12-05

- 在原生窗口变更尺寸前完成 WebKit 目标布局，跨窗口合成刷新保留工作区画面。
- 实测同一分栏在进入、退出时的屏幕画面。左右分栏 12 轮、Codex 会话上下分栏 6 轮，按稳定画面逐帧比对，未再捕获旧侧栏或贯穿正文的分隔线。

## 0.3.0 Dev 33 · 2026-12-05

- 组概览从标签栏下方展开，聚焦窗口恢复自动记忆后再应用当前组的位置。
- macOS 独立窗口实测：两组共三个标签显示两张卡片，搜索、选组、Esc 取消均可用。聚焦窗口移动 52 × 26 点后，原组退出和切换组后退出两次测得的组左上角均为屏幕坐标 (933, 94)。

## 0.3.0 Dev 32 · 2026-12-05

- 聚焦窗口的组切换按钮使用叠放方框图标，复用概览卡片，每组显示当前标签。

## 0.3.0 Dev 31 · 2026-12-05

- 退出聚焦时用聚焦窗口当前左上角和所选组在完整布局中的偏移计算窗口原点。

## 0.3.0 Dev 30 · 2026-12-05

- 原生窗口切换尺寸后的首次 WebKit 布局即使用目标分栏的几何尺寸。进入和退出时重新登记可拖动区域。

## 0.3.0 Dev 29 · 2026-12-05

- 聚焦保留原有面包屑占位；只有一个标签组时，组切换按钮显示为禁用。

## 0.3.0 Dev 28 · 2026-12-05

- 聚焦时移除编辑区内层裁边，窗口切换布局时保留原画面直到 WebKit 提交。标签栏空白处可拖动窗口，分屏按钮的位置可切换标签组。

## 0.3.0 Dev 27 · 2026-12-05

- 聚焦期间暂停主侧栏的窄窗自动收起。实际分屏核对中，退出前后分栏均为 586 × 833，Working 与草稿行的间距均为 26 像素。

## 0.3.0 Dev 26 · 2026-12-05

- 标签组聚焦按窗口尺寸切换布局，保留组内标签和输入框下方状态行。聚焦按钮采用圆角取景框。

## 0.3.0 Dev 25 · 2026-12-05

- 原生和网页筛选菜单共用父项文字列，成功、失败和未读的勾置于图标中心。

## 0.3.0 Dev 24 · 2026-12-05

- 聚焦时按当前分栏的屏幕边界收起 Mac 窗口，保留标签栏并隐藏同组其余标签。退出恢复窗口和分屏。

## 0.3.0 Dev 23 · 2026-12-05

- 原生 AGY 共用一条发送提示时，按每条消息前的三角符号读取队列。

## 0.3.0 Dev 22 · 2026-12-05

- AGY 终端的排队消息与 Studio 发出的消息按顺序合并，终端接收后移除待发送行。

## 0.3.0 Dev 20 · 2026-12-05

- 标签栏可聚焦当前标签，临时收起其余分屏、面板和 Mac 窗口按钮；AGY 活动未附时间时由 Studio 补计时。

## 0.3.0 Dev 19 · 2026-12-05

- 短分隔线仅显示在相邻的两个未选中标签之间。

## 0.3.0 Dev 18 · 2026-12-05

- Working 总用时后显示 AGY 原生前台活动，使用与 thinking 相同的间隔点。短竖线中心对齐两枚标签的交界。

## 0.3.0 Dev 17 · 2026-12-05

- 将忽略错误按钮接到错误末行，避免行内按钮吞掉错误后的间距。

## 0.3.0 Dev 16 · 2026-12-05

- 调淡会话文件投放遮罩，在中央提示前显示投放图标，并以独立底色隔开下方正文。

## 0.3.0 Dev 15 · 2026-12-05

- 为终端会话中的独立错误补齐段间空行，保留错误正文和编号的连续排版。

## 0.3.0 Dev 14 · 2026-12-05

- 拖动标签页时沿预览四周绘制主题线框，相邻标签的短竖线在切换选中状态后保持一致。

## 0.3.0 Dev 13 · 2026-12-05

- 将文件拖入会话时加深投放遮罩，浅色面板使用淡灰色遮罩。

## 0.3.0 Dev 12 · 2026-12-05

- 内嵌图片读取完成后更新原缩略图，引用模式按需读取；AGY 图形视图省去与附件重复的正文占位符。

## 0.3.0 Dev 11 · 2026-12-05

- AGY 历史读取保留用户消息的原生 media 附件和 MIME 类型，并刷新旧缓存。正文中对应的图片引用复用附件。

## 0.3.0 Dev 10 · 2026-12-05

- 原生终端可读时，其前台状态优先于数据库摘要。在独立 AGY 终端连续发送两条消息，第二条带图片路径，终端按顺序显示两个回复。

## 0.3.0 Dev 9 · 2026-12-05

- AGY 交互终端按提交顺序写入原标签页，编辑器不再用上一条发送请求锁住下一条输入。发送失败恢复草稿和附件。

## 0.3.0 Dev 8 · 2026-12-05

- AGY 优先读取同一会话的交互终端，识别输入框前的中断提示。历史后台任务单独存在时不再启动等待计时。

## 0.3.0 Dev 7 · 2026-12-05

- 文件类型图标和链接图标统一取主题蓝色，已访问链接的文字继续显示访问色。

## 0.3.0 Dev 6 · 2026-12-04

- 终端按授权面板的实际高度分配对话区，面板内容变化或移除时重新按整行排版。

## 0.3.0 Dev 5 · 2026-12-04

- 已中断的回合按最后一条工具预览的实际行数排版，运行中的预览继续预留五行。

## 0.3.0 Dev 4 · 2026-12-04

- 中文更新日期采用定宽数字格式。会话筛选菜单复用当前会话已准备好的历史；首次计算期间只显示分类名称。

## 0.3.0 Dev 3 · 2026-12-04

- 版本日期按文字右端对齐，带时分和只有日期的记录共用同一右边界。

## 0.3.0 Dev 2 · 2026-12-04

- 移除历史版本折叠入口，恢复连续的版本列表。

## 0.3.0 Dev 1 · 2026-12-04

- 更新页的版本标题保留单个日期，历史按需展开。终端提问沿用主题蓝和正文字符格，折叠工具组统一按命令数显示。

## 0.2.9 · 2026-12-04

- 正式版说明按最终交付的功能撰写，已发布系列的逐次开发记录保留在开发日志。终端提问使用与正文相同的字符宽度和 ANSI 渲染入口，图形视图保留语义列表。
- 将 0.2.9 Dev 1–59 汇入正式版。历史与搜索、消息筛选、共享草稿、附件及标签恢复的实现与实测记录保留在各开发版条目中。
- 发布管线支持指定下一条开发线。本次正式发布成功后自动进入 0.3.0 Dev 1。

## 0.2.9 Dev 59 · 2026-12-04

- 修复浅色终端链接外层的下划线覆盖图标。实际运行终端页面，在文件和网页链接上核对图标、文字与外层链接的计算样式。

## 0.2.9 Dev 58 · 2026-12-04

- 提问行与标记的 Codex 提示行共用横向边距和纵向内边距。无窗口运行终端页面，测得红框左右到终端边缘均为 0px，上下各留一行。点击切换已读后行高相同。

## 0.2.9 Dev 57 · 2026-12-04

- 终端和图形会话的 Agent 图片附件在编号后显示 Markdown 标题、替代文字或文件名。用实际截图路径运行两个渲染器，核对了三种标题来源以及普通链接的输出。

## 0.2.9 Dev 56 · 2026-12-04

- Agent 回复里的 Markdown 图片复用用户消息的编号附件及预览入口。默认渲染附件标记时无需读取本地图片。用两张实际截图的路径通过命令行运行终端与图形会话的 Markdown 渲染器，两者均按顺序生成两个附件，并保留单独的原图链接。仅链接和隐藏模式也已核对。

## 0.2.9 Dev 55 · 2026-12-04

- 先前内嵌图统一限高 16em，1280 × 9395 的纵向逐帧图在终端里仅宽约 22 个 CSS 像素。终端与图形视图现在按可用宽度展示长图顶部，最大宽度 640px；只有实际裁切时显示「查看完整图片」。终端预览补齐正文的两格缩进。已在隔离桌面窗口打开原会话，实测预览宽 640px，点击后在文件标签打开完整的原图。

## 0.2.9 Dev 54 · 2026-12-04

- 终端和图形会话区分 Markdown 图片与普通引用。复用文件预览的本地读取路径，图片在接近视口时加载；在 WebKit 固定行高的终端中为图片独立占位。真实会话内两种视图均成功解码原宽 1280 像素的图片。「图片」菜单兼容旧布尔设置，新增跟随Agent、仅显示链接和隐藏。打开文件后实测图标与文字颜色相同。
- 将错误总数和未读数分开，以会话、设备和记录身份保存忽略状态。隔离桌面窗口载入原会话的四条明确失败记录，忽略一条后显示四条错误、三条未读，标签计数为三。
- macOS 在 WebKit 初始化之前安装菜单标题，并记住前次菜单排列与语言。页面就绪后用当前窗口的实际命令替换加载提示。

## 0.2.9 Dev 53 · 2026-12-04

- 会话中图片链接的 Seti 图标使用主题蓝色，终端和图形视图共用链接渲染逻辑。

## 0.2.9 Dev 52 · 2026-12-04

- 分开记录明确失败和未确认投递；兼容旧记录。桌面端载入原会话的六条记录后，错误筛选与标签均为 4，未确认筛选为 2；取回一条草稿后未确认降到 1，错误仍为 4。
- 移除图片、Markdown 文件图标的手绘覆盖。聊天链接使用与文件标签相同的 Seti 字形，终端以一个全宽字符预留两格，图标与下划线分别定位。桌面版核对了「434、435 原画对照」的实际图片链接。

## 0.2.9 Dev 51 · 2026-12-04

- 单独筛选错误时，未发送消息按时间插入可见轮次之间或末尾。以本机保存的六条失败记录复现了菜单有六条而正文为空的问题，修复后可逐一查看。
- Codex 标签红字统计会话错误与发送失败。未读提问独立计数；队列变化后，同一会话的标签和已打开的错误筛选同步刷新。
- 聊天文件链接图标使用独立的行内盒子定位 SVG。实测「回放采样记录」链接的图标与文字上下边缘相差一个屏幕像素。

## 0.2.9 Dev 50 · 2026-12-04

- 会话筛选直接响应点击，历史读取在菜单打开后进行。原生和网页多选菜单都在原位更新计数和零项样式，保留已经做出的选择；读取失败时仍可操作已有会话内容。

## 0.2.9 Dev 49 · 2026-12-04

- Codex 筛选预读逻辑会话的完整历史，按有效文件区间缓存压缩数据，首次选取筛选项时整体接入。提问索引从原始记录恢复，保留本机已读标记。
- TUI 和 GUI 将工具中断保留在所属调用上。整轮中断只跟随原轮次显示，不生成筛选项、不计入错误；修复加载历史时把数组下标传作中断时间的问题。
- 实际桌面验证中，长会话的 18 条提问在滚动前后数量相同，错误结果中没有中断提示。问号与正文标记对齐，成功和失败行去掉图标，工具输出行数和耗时去掉中点。

## 0.2.9 Dev 48 · 2026-12-04

- 会话文件链接复用文件标签的 TSU_FICON 图标与主题色。连续的子 Agent 调用按工具结果筛选后再合并。

## 0.2.9 Dev 47 · 2026-12-04

- 工具调用按成功和失败分别筛选。父项包含运行中和中断的调用；会话错误计数排除工具失败。原生和网页菜单同步显示父项的部分选中状态。

## 0.2.9 Dev 46 · 2026-12-04

- 提问的未读筛选更名为「未读消息」，沿用原筛选的存储键和每条提问的已读状态。错误仍按独立消息类型筛选。

## 0.2.9 Dev 45 · 2026-12-04

- 终端和图形视图共用有序选项列表。筛选出的提问卡片间按当前正文行高留白。

## 0.2.9 Dev 44 · 2026-12-04

- Codex 提问按当前日志及 history_base 的有效边界预载，优先读会话已有的 SQLite 投影，缺少投影的区间回读日志。按消息 ID 复用已读状态。
- 提问独立于回复计数。单看提问或未处理错误时，TUI 与 GUI 均跳过无关正文和自动翻页。实测长会话在滚动前已有 40 条，确认一条后未处理数为 39，提问总数仍为 40。

## 0.2.9 Dev 43 · 2026-12-04

- 消息筛选增加「未处理错误」。筛选和标签计数共享提问已读状态，历史索引同时保存正文。原生筛选菜单按消息类别和附加条件同步勾选。

## 0.2.9 Dev 42 · 2026-12-04

- 终端提问去掉非整行的垂直内边距，滚动仲裁写入位置时按当前标签的行高取整。实测 13 px 行高的提问从 46 px 变为 39 px。
- 从 Codex 记录发现提问并按会话及消息 ID 统计未读数。标签复用主题红色显示数字；多视图同步已读状态。
- 历史通知仅更新已挂载的旧轮次。分页加载时用投递时间定位未发送消息与跨会话来信，历史片段回放独立于本地待发送队列。
- 原生菜单的图标表补齐书签与旗帜映射。草稿图片将已解码的数据存入 IndexedDB，写入成功再公布附件引用。

## 0.2.9 Dev 41 · 2026-12-04

- 同一会话的输入区订阅共享草稿。文字、折叠粘贴和附件的变化一并通知各视图，恢复标签时优先采用最新草稿。草稿输入框的右键剪切和复制保留图片。
- Codex 的实时记录和历史记录将独立的浏览器完成标记归入对应 Computer 操作的结果区；原始工具输出保留。

## 0.2.9 Dev 40 · 2026-12-04

- 非阻塞提问共用消息标识的 1px 内收轮廓与主题红色；恢复蓝色标题。双向切换持久化已读状态，并同步其他窗口。
- 取消恢复标签页时给短对话添加的上方自动外边距。终端与图形会话使用同一套整数滚动优先级，协调行对齐、自动跟随、历史内容补入、阅读位置恢复及用户跳转。同一帧内低优先级操作不能覆盖更高优先级的决定。

## 0.2.9 Dev 39 · 2026-12-04

- Codex 非阻塞提问以内嵌消息显示，取消自由输入与提交控件。点击提问或用键盘确认后，红色提示恢复普通底色；已读状态按会话与提问 ID 存储。

## 0.2.9 Dev 38 · 2026-12-04

- TUI 选中即复制、消息复制与图片草稿支持携带附件，粘贴时可读取系统剪贴板的原始 HTML。使用真实会话跨标签复制截图与说明，核对粘贴后的图片尺寸和字节。
- 已送达的跨 Agent 消息按客户端投递标识对齐入队时间，将用户消息保留在原来的位置，回复和工具保留在执行时刻。
- 同组标签的原位落点使用左侧插入线。拖动预览复用原标签所在容器，保留连接器 SVG、尺寸和文本位置。
- 消息菜单沿右侧居中打开并避开屏幕边缘。图标和链接文字的下划线分别排版，文件链接菜单沿用系统「打开方式…」名称。

## 0.2.9 Dev 37 · 2026-12-04

- 图片预览以实际图片尺寸限定滚动区域，逐轴居中。macOS 区分触控板接触和惯性阶段，斜滑撞边后截断两个方向的余量。
- Studio 会话来信和收藏复用整条消息的闭合描边。Codex 队列恢复时从原始 UUIDv7 取入队时间，保持消息在对话中的位置。

- 更新内容采用 terminal-style-ui-web 的取整行高，避免标题、版本和分隔线的间距重叠累加。

- 单条消息的右键菜单可将 Markdown 引用追加到本会话输入框，支持排队消息和已发送消息。

## 0.2.9 Dev 36 · 2026-12-04

- macOS 窗口拖动首次跨格反馈一次，连续跨格时静默，停顿 180 毫秒后恢复。

- 会话与 Markdown 预览共用链接菜单。访达显示文件时按父目录查找已有标签，通过 Finder 的新建标签页命令定位文件。
- 正文密度下，排队消息占用末尾工具预览的空行。侧栏闲置会话显示灰点，目录图标与会话名称对齐。
- 图片缩放同时更新滚动范围与图片原点，鼠标下的像素在放大缩小时保持原位。

- 对话链接复用文件类型与网页 SVG，终端 Markdown 在换行前为图标留位。
- 搜过的关键词增量匹配时跳过全库候选查询。Electron 开发启动校验所有直接依赖。

## 0.2.9 Dev 35 · 2026-12-04

- 会话标签与正文共用文件路径投放目标，悬停切换标签，访达页跳过通用窗格高亮。macOS 系统文件拖动也向页面传递悬停位置。
- SQLite 按关键词、匹配选项和会话文件版本缓存最近 16 种搜索的数量与摘要。会话标题在查询时匹配。

## 0.2.9 Dev 34 · 2026-12-04

- 会话显示菜单共用 Goal 图标；Agents 全局漏斗合并已打开与后台活动会话并保留各连接器原筛选和折叠状态。标签右键保留向右拆分一级操作，其他方向放入子菜单；活动栏名称统一为 Apps。
- 文件工具栏通过桌面桥在默认应用中打开文件；macOS 原生实时整格缩放仅在跨格时触发 alignment 反馈，并限制触发频率。
- 已收藏、已标记可作为会话筛选条件。排队消息按自身标识收藏、标记、复制，送达后迁移关联。标记改为内描边。富文本剪贴板保留附件数据，另提供纯文本复制。
- Codex 历史保留异步问题和用户回答。GUI 支持直接回答当前阻塞问题；会话内输入组件与后台提醒的职责记在组件文档。
- 标签拖动保留图标和尺寸，对齐插入位置。更新页使用原生滚动、共享版本条目和文本换行，移除逐字格渲染与滚动后对齐。
- 搜索用缓冲流读取压缩 JSONL，索引异常时直接读取记录；区分记录读取与目录刷新、搜索进程错误。实际搜索恢复了 208 份 Codex 压缩记录。

## 0.2.9 Dev 33 · 2026-12-04

- 标题栏的新建标签页入口和菜单项暂时隐藏，保留第二个配置位置及已保存的用户偏好。
- 顶部更新按钮与 Claude 风格更新卡片使用同一个开发版标签，显示目标版本号。

## 0.2.9 Dev 32 · 2026-12-04

- 顶部和页内地址框只保留刷新，框外使用共用的后退、前进和外部打开按钮。原生导航状态按 WKWebView 回报的 back、forward 字段更新。实际在桌面 WKWebView 和 Chrome 内嵌网页中依次打开三个地址、退到起点、前进并改走另一页，均在对应的历史边界禁用按钮。
- 主侧栏重新展开时复用已有会话树，合并重复刷新，开关只刷新受影响的活动栏和布局按钮。macOS 独立窗口读取同一批 224 个 Codex 会话，列表有 96 个子元素。分别用安装版和新版点击活动栏按钮 9 次，点击处理耗时中位数从 13 ms 降至 1 ms，到下一次动画帧回调从 17 ms 降至 10 ms。
- 标题栏右键菜单把布局控件、加号和四格概览的现有 SVG 直接提供给原生菜单，已在 macOS 实际打开菜单并核对三项。

## 0.2.9 Dev 31 · 2026-12-04

- 正文密度按下一段可见正文收起尾部调用。独立 macOS 窗口跟读实际 Codex 会话，两次从 Running 到 Ran 的预览都保持 80 像素高，三行输出后显示 4.6s，五行输出显示「+ 2 lines · 4.1s」，随后正文到达，两次调用合并为摘要。
- 网页导航使用同一组按钮随地址栏移动，网页标签省略通用空闲灯。独立窗口中切换顶部地址栏、切走及返回网页，并在实际 WKWebView 中后退、前进，均回到相应地址。相邻未选中标签分隔线在 30 像素标签上实测为 15 像素，最后一个标签的右边框透明。

## 0.2.9 Dev 30 · 2026-12-04

- 在 macOS 独立实例复现了恢复后台会话时的底部空白。741 像素高的消息区中正文占 117 像素，滚动范围已为零。恢复会话以正文上方的自动间距吸收剩余空间，终端标签重新显示时也检查是否需要补读较早的记录。
- 实测同一条末行到输入框从约 641 像素降至 17 像素；较长会话恢复后仍定位在同一轮和相同的行内偏移。
- 终端回复的 Markdown 渲染保留图片目标，复用文件引用的预览和打开路径。在独立实例中解析本地图片引用并打开原图，预览和文件查看器读出相同尺寸。

## 0.2.9 Dev 29 · 2026-12-04

- 恢复工作区时在后台准备会话及文件首屏，连接器交付历史、文件异步读取完成后继续准备。终端会话保存阅读消息及行内偏移，分页以最新消息为起点。
- 会话打开时记录时间，交互发生时写入布局，更新前刷新快照。搜索命中的前文由 CSS 在当前宽度内截断，侧栏重新展开不再延迟重建结果。
- macOS 独立实例实测了更新内容在前台时后台恢复两个 Codex 验证会话及 README，文件切换复用原节点。验证了终端和图形视图、交互前后的状态点，以及搜索侧栏再次展开时两项命中的位置。未在用户工作窗口执行安装重启。

## 0.2.9 Dev 28 · 2026-12-04

- 标签和 Agents 树区分仅打开的闲置会话与本次打开后已有活动的会话，前者使用浅白点并保留相对时间。

- TUI 与 GUI 的消息右键按点击位置选中一条消息，复制和收藏使用该条原文，标记保存对应消息位置。右键松开不触发拖选复制。macOS 桌面版实际操作了两种视图的收藏和标记，并从原生菜单复制回复。打开历史验证会话时侧栏显示「8天前」，在会话执行本地命令后白灯转绿。

## 0.2.9 Dev 27 · 2026-12-04

- 修复最近访问子菜单引用已移除的历史容量常量导致整份原生菜单未注册的问题。文件和 Agent 按类别各取最近 15 个不同地址。

## 0.2.9 Dev 26 · 2026-12-04

- 本机试用 HTML 源码工具栏的页面预览图标。

## 0.2.9 Dev 25 · 2026-12-04

- 本机试用：水平翻转活动栏插头图标。

## 0.2.9 Dev 24 · 2026-12-04

- 主活动栏的四枚 SVG 使用统一的 24 格画布与线宽，连接器使用斜插头，应用使用四宫格。本次仅供本机试用。

## 0.2.9 Dev 23 · 2026-12-04

- 首次账户同步可更新在读取期间刚打开的会话。设置页与会话内的默认密度使用同一写入路径。
- 授权面板显示快捷键，清理已切走的会话视图与过期焦点。部署重试也校验服务端源码变更。

## 0.2.9 Dev 22 · 2026-12-04

- 开发版安装、构建、待更新与部署入口复用版本分配器。编号、日期与更新说明随同一份清单生成。
- 新会话默认密度接入账户同步，单会话选择保留在该设备。Codex 授权面板随等待状态显示在输入区上方。
- 分屏布局两侧共享舍入后的边界；隐藏会话保持布局，但不绘制。第二级密度保留命令分组的消息边界；实机从读图记录打开了 1092 × 956 原图。
- 搜索标题先于正文返回，正文按文件版本增量索引。

## 0.2.9 Dev 21 · 2026-12-04

- macOS 的会话筛选器使用非模态子面板承载原生筛选行，勾选状态和当前高亮独立。实机移动经过四行并逐次截图，每帧只有当前行带蓝底，移入正文后蓝底清空。连续切换两个类别、对正文向上和向下滚动时，始终是同一个筛选面板，WebKit 收到了三个滚轮事件。

## 0.2.9 Dev 20 · 2026-12-04

- 消息分类只统计可显示的思考正文。清理筛选后的空轮次和孤立日期标题，虚拟滚动按实际行数定位。在同一个有历史记录的 Codex 会话中，只显示回复时空轮次的占用从 780 像素降至 0。macOS 筛选复用原生菜单桥接，在同一个菜单窗口内连续改变两个选项后，正文仅显示回复。
- 全部 Agent 搜索接入连接器历史文件；在没有打开对应标签页时搜到了既有 Codex 会话。迁移旧版同一应用来源的访问记录并保留原始访问时间。
- 服务状态页与标签共用健康状态，展开行沿用悬停底色。统一搜索框字号，调整侧栏悬停与置顶项缩进，收紧服务状态和会话更多按钮的留白。连接器默认组支持折叠，启用状态菜单简化，Agent 列表保留自动刷新。
- 历史菜单首项根据焦点切换显示和隐藏。更新说明使用带时分的日期，缺失时分显示占位符。

## 0.2.9 Dev 19 · 2026-12-04

- 顶部更新提示跟随最新可用版本，点击时重新核对目标。更新说明标签的浅色圆点在同组切换后清除。
- 对齐更新说明标题、版本与日期列。会话筛选支持连续勾选。历史列表中的会话地址去掉末尾的斜杠。

## 0.2.9 Dev 18 · 2026-12-03

- 源码查看和编辑共用 CodeMirror 当前行号标记。保留查看模式的多行选区标记，修正面包屑基础文字色覆盖活动行号的问题。在 macOS 工作台依次点选查看模式第 4、9 行和编辑模式第 6、11 行，四次均只有对应光标行使用前景色。
- 更新内容与历史记录共用工作台大标题，历史记录页省去活动状态点。更新说明的日期排入独立的右侧列，同日显示构建时分。跨版本更新时以一个带日期的分界标明此次新增的范围，历史条目之间保留普通细线。

## 0.2.9 Dev 17 · 2026-12-03

- 历史记录应用接入文件和会话访问记录，文件菜单分别提供最近文件和最近 Agent。macOS 文件菜单中重开了实际文件；在更新日志内打开本地文件后，链接呈已访问色，历史记录中可以再次打开它。
- 公开版保留三段版本号，开发版在下一个目标版本内连续编号。按已经分发的构建回填 0.2.9 Dev 1–17；Dev 14 有构建记录但缺少独立说明。验证了开发序号独立递增、发布后切换下一目标版本，以及公开发布重试。自动打开的更新说明标签显示版本和浅灰色状态点。
- 标签预览贴合实际标签边缘，置顶标签的名称紧贴预览。macOS 窗口中核对了顶部与底部标签的位置。

## 0.2.9 Dev 16 · 2026-12-03

- 增加会话消息分类筛选、数量和失败投递取消操作。调整历史命令密度、Computer 操作标题、更新说明、Goal 耗时与辅助侧栏去重。
- 修复侧栏会话拖入标签栏、右侧标签分隔、活动栏边框与悬停、设备菜单、服务状态和活动监视器的列对齐。调整搜索范围选择器、连接器名称和新建标签入口，优化大文件跳转显示。完整中英文条目见公开更新说明。

## 0.2.9 Dev 15 · 2026-12-03（macOS 本机更新）

- 代码行号与面包屑共用字体、字号和次要文字色。真实窗口中两者的计算样式一致。横向滚动轨道以行号栏实测宽度为起点。
- 快速跳转时暂缓重算缩略图的全篇高亮。macOS 为源码中的符号指定后备字体，只对未分配码位使用 LastResort。相同源码的十次跳转，最慢一次从 452 ms 降至 54 ms。实际拖动滑块往返后到达第 10692 行。
- 视口调整宽度时复用会话节点，原生窗口只对改变的轴做整格对齐。实测往返调宽时输入区的纵坐标和高度稳定。

## 0.2.9 Dev 13 · 2026-12-02（Codex 状态）

- 接收当前轮次的重试和上下文压缩通知，Windows 通过 PATH 中的 SQLite 读取自动压缩日志。实机通过 Git Bash 读到了已有压缩记录。尚未观察到新版窗口在真实服务拥塞期间的状态切换。

## 0.2.9 Dev 12 · 2026-12-02（Windows 窗口调整）

- 使用 Windows 的原生尺寸调整循环，退出循环后才向终端整格取整。拖动时合并位置与尺寸保存，避免每次移动都同步读写窗口状态文件。
- 在隔离 Windows 桌面实际启动发行包中的程序，四边和四角分别返回了对应的原生边界，调用系统尺寸调整命令后八个方向均能改变窗口矩形。隔离桌面没有物理指针输入，仅投递鼠标移动消息无法还原实际斜拖，持续手动拖动的体验仍待验证。

## 0.2.9 Dev 11 · 2026-12-02（Windows 窗口快捷键）

- 重新载入使用键盘事件的原始修饰键，兼容桌面桥按焦点将 Ctrl 映射到 Command 的行为。独立 Windows 客户端在 Finder 打开系统目录后分别按 Ctrl+R 和 F5，两次页面均重新载入并恢复到原目录。实际右键标签页选择“复制到新窗口”后，窗口数从一变为二。

## 0.2.9 Dev 10 · 2026-12-02（Windows 更新失败提示）

- 在 Windows PowerShell 复现“重启以更新”命令的语法错误，旧命令退出码为 1，标准错误是一整段 CLIXML。将卸载程序路径计算与安装状态判断分开。
- 更新助手只向界面传回异常消息，以 UTF-8 编码传输。修复后的独立 Windows 客户端点击“重启以更新”能执行到安装状态检查，对独立副本只显示一行原因；用户正在运行的正式安装实例未退出。

## 0.2.9 Dev 9 · 2026-12-02（Windows 文件、交互与更新）

- Finder 统一解析 Windows 盘符、反斜杠和旧标签页路径，从系统取得收藏目录。用发行包中的程序实际打开主目录、桌面、文稿、下载和 Program Files，进入“此电脑”后双击 C 盘能列出根目录。文件页的定位操作改用原生文件管理器。
- 实机将已有文件和目录一起拖到会话输入框，输入框收到了两条路径，分屏数量保持为一。在运行中的命令行点击展开和收起，计时刷新后展开状态仍然有效。
- Windows 控件悬停提示使用工作台等宽字体配置。在独立窗口中核对了实际显示的提示字体。
- 修正更新包临时文件未就位的问题。后台完成下载、组装和校验后才显示重启入口，手动重启与下次正常退出使用不同的重开策略。实测就绪时安装包与清单摘要一致。正式安装实例的退出安装与自动重开尚未进行端到端验证。

## 0.2.9 Dev 8 · 2026-12-02（Windows 更新、窗口边缘与引用）

- 工作台在后台下载并校验 Windows 更新，在同一面板显示检查、下载、校验、就绪及失败状态。安装仍由用户选择退出时执行。
- Windows 原生拖动结束后只对齐选中的轴。独立桌面中的实际 Studio 窗口分别从左、左上、上、右、下、右下调整尺寸，对边保持原位，结束时和随后读取的窗口边界一致。
- 实际会话向上滚动时，回到底部占据底部遮罩的同一整行；点击可返回末尾。项目 README 中的相对引用悬停显示 LICENSE 的路径，点击在文件页打开。兼容 Windows 盘符与反斜杠引用。

## 0.2.9 Dev 7 · 2026-12-02（Windows 终端显示）

- 在 Windows 工作台打开实际 Codex 回复的三列表格，原来不同内容行的右边线相差约 0.28 CSS 像素。按浏览器布局单位量化格宽后，13 行的四条边线坐标逐列完全相同。
- Windows 共享守护进程的两个独立客户端对同一轮对话分别发送和订阅。0.2.8.7 实机工作台显示了 26 个不同长度的部分回复，随后显示完整回复并恢复空闲。前台工具选择包含当前轮次尚在执行的其它分组。
- Windows 使用 Teyvat 的五字形往返序列。复制提示沿用 Claude Code 原生剪贴板路径的 2000 毫秒。实机选中文字后提示显示约 2002 毫秒。悬停布局按钮显示工作台字体的说明，向上滚动后回到底部按钮下缘与对话区下缘重合。

## 0.2.9 Dev 6 · 2026-12-02（Windows 原生与工作台）

- Windows 窗口接收活动面板测得的字宽、行高及界面占用空间，原生调整边界时按整格吸附。独立 Windows 客户端实测内容区为 101 列、37 行，切换边栏前后回到底部按钮均居中。
- 设备详情使用响应式布局，收藏卡片与详情显示设备。Windows 实机打开设备详情并检查布局。
- 隐藏完成且无输出的 TaskOutput，简化 JavaScript 命令标题。远程 Windows 会话通过主机连接查询 Codex，跨设备实时状态仍待配对实测。

## 0.2.9 Dev 5 · 2026-12-02（Windows 原生与界面更新）

- Windows 通过 Codex 的本机代理连接共享服务。实机两个客户端向同一活动轮次发送消息，追加请求返回原轮次 ID。外部历史查询不再覆盖正在跟踪的中断状态。
- Windows PowerShell 中右键粘贴和 Ctrl+V 各执行一次回显命令。资源栏实机核对已用内存、总容量与启动盘剩余容量。

## 0.2.9 Dev 4 · 2026-12-02（界面更新）

- Windows 工作台读取系统 GPU 引擎计数器。同一物理引擎的不同进程用量相加，底栏显示最繁忙引擎的百分比。仅在需要数据时采样，隐藏窗口后停止。
- 在 Windows 11 的 0.2.8 独立客户端打开更新后的工作台，底栏连续读取到 GPU 4%、4%、5%，同时显示 CPU、内存和系统盘空间。

## 0.2.9 Dev 3 · 2026-12-02（界面更新）

- 会话正文省去通用中断行。重新打开含命令和后续用户消息的实际会话，从渲染文本确认两者均可见，独立中断标签数量为零。
- 在独立 Codex 会话触发计算器工具授权，工作台通过控制连接读取实际请求。拒绝后，服务端记录 Cancel，工作台清除等待状态。会话和长期授权选项仅使用该请求声明的范围，提交时重新匹配请求内容。
- Windows 旧版的手动检查会在后台请求结束前返回旧状态。工作台现直接等待当前登录会话的 Windows 清单。通过 Windows 0.2.8 的独立运行副本，从管理菜单找到 0.2.8.1，下载分片并验证完整文件，实机显示退出时应用更新的选项。验证未对运行中的正式安装执行替换。

## 0.2.9 Dev 2 · 2026-12-02（界面更新）

- 保留 Codex 活动线程报告的授权和输入等待标志，把状态及确认入口接入会话界面。无底部终端面板的布局也会在新终端标签中执行指定的恢复命令。
- 用独立 Codex 会话触发计算器访问请求，在 macOS 工作台看见 Waiting for approval，点击后在 Studio 内看到 Codex 原生四项选择。在该验证会话取消请求后，服务端清除了等待标志，工作台移除了确认入口。

## 0.2.9 Dev 1 · 2026-12-02（Windows 工作台）

- Windows 原生窗口按钮并入工作台顶栏。五个布局按钮使用系统按钮左侧的可用区域。底栏从本机读取 CPU 使用率、内存占用和系统盘剩余空间。
- 在 Windows 11 x64 的独立窗口实际切换主侧栏和状态栏。在宽 1024 个逻辑像素的窗口里，布局按钮组右缘距系统按钮区 6 像素。通过 Chromium 核对实际绘制字形的字体，英文界面使用 Segoe UI Variable，中文使用 Microsoft YaHei UI，等宽数字使用 Cascadia Mono。

## 0.2.8 · 2026-12-02（桌面发行版，Mac 构建 332）

- Windows 首次提供当前用户安装的 x64 NSIS 包，复用 Electron 工作台。Windows 原生桥处理盘符、PowerShell、ConPTY 和本机文件。Codex 通过本机 CLI 的 app-server 标准输入输出通信。
- 官网将安装包分片存储，按登录会话提供完整的 EXE 下载，应用从同一来源检查新版。使用独立的本地 Worker 登录后实际下载 119254315 字节，核对了 SHA-256。匿名请求返回 401。
- Windows、Apple Silicon、Intel、Linux x64 和 ARM64 打包使用同一份 0.2.8 工作台。核对了打包的 202 个界面资源。在 Apple Silicon 直接运行、在 Rosetta 下运行 Intel 构建，打开设置、更新内容和文件浏览器并切换工作台样式。Apple Silicon 的首次切换记录到一条 WebKit ResizeObserver 布局通知，四种样式均成功切换，第二次运行未出现该通知。
- 在 Windows 11 x64 运行正式安装程序，退出码为 0。在已安装的应用内读取随包 version.json，通过 ConPTY 向 PowerShell 输入算式，得到 9464。在独立开发登录的工作台内点击新建终端，键入另一条算式，屏幕显示 10612；文件标签页显示 0.2.8 / build 574。正式服务的登录页已打开，未使用真实账号完成 GitHub 授权。工作台识别四个已安装 CLI，通过 Codex 的 model/list 读到十个模型。安装程序未签名。
- 在 Ubuntu 22.04 的 WSLg 中运行正式 Linux x86_64 AppImage，打开文件标签读取版本，通过工作台新建终端并执行 printf。ARM64 Linux 包核对了可执行文件和 PTY 的架构、界面内容与分片校验和，未在 ARM64 Linux 上启动。

## 0.2.7.13 · 2026-12-02（界面更新）

- Codex 取消工具时会返回一条中断回执。连接器原先把它当成成功输出，正文又显示一条轮次中断提示。现在识别工具的中断状态，在调用标题旁显示耗时。正文筛选里折叠的命令历史紧邻这条工具记录，下一条提问沿用自己的内边距。
- 在独立 Codex 会话中，中途取消第一轮 JavaScript 调用，第二轮正常输出与取消回执相同的文字。通过 Studio 的终端和图形视图展开、收起工具，核对首轮只显示一次中断，次轮保留原始输出。切到最终回复筛选后，隐藏工具的首轮仍有中断提示。
- 另在同一轮先运行输出文本的命令，再中断 sleep。实点正文里的命令历史，确认前一条的成功输出和后一条的中断耗时都能查看。只有服务端历史可用时，若服务端把工具记作失败并给出退出码，Studio 保留工具的失败状态，单独显示轮次中断。

## 0.2.7.12 · 2026-12-02（界面更新）

- Goal 弹层沿用 Working 的主题色绘制 active，状态和计时之间保留一个空格。在独立会话中创建目标并点击 Goal，分别检查了浅色和深色主题下的橙色状态和灰色时长。
- 终端和图形视图原先在展开 JavaScript 调用时同时显示摘要和源码。现在折叠时显示高亮摘要，展开后依次显示操作名、带行号的源码和输出。实点同一条调用展开、收起，并在 660 像素宽的窗口核对了长行折返后的缩进。
- 普通视图和会话筛选原先各自绘制中断提示，筛选后还会套用工具输出的折线与红色。现在两处共用一行灰色提示。用 Codex 创建并主动中断一轮对话，在 Studio 切换完整视图、正文和最终回复，三处均显示「已中断」。

## 0.2.7.11 · 2026-12-02（界面更新）

- JavaScript 工具的单行命令摘要原先直接输出纯文本，展开的代码已有语法着色。两种界面现在都使用已有的 JavaScript 高亮，截断仍按可见内容处理。在真实 Codex 会话展开并收起同一条命令，确认两种界面的摘要都有四种主题色。
- 从父会话的筛选视图中打开子 Agent 时，以外层父窗格作为分屏起点。实测从第二个筛选视图连续点击同一条 Spawn，分组总数从一个增加至两个，二次点击复用同一子窗格。

## 0.2.7.10 · 2026-12-02（Mac 构建 331）

- 标签预览正文和置顶标签的名称是两个独立元素。原生播放器过去只避让第一个浮层。现在由 AppKit 容器统一处理与原生画面重叠的所有矩形及其点击范围。旧客户端通过现有的本地媒体流播放视频。
- 在播放本地 MP4 时悬停另一个置顶标签，检查了 331 独立窗口的合成画面。视频范围内的预览正文和底部名称都可读，移开后原位恢复播放画面。326 和 331 都能在悬停期间连续播放并跳至第 8 秒；从文档悬停后台视频标签可读取视频帧，文档保持选中。
- 子 Agent 从父会话右侧打开。分别操作了 Codex 的终端正文、图形正文和右栏，二次点击复用原窗格，另一子会话也在同一右侧分组打开。活动栏的 Agents 按钮改用源码视图的代码图标，实点可以收起再展开侧栏。
- 清理许可证、界面示例、构建路径、Linux 维护者信息及下载包。私有站点的账号白名单和管理权限从部署配置读取。本地 Worker 实测验证了名单内账号能下载，名单外的已登录账号与匿名请求均收到 401。已核对本地分发目录的六个 macOS 包和四个 Linux 包；公开仓库旧历史和线上附件的替换仍待确认。

## 0.2.7.9 · 2026-12-02（界面更新）

- Markdown 文件预览此前只画出了链接文字的下划线。现在保留可点击的链接，按当前文档所在目录解析本地目标，并与会话正文共用文件打开逻辑和虚线样式。
- 在独立的 macOS Studio 窗口打开一份现有 README，逐一点击两份 JSON、一个二进制文件、一个目录和一份 PNG 图表。文件均打开到相应标签，目录进入文件浏览器，图表解码为 1717 × 685。外部论文链接按设置打开到内置浏览器并保留页码。
- 打开本地 MP4 复现了路径提示被 AVPlayerView 盖住的问题。原生视频从 y=86 开始，位于 y=88 的路径提示与播放器重叠。现在原生视图按提示的实际范围留出显示区域。悬停期间播放时间从 5.00 秒前进到 5.36 秒，移开后恢复完整画面，播放器尺寸保持一致。

## 0.2.7.8 · 2026-12-02（界面更新）

- Codex 的连续 Spawn 共用一行标题和相同的模型参数。每个子会话保留自己的名字、图标和创建记录锚点。连续的 wait_agent 和 list_agents 按时间顺序归入另一组，保留等待超时、运行状态计数和中止信息。展开可检查原始参数和结果。
- 在独立 Studio 窗口中打开截图对应的历史记录，核对 dots3、voice3、read3 在 TUI 合成一组，点击 voice3 打开对应子线程。GUI 中点击该子会话的分叉标记，跳回父会话并定位到组内的 voice3 行。
- 在 TUI 将截图里的三次状态查询展开并收起。三行依次显示等待超时、两个 Agent 运行中和调用在执行前中止，展开后可读到 10000 毫秒的等待参数和原始名单。

## 0.2.7.7 · 2026-12-02（Mac 构建 330）

- Codex 的子线程可以在自己的 JSONL 开头保存父线程上下文。读取子会话时依据该线程的 `subagent_history_start_ordinal` 定位分叉点，正文和向前翻页使用同一边界。
- 旧版实测在 motion_scout 标签内向上滚动一次，回合数从 1 增至 5，并出现父会话的用户问题。核对本机 29 份未压缩子会话，原生分界处均是该子线程自己的设置事件。压缩记录使用 Codex 自身的按线程分页接口。
- 正文和右栏复用 Claude Code 的图标区分继承父上下文与独立启动的任务。子会话在自己的第一条记录前标出分叉点、来源和时间。实机操作 motion_scout 顶部的父会话名，返回已打开的「哈喽gpt」标签并定位到展开分组里的对应 Spawn。独立启动的 inspect_cris 在右栏显示空心圆。

## 0.2.7.6 · 2026-12-02（Mac 构建 329）

- Codex 正文与右侧「子 Agent」通过原生子线程 ID 打开会话。创建工具的详情可以独立展开，父会话保留在原标签。
- 右栏从父子线程索引补齐尚未滚动到的历史记录，并批量读取子线程的最近回合。实测打开「哈喽gpt」时正文只载入一个回合，右栏已列出全部 13 个直属子会话。在右栏分别打开 motion_scout、design_scout 和 oddments 后，三个标签的 ID 与 Codex 记录一致。图形视图中用 Enter 打开 motion_scout，再从父会话点击同名入口，复用了已打开的标签。此次验证只核对了跳转目标，继承上下文的显示问题记录于 0.2.7.7。

## 0.2.7.5 · 2026-12-02（Mac 构建 328）

- 首次启用 Codex 连接器为当前用户安装消息工具及技能。Google Antigravity 的 ACP 会话使用同一 Python 解释器启动包内 MCP 服务，并带上真实会话地址。
- 桌面程序通过原生接口查找随包工具。自动选择界面来源时比较网站和安装包的构建号。
- Codex 创建子 Agent 时按可读记录显示任务名及提示词。创建回执和任务执行结果分别处理。
- Codex goal 自动续跑时为新回合绑定正文和状态。11:33:18 的完成事件与下一个回合的开始只隔 29 毫秒，旧界面把 11:40 的工具输出接到了此前的完成记录下方。
- 12 月 2 日 11:40:44 原服务进程退出，11:40:49 替代进程已处理请求。11:42:38 定时更新器选择 0.173.0，11:43:38 强制停止旧进程，11:43:39 确认新进程就绪。首次退出原因尚无可靠记录。新界面按具体回合核对状态，实机同窗验证了运行、中断和正常完成的标签颜色与底栏文字。
- 文件修改记录使用 Codex 的 FileChange 事件还原脚本变量展开后的路径。实际点击原会话中的 changelog.js 链接，编辑器面包屑显示对应仓库文件的完整路径。独立用户目录从 Git 归档安装消息技能与命令，实际运行会话列表成功。

## 0.2.7.4 · 2026-12-02（本机界面更新）

- HTML 工具栏的切换按钮跟随视图更新。网页上显示 `</>` 和「查看源码」，源码上显示文档放大镜和「预览网页」。

## 0.2.7.3 · 2026-12-02（本机界面更新）

- HTML 标签页在编辑按钮旁使用 VS Code Codicons 的 `open-preview` 图标。Finder 中的按钮沿用侧栏预览图标。

## 0.2.7.2 · 2026-12-02（本机界面更新）

- 会话目标移入状态栏右侧，和 Tasks 共用向上展开的浮层。Working 下方收去原有的目标全文行。没有待办的会话也可单独显示 Goal。

## 0.2.7.1 · 2026-12-02（Mac 构建 327）

- 本机 HTML 文件使用独立的 WebKit 视图打开，允许读取同目录的页面资源。编辑旁的切换按钮复用 Finder 的预览图标。实际打开 `anthropic-art/index.html`、切换源码和预览后，画廊显示 1215 个条目；打开 HandBird 详情加载了相对路径的 SVG 和用于生成保存链接的脚本。
- 修正会话选区在缩放和布局变化时的坐标。用实际 AGY 报告跨 11 行拖选了 560 个字符，首尾水平方向的偏差小于 0.01 个 CSS 像素，垂直偏差为零。
- `studio-session` 随本机 Codex 连接器安装，可按名称或地址投递到 Codex、AGY 原会话。已在独立的真实 Codex 和 AGY 会话中收到两端回复。
- `followup_task` 与 `send_message` 的收件方和摘要可以展开。当前 Codex 将这批实际调用的消息正文保存在加密字段中。展开时显示可用的记录和状态。

## 0.2.6.5 · 2026-12-01

- 移入或聚焦弹出按钮时预载小窗页面，15 秒后释放未使用的页面。小窗完成回放并显示后再移走原标签。置顶图钉保留实心主题色，移除选中背景。

- 共用三横线控件，通过对应 socket 和 session ID 切换 tmux 的 status 选项并恢复原行数。Working 标签灯改用与 TUI 相同的 #d77757。

- 在正式 Apple 芯片构建内实际点击三横线：一个会话由 2 行切到 off，再恢复 2 行，另一会话始终为 on。预载后的单次弹出完成耗时 68 ms，放回成功。

## 0.2.6.4 · 2026-12-01

- 首开终端小窗在来源屏幕可用区右上角留 14 点边距，后续打开从偏好设置恢复上次位置及大小，并约束在可用屏幕内。
- 放回位于图钉左侧。两个按钮沿用分屏工具栏的细线宽度，图钉始终朝下，置顶时填充图形并持续显示选中底色。
- 开发流程改为按改动验证。回归命令空参只列出用例，显式传入用例名或 --all 才运行。

## 0.2.6.3 · 2026-12-01

- 将分屏终端的标签生成函数用于小窗，直接加载 Studio 标签和工具栏的样式。置顶和放回由小窗转发给原生窗口。
- 组标签与 iTerm 布局都在生成标签时过滤已移出的终端。仅在小窗隐藏 xterm 的滚动条，保留滚动输入。

## 0.2.6.2 · 2026-12-01

- 终端弹出为 320 × 320 点的可调整窗口。整宽标签可拖动，右侧为置顶和放回。原分屏隐藏移出标签并暂停尺寸适配。
- 小窗打开时接收来源窗口的配色，随后监听 Studio 配色变化，同步更新终端与标签。
- Studio 根据前台 tmux 客户端的 PID、socket 和 session ID，将对应会话的状态栏设在顶部。

- 实测独立 macOS 窗口为 320 × 320 点，仅有置顶与放回按钮。深浅主题切换后，小窗通过 OSC 11 分别返回 #1e1e1e、#ffffff。使用空配置启动的独立 tmux 会话自动将状态栏移到第一行，放回后原终端恢复选中。

## 0.2.6.1 · 2026-12-01

- 终端小窗使用原窗口持有的 PTY 收发数据，回放完成后才转发键盘输入，放回时恢复分屏尺寸。
- 侧栏在顶部和原分组渲染同一会话，沿用同一份置顶记录。压缩上下文状态进入标签灯缓存，并随明暗主题使用底栏的配色。
- 独立终端根据前台 tmux 客户端 PID 记录服务 socket、会话名和只读标志。原生 PTY 不存在时使用记录重新 attach。

## 0.2.5.7 · 2026-11-29

- 修复 0.2.5.6 的组级导航占位回归。快速切换与完整刷新曾对同一行使用不同的显示规则。导航现由各面板持有，标签只刷新自己，不再遍历同组会话来计算占位。
- 在 macOS 窗口连续切换视频和欢迎页 24 次，分别在切换调用结束、动画帧和 140 ms 后检查位置。标签栏底部均为 62，欢迎页从 62 开始，视频文件页的导航占 22，内容从 84 开始。

## 0.2.5.6 · 2026-11-29

- 视频按 AVPlayerItem 的 presentationSize 布局，预览在播放器当前位置按媒体变换取帧。将视频和原生文档快照放回标签页布局中的原位置，悬停遮挡只裁剪原生视图的交叠区域。使用 595_BV1Hy4M6bEcK/video.mp4 在 15 秒处查看前后台标签预览，竖屏预览为 191.25 × 340。另打开本地 PDF 核对文档预览。
- 有路径导航的标签占用组内固定的导航行。相邻欢迎页隐藏导航文本。文件页和欢迎页来回切换四次，内容区顶部均为 84 CSS 像素。完整路径提示在下方有空间时避开标签栏。
- TUI 与 GUI 从 MCP 调用参数读取操作标题；向前载入历史时，分组展开状态跟随实际所属回合。
- 排查录屏弹窗：同一时刻的 Codex 调用与系统隐私日志确认，13:08:16 另一个会话执行了 screencapture -x -l 截取 TTS 窗口，系统归因于 Studio。系统中已有允许记录，但其签名要求与当前 App 不匹配。媒体预览只读本地媒体与 WKWebView，未更改系统授权。

## 0.2.5.5 · 2026-11-29

- TUI、GUI 与 Claude 风格的新会话输入框优先处理文本剪贴板表示。右键可按纯文本或 Markdown 插入，Mac 从本机剪贴板读取 HTML 或 RTF，远程网页从浏览器读取。
- 在浏览器中实际粘贴同时提供 PNG、HTML 与纯文本的选区，检查正文与附件数量，另验证单独 PNG 附件及 TUI 多行粘贴折叠。

## 0.2.5.4 · 2026-11-29

- TUI 与 GUI 将 AGY 的 /rename 交给 UpdateConversationAnnotations，合并更新标题，并刷新会话列表和标签。在已有验证会话中实际提交带空格的中文标题，检查原生注释文件，并恢复原名。

## 0.2.5.3 · 2026-11-29

- Mac 点更新后，现场采样显示主线程停在 AppKit 等待 terminateLater 的嵌套事件循环。退出保存的 600 ms 超时改由模态运行循环驱动。独立 Studio 从页面调用原生 app.quit 后正常退出。常规位置启动的 App 原地更新。
- Codex 发送遇到明确的 draining 拒绝时，在原发送序列内退避等待最多约三分钟。超时等不确定响应不自动重发。在独立窗口载入本机三条真实失败记录，逐条保留重试，未出现 send now 或重复汇总。

## 0.2.5.2 · 2026-11-29

- 修复连续打开命令面板或切换选择器时旧遮罩残留、工作台持续处于 inert 状态的问题。独立 Mac 窗口中，旧版关闭面板后残留一层空遮罩；修复后重复打开、切换并按 Esc，残留为零，点击成功切换到活动监视器。
- 本地保留最近 16 次浮层开关及当时的交互状态，便于重载后排查同类故障。

## 0.2.5.1 · 2026-11-29

- 文件链接的虚线绘制在文字框内，跨行分片独立绘制。用真实字幕 diff 回复核对 11 号字的 Retina 截图，修复后可见两行物理像素的虚线。

## 0.2.4.27 · 2026-11-28

- 对话流式追加文字使用 Text.appendData 保留 Range。结构变化涉及选中的节点时，延后替换，取消选择后用最新记录补画。选择期间暂停自动贴底，短会话保持当前位置，选区几何未变时复用高亮节点。

## 0.2.4.26 · 2026-11-28

- Mac 本地 MP4、M4V、MOV 使用 AVPlayerView 读文件，不启动 HTTP 子进程，支持系统浮动控件、精确跳转与关闭释放。页面复用工作台浮层遮挡逻辑，解码失败回退至页面播放器。
- Mac 实际打开同一段 4096 × 2304、1.32 GB MOV 各三次。旧播放器打开至首帧 910、718、648 ms，新播放器打开至可显示 361、49、48 ms。连续跨段跳转后旧版回到目标画面需 339–382 ms，新版完成定位并在目标处继续播放需 198–205 ms。两个播放内核的回调不同。最终签名安装包复测 MOV：首次 295 ms，再次 70、47 ms，连续跳转后 198–208 ms；另一个 73.6 MB MP4 首次 216 ms，连续跳转后 153 ms。

## 0.2.4.25 · 2026-11-28

- 在文本大小限制和二进制探测前识别视频，文件页使用系统内核的视频控件。本机通过绑定回环地址的单文件服务处理字节范围；远程文件桥分块读取到 Blob。关闭播放器时释放服务或对象 URL。
- 两次在 Mac 窗口打开实际 MP4 和 MOV，其中一次使用正式 HTTPS 界面地址。记录到解码帧、暂停、跳至中点和跳转后时间继续推进，MOV 为 4096 × 2304、1.32 GB。核对 Range 返回 206，关闭对应标签后连接已释放。未在远程浏览器实测。

## 0.2.4.24 · 2026-11-28

- Finder 改名及撤销通知已打开的文件页，更新路径、编辑缓存、标题和布局。路径在外部消失时按文件系统标识找回，Mac 校验创建时间，Linux 在原目录内按设备和 inode 匹配。
- 在 Mac 窗口先打开已有的 PNG，再从 Studio 文件列表右键改名，通过系统 mv 再次改名，并回到可撤销的名称后执行 Finder 撤销。三次核对原标签的文件名和实际图片宽度（2924 像素），改名后布局参数均为新路径。Linux 未实机验证。

## 0.2.4.23 · 2026-11-28

- 文件页签跳过空闲指示灯。在 Mac 窗口打开 PNG、JSON 和活动监视器，核对前两个标签无绿点，活动监视器保留绿点。

## 0.2.4.22 · 2026-11-28

- 图片标签用独立容器确定滚动范围，以 transform 缩放原图，并按帧插值滚轮和捏合输入。平移接管时取消剩余缩放动画。
- 独立 Mac 窗口打开 2940 × 1912 PNG，通过查看器放大入口从 992 到 2480 CSS 像素，记录到 15 个不同宽度。双向平移后使用滚轮缩小到 1951 像素。未进行实体触控板手测。

## 0.2.4.21 · 2026-11-28

- 监视器按连接器分组，列表沿用已显示会话的组内次序，点击列标题时重新排序。时间线按连接器和稳定 ID 排列，并纳入当前打开但没有事件的会话。
- Mac 窗口中打开一个零消息 Codex 会话和一个已有 AGY 会话，采样刷新、切换列表和时间线、调整为一分钟后均保留两行及其顺序。单独检查零消息会话在一分钟和一天范围内都没有活动条。

## 0.2.4.20 · 2026-11-28

- trace.js 分开存储会话时间线和系统资源图的时间范围，首次迁移沿用已有选择。Mac 独立窗口实测从 6h / 1m 调整为 24h / 1m，再改为 24h / 10m，切换列表后返回仍为 24h / 10m。

## 0.2.4.19 · 2026-11-28

- 活动监视器将进程明细移入独立表格，命令通过进程名称的悬停提示查看。根进程优先，其余按 PID 排序。没有归属数值的会话单元格留空，展开控件预留统一位置。
- 独立 Mac 窗口打开两个 Codex 会话和一个 AGY 会话，展开 AGY 后核对五个进程、五列表头和截图。四个名称的左边缘均为 345 CSS 像素，资源卡片高 120 像素。

## 0.2.4.18 · 2026-11-28

- 采样按 Codex 写入中的 rollout 文件定位服务 PID。多个会话指向同一 PID 时独立展示共享服务和子树，资源历史按 PID 去重。AGY 根据终端的会话锁、数据库或 Studio 工作进程持有的会话标记解析进程，包括重连前仍运行的工作进程。
- 在独立窗口同时打开两个真实 Codex 会话与一个 AGY 会话。展开共享服务和 AGY 后核对 PID，前者只出现一次，后者对应两个存活的 AGY 工作进程，展开结果没有重复 PID。
- 已核对无框 Codex 图标、活动监视器标签绿灯、表头与明细左对齐，以及短于一分钟的用时显示。

## 0.2.4.17 · 2026-11-28

- 底部时间范围同时控制列表和时间线的资源图。以采样时间绘制横坐标，保留近期原始点和最近 24 小时的分钟采样。实际在两个视图分别点击五档范围，核对曲线横坐标和已保存的选择。
- 活动表格以共享网格按内容计算列宽，隐藏整列无归属数据的资源项，移除合计和空进程说明。通过会话的连接器标识获取图标。独立窗口中打开真实 AGY 对话，核对图标与注册图标相同，点击无数据的行没有展开。列表和时间线实测卡片均高 120 CSS 像素，图高 81 像素。

## 0.2.4.16 · 2026-11-28

- 底栏统一使用 CPU、GPU、Mem、Disk。独立 Mac 窗口读到 CPU 45%、GPU 15%、Mem 12.9GB、Disk 104GB，逐项点击后仍在原标签页。

## 0.2.4.15 · 2026-11-28

- 窗口底栏使用当前面板的等宽字体和字号，按自然宽度排列英文读数，去掉打开活动监视器的点击动作。原生窗口中读数与上方状态末尾的横坐标相差 0.016 CSS 像素。
- 列表与时间线复用资源图表和底部分类控件。Mac 工作台持续保留最近 600 个采样，多窗口通过 Web Locks 和 BroadcastChannel 共用采样；近期样本定期保存用于快速重载。
- 在独立 Mac 窗口中先停留在工作台，再打开监视器。首屏曲线已有三个真实采样点，切换时间线后保留三个点，在时间线逐个切换了七个分类。

## 0.2.4.14 · 2026-11-28

- 底栏资源标签与数值共享基线，数值预留宽度并右对齐。显示底栏时直接刷新该栏和布局按钮，立即请求系统采样；首次 CPU 计算补采第二个读数。活动监视器概览首帧沿用底栏最近的 CPU、GPU 和内存读数。
- 独立 macOS 窗口实际点击布局按钮收起、展开底栏。四项同处 y=835 CSS 像素，各项相隔 8 像素。此次有缓存时展开耗时 1 毫秒，点击 CPU 后 8 毫秒读到活动监视器概览数值（页面 DOM）。

## 0.2.4.13 · 2026-11-28

- 删除打开终端、模拟输入的回退入口。核对 AGY CLI 1.5.19 的原生操作日志后，按所选用户消息的上一步调用当前 AGY 服务的 RevertToCascadeStep。运行中的 Studio 连接复用其 ACP 子进程，冷会话复用常规恢复流程。写入前复核步骤标识，选中首条消息时传入 -1。
- 在独立 Studio 窗口完成 TUI 选择、回退、恢复草稿并续发；历史接口读到新分支。GUI 实测范围选择和取消。报错会话只读列出 610 项。验证会话回退到开头后剩余用户步骤为零；该会话没有可核对的文件修改。
- 实测实际会话的 observation.py:32 悬停提示。长目录触发省略，保留完整文件名和行号，提示框为 680 × 25.4 CSS 像素。

## 0.2.4.12 · 2026-11-28

- AGY 图形和终端对话接入交互式 CLI 的回退选择器。独立终端按原会话 ID 恢复，等待命令补全出现才提交。会话锁防止 Studio 在另一份运行实例中写入。外部 Terminal.app 会选中命令对应的标签页。
- 在独立 Studio 窗口输入 `/rewind`，观察到原生历史列表并用 Esc 取消。另在验证会话选中旧消息，改发“只回复二。”，从 Studio 历史接口读回新分支及回复“二”。

## 0.2.4.11 · 2026-11-28

- TTU 在每个带样式的多行表格单元格片段末尾重置 ANSI 样式，避免相邻列和竖线继承颜色。在独立 macOS Studio 窗口打开原始 AGY 会话中的 6 档 Gzx LoRA 表格。143 列宽时修前 72 段竖线中 4 段呈淡紫色，修后 72 段均为 rgb(199,199,199)。103 列宽时 90 段竖线同色，换行的权重链接仍为 rgb(104,113,255)。

## 0.2.4.10 · 2026-11-28

- 修复同组拖动未选中标签时，快速切换只更新选中态、未重排标签 DOM 的问题。分屏结构签名不再包含即时比例，重新排版时保留捕获指针的分隔线。快速拖放和会话内部分隔线均按松手坐标收尾。
- 在独立 WebKit 工作区使用鼠标复现两项问题。修复后首次排序模型和页面均从 2、3、4 变为 3、4、2；标签拖到右侧分屏及跨组拖回均生效，重载后顺序一致。左右分隔线从 x=784 拖到 740，中途重排后继续到 660。会话内部拖动 90 像素，重载后分栏比例仍为 0.409 / 0.591。

## 0.2.4.9 · 2026-11-28

- 连接器按设备、用户与会话保存最近确认的非空闲灯态，状态变化才写入；确认空闲时清除。终端和图形界面提供读取就绪信号，AGY 的终端会话另等有效终端状态。标签、概览和侧栏使用同一显示逻辑。普通标签的未读标记随布局保存。
- 在独立 macOS Studio 窗口打开真实 AGY 后台终端等待会话，再打开另一个标签，重载工作区。观察到恢复标签的首次 DOM 状态和连接器读取完成后的状态均为等待黄点，提示均为 Waiting for background terminal。此次验证覆盖工作区重载，未退出用户主程序。

## 0.2.4.8 · 2026-11-28

- 上翻历史按消息部分切分生成工作。大型回合从尾部逐段挂载并校正滚动锚点，复用单字符格宽，明确指定 emoji 表现形式的字体。实际 AGY 会话含 537 轮，其中一轮有 144 段内容。11 px 下修前上滚 360 帧最长 504 ms，修后上滚并输入 800 帧最长 83 ms、P95 32 ms。40 个中文字符完整保留，抽样点均命中正文块。仍有超过 50 ms 的长帧。
- 标签页、概览和侧栏判断连接器颜色时纳入等待状态，TUI 和 GUI 的等待提示使用状态色。独立窗口实际捕获 AGY 的 Waiting for background terminal 状态，working 为 false，标签显示等待提示，图标呈连接器原色 rgb(228,151,70)。同窗口两条空闲会话均为 rgb(128,128,128)。

## 0.2.4.7 · 2026-11-28

- macOS 构建 316 在主文档提交时清理其原生网页视图。快速预览切换时关闭旧视图，网页端跨重载记录视图 ID。在独立 Studio 窗口打开本地 TensorBoard 并重载，旧构建仍能查询到原视图，修复后原视图已移除。
- 文件图片合并每帧缩放事件，将精确滚动与鼠标滚轮分流。实际打开 1008 × 1852 图片，放大后两轴均有 10 px 滚动条，可在维持倍率时移动视口。
- AGY 历史通过压缩 NDJSON 分批解码，工具按 ID 索引，IndexedDB 按页分组处理。TUI 按实际块高填充首屏并合并相邻同类字符。长记录滚动采样仍出现 284 ms 长帧，其中一次布局读取占 203 ms。

## 0.2.4.6 · 2026-11-28

- TUI 按行滚动前唤醒目标位置附近的块，保留末尾四个消息块；渲染中的历史较短时也恢复阅读锚点。历史预取距离随已挂载的内容长度调整。
- 工具计时移除整回合重绘兜底，AGY 的多回合变更分帧处理。输入或滚动时取消排队的窗口截图并推迟后台标签预热。
- 11 px 原生窗口实测，截图所在 AGY 对话 300 帧滚动并输入 30 字，修前／修后最长帧 58／43 ms。旧标签切换版本同操作为 68 ms。当前 Codex 对话 360 帧、36 字，P95 18 ms、最长 32 ms。独立窗口未稳定复现用户截图中的大片空白。
- 额度与 Context 首次展开均从实际输入框的横线定位，11 px 下两者与底线实测均相差 0 px。

## 0.2.4.5 · 2026-11-28

- 本地图片引用读取和解码后挂载悬停框，读取失败时回退到路径。扩展名判断复用文件预览的图片类型表。

## 0.2.4.4 · 2026-11-28

- 本机首屏取消启动动画和非关键等待，按用户与窗口缓存最近画面。三次独立启动恢复到可见工作区的中位数由 579 ms 降至 315 ms。
- Codex 首次从末尾读取 256 KiB，按回合边界补读，历史重建按时间片执行。11 px 字号上滚约 8.3 万像素，帧间隔 P95 为 18 ms，最长 34 ms。
- Web 构建按内容生成静态资源版本。大 JSONL 使用有界字节分页，演示文稿按预览视口缩放。
- Context 与额度共用弹层外观规则，保留单色明细。

## 0.2.4.3 · 2026-11-28

- Context 共用渲染器使用单色总量条和逐项占比条。独立 Studio 实际打开 AGY 长会话，弹层宽 186 px，显示 323.1k / 512k。
- WebKit 压力事件路由到 Quick Look，外链使用内置网页预览。本机文件引用一次测得首帧 48 ms，正文 68 ms。悬停标签按窗口宽高缩放。
- Codex 和 AGY 按设备上的会话 ID 标记归类，隔离运行器在新建会话时传递来源。现有记录保持可读。真实侧栏显示 8 条 Codex、1 条 AGY 验证记录。
- AGY 读取 cascade 状态，ACP 回收前检查后台任务。GUI 与 TUI 增加等待子代理状态。
- 设备报到串行化，30 秒内去重，临时错误退避重试。最近两段七天样本量分别为 29,041、577 次，请求平均耗时分别约为 715、758 ms。

## 0.2.4.2 · 2026-11-28

- 访达刷新目录和筛选结果时复用已挂载的搜索框和祖先节点，支持输入法组合输入。独立 Studio 打开真实空目录后正文留白，输入「目录」后在中间插入「查」，刷新后仍是「目查录」，光标位置为 2。
- TUI 吸顶提示按已挂载块二分定位，历史补绘限制预取距离，输入开始和组合输入期间延后后台补绘。普通运行工具逐项刷新计时。570 回合的 AGY 长会话连续向上滚动仍有间歇性长帧，尚未归零。
- AGY 的空思考增量也建立思考块。终端观测到思考状态切换时通知正文刷新。待译思考按原文行数预留高度，阅读位置上方的思考块翻译后按高度差调整滚动位置。

## 0.2.4.1 · 2026-11-28

- 同组 TUI 标签复用已挂载的正文并调整叠放顺序。恢复布局后在空闲时间准备后台对话；切换时先交接输入焦点，下一帧后补绘变化并保存布局。预览的变换属性不再向正文继承。
- 在独立 macOS Studio 中从当前窗口的四个会话 ID 恢复相同比例的左右分屏。修复前右侧三个真实标签的点击处理最高 235 ms，下一帧回调最高 263 ms。修复后先悬停再点击 24 次，23 次在 2–3 ms 内完成处理和同步布局，第一次为 6 ms；下一帧回调为 8–15 ms。24 次都命中目标面板及其输入框。向上滚动后切走再返回，scrollTop 保持 9265，持久化选中索引为 2。
- 滚轮首事件立即响应，后续事件按帧合并；拖分隔线时复用历史回合的渲染版本，避免相同宽度和内容重复解析 HTML。收藏来源行按名称高度换行。

## 0.2.3.9 · 2026-11-27

- 收藏卡片的边框随主题前景与背景混色。深色实测普通边框从 #242424 调至 #646464，选中边框为 #0a84ff。
- 筛选时保留仍匹配的卡片节点与相同列宽的 TUI 字格；数据变更时重建。独立 Studio 中使用 9 条真实收藏逐字输入 Firstlight，从输入操作到读取布局，修改前 17–21 ms/次，修改后 0–2 ms/次（取整）。筛到零条再清空搜索，9 条均按原顺序恢复。

## 0.2.3.8 · 2026-11-27

- 在现有悬停预览中读取固定标签页的当前标题，鼠标移开时一并收起。在独立 Studio 窗口通过右键菜单固定「收藏」，选中和切到后台后悬停均显示「收藏」，移开后标题消失，标签宽度仍为 32 像素。

## 0.2.3.7 · 2026-11-27

- 从连接器注册表读取收藏来源，识别 DSH 会话并为 Teyvat 使用对应头像。9 条真实收藏显示在 7 个来源中，Claude 1 条、AGY 8 条，其余 5 个来源显示 0。零项筛选清除失配的详情，移除空详情文字。
- 收藏搜索仅在创建输入框时恢复查询，同一浏览器标签内的查询存入 sessionStorage；重绘保留焦点，中文组合输入结束后筛选。在 Chromium 输入「嗖嗖」，重绘、刷新和折叠后均保留；手动清空后刷新仍为空。
- 调整搜索框边界、底色和提示文字对比度。独立 Studio 实测折叠按钮与面包屑垂直中心相差 0 像素，选中和未选中 Claude 的 SVG 填色均为 #d97757。

## 0.2.3.6 · 2026-11-27

- 在分类边栏与列表标题之间移动同一个搜索输入框，折叠时显示分类路径，点击「收藏」可返回全部。实测在 9 条已有收藏中选择 AGY 并输入 Firstlight，折叠后显示来源路径与 7 条匹配结果，展开后保留搜索词。
- 备注使用无边框的多行文本框。在独立 Studio 窗口输入备注并移开焦点，确认本地存储和重新打开的收藏都包含输入内容，编辑时的边框宽度为 0。

## 0.2.3.5 · 2026-11-27

- 收藏卡片和详情复用 TUI Markdown 与 ANSI 渲染器，按当前字体格宽及容器可用宽度换行，移除详情宽度上限。新收藏保留原文长度。卡片只处理预览片段，选择卡片时保留列表 DOM。详情按 16 行分块，用可见区域决定何时生成终端字格。
- 分类侧栏可收起并记住状态，折叠按钮使用固定位置。详情工具栏与标题共用一行，窄栏使用带操作名称的图标，移除插入按钮和卡片的来源副行。
- 使用独立 macOS Studio 窗口逐条打开本机已有的 9 条收藏，滚到 Firstlight 收藏末尾，确认末行报告链接显示。详情宽度随边栏从 528 到 698 再回到 528 像素，预览及正文分别为 11 和 12 像素。折叠前后按钮坐标一致，图标与窄栏内容区中心偏差为零。

## 0.2.3.4 · 2026-11-27

- Finder 的应用入口固定打开文件主目录，复用标签时只匹配文件地址。侧栏底部的切换器暂不渲染，保留其实现。
- 在独立 Studio 中选用旧版 Agent 偏好并打开 Agent Finder，然后从应用入口打开访达。普通打开和新标签都进入文件主目录；侧栏显示 Macintosh HD，切换器和底部容器均为零。浏览文件夹后再次打开可复用现有文件标签。

## 0.2.3.3 · 2026-11-27

- 固定会话标签单独绘制完成角标，避免后台状态刷新、悬停预览或程序切换标签清除未读标记。点击固定标签时清除标记，布局序列化保留待确认状态。同一会话在多处打开时共享完成事件，各标签分别确认。
- 实测在独立 Studio 窗口固定一个新 AGY 会话并发送消息。回复完成后右上角出现 5 像素蓝点，颜色为 `#388CFF`。切走、通过工作区切回并等待下一轮刷新，蓝点仍然可见；点击固定标签后，再次刷新仍无蓝点。此次端到端验证覆盖 AGY。

## 0.2.3.2 · 2026-11-27

- **标签图标**　空闲图标的灰色样式此前也匹配选中的标签。在 `ui/studio/studio.css` 中将选中状态纳入配色判断。独立 Studio 窗口打开一个已结束的 AGY 会话，读取 SVG 实际填色，普通标签和 32 像素固定标签均有 16 色，切到后台为单色，再次选中恢复 16 色。此次实际测量覆盖 AGY。
- **发行说明**　按工作会话和验证记录回补 0.2.3.1 的中英文说明，从 6 条增至 17 条。从设置打开更新页后逐条检查，中文界面实际呈现了全部 17 条。
- **部署**　Git 提交 `806e9e8`。正式站 `/api/version` 返回部署编号 `4095d369`，与发布结果一致。
