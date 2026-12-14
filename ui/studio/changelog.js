// changelog.js —— 更新内容（What's new）：每个版本一段——日期、版本号、新增 / 改进 / 修复。
//   Claude App、Pure Terminal：盖在窗口上的一张卡片（同 Claude 桌面版的 What's new）；VS Code：编辑区里一个标签页（同 VS Code 的发行说明）；
//   macOS：一个窗口。入口：菜单栏「帮助 › 更新内容」、命令面板；TSU_CHANGELOG.open()。
//   写法：每条 [中文, English]；`反引号` 里的是代码（画成小胶囊）。新的版本放最前面。
(function () {
  "use strict";
  if (window.TSU_CHANGELOG) return;
  var root = document.documentElement, S = window.STUDIO;
  var en = function () { return !!(window.TSU_I18N && TSU_I18N.lang && TSU_I18N.lang() === "en"); };
  var tr = function (zh, e) { return en() ? e : zh; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  // 日期按真的发布日期写（tools/deploy.sh 每次部署把版本号和时间记进 builds.json）；同一天发的几版并成一段，版本号写那天最后一版
  var LOG = [
    { date: "2026-12-13", ver: "0.3.8", items: {
      added: [
        ["在标签栏聚焦当前组，可暂时收起其他分屏。通过分组概览切换会话，退出聚焦时恢复原布局。Mac 上还可单独置顶聚焦窗口。","Focus a tab group to hide the other panes, switch groups from the overview and restore the layout when you leave focus. On Mac you can also keep a focused window on top."],
        ["在会话列表中按住 ⌘ 或 Ctrl 点选，按住 Shift 连选，再右键批量归档或取消归档。右键消息还可另存为 Markdown。","Use Command or Ctrl to select individual sessions and Shift to select a range. Right-click to archive or restore them together. You can also save a message as Markdown."],
        ["点底栏的推理强度，可分别设置当前 Codex 会话的推理强度与服务档位。启用快速档后，强度旁会显示 `Fast`。","Click the effort level in a Codex conversation to adjust effort and service tier independently. `Fast` appears beside the effort level when enabled."],
        ["点底栏额度查看本周、最近七天、24 小时或一小时的用量历史。把指针移到曲线上可查看当时的读数。","Click the quota in the footer to see this week, the past seven days, 24 hours or one hour. Move the pointer along a chart to inspect a reading."],
        ["悬停在 CPU、GPU、内存或可用磁盘空间上可预览趋势，点击固定。点「更多」同时查看磁盘读写和网络上下行。Mac 会在本机保存最近一天的采样。","Hover over CPU, GPU, memory or free disk space to preview its history. Click to keep it open. More shows disk and network traffic together. Mac stores up to a day of samples locally."],
        ["通知中心按会话整理需要处理的消息。Mac 的程序坞角标按会话计数，从通知可直接回到对应会话。","Notification Center groups items by session. The Mac Dock badge counts sessions needing attention. Select a notification to return to its conversation."],
        ["「设置 › 连接器 › Codex」可管理本地服务更新和 Computer Use 应用访问。访问默认逐次确认，也可选择立即或延时自动允许所有应用，并单独设置授权通知。","Manage local service updates and Computer Use access in Settings › Connectors › Codex. Requests are manual by default. You can opt in to immediate or delayed approval for all apps and choose whether to receive confirmation notifications."]
      ],
      improved: [
        ["Codex 底栏显示当前进度。点运行中的命令、后台任务或步骤可查看详情。本地服务等待任务结束时会单独说明，持续 15 秒后可选择重启，确认前会提示中断风险。","The Codex footer shows current progress. Click a running command, background task or step count for details. If the local service is waiting for existing work to finish, a restart option appears after 15 seconds with a warning about interrupted tasks."],
        ["Codex 会话可按完整行逐步显示回复，或等待整条消息完成。启用翻译后，当前会话优先，后台标签的新内容也会排队翻译。","Display Codex replies line by line or wait for a complete message. With translation enabled, the current conversation takes priority while new content in background tabs waits in the queue."],
        ["固定标签和普通标签都能预览会话。拖动标签时，蓝色插入线指示松手后的落点。聚焦时会隐藏关闭按钮，避免误关。","Preview conversations from pinned and regular tabs. A blue line shows where a dragged tab will land. Close buttons are hidden in focus mode."],
        ["会话中的本地链接支持含空格的路径，能区分点过的链接和指向同一文件的新链接。内置文件浏览器可在系统访达中打开当前位置，JSONL 翻页控件移到了面包屑旁。","Local links handle spaces and distinguish a visited link from a new reference to the same file. Open the current folder in Finder or page through JSONL files beside the breadcrumb."],
        ["二档折叠会将文件改动收进命令组，保留最近一条可预览的普通命令。跨会话长消息可从蓝色来源行展开，点击正文收起。","The second detail level groups file changes with commands and previews the latest eligible command. Expand a long cross-session message from its blue source line and click the body to collapse it."],
        ["可在会话筛选中单独查看提示和错误。忽略后保留原文，标签错误数随之更新。重开长会话时先显示已有的筛选计数。","Filter warnings and errors separately. Ignoring an error keeps its text and updates the tab count. Long conversations reuse existing filter counts when reopened."]
      ],
      fixed: [
        ["修复部分 Mac 窗口能滚动，发送、切换聚焦和载入会话却没有响应的问题。改进中文输入法选词、草稿恢复和多窗口更新。","Fixed a Mac issue where scrolling still worked while sending, focusing a group or loading a conversation stopped responding. Improved text composition, draft recovery and updates across windows."],
        ["修复上翻阅读时发送消息跳到底部、切回标签时正文错位，以及横向调整窗口时出现大块空白的问题。原先就在底部时，发送后继续跟随回复。","Fixed jumps to the bottom when sending while reading earlier messages, misplaced text after switching tabs and blank regions during horizontal resizing. Sending at the bottom keeps you following the reply."],
        ["修复部分 Codex 追加消息和跨会话消息显示在错误位置的问题。重连时保留最近有效的周额度，减少额度和资源图刷新时的闪烁。","Fixed misplaced Codex follow-ups and cross-session messages. Reconnecting keeps the last valid weekly quota. Quota and resource charts flicker less during updates."],
        ["修复部分 Antigravity 会话中图片重复、回复短暂消失或重复，以及压缩上下文后新回复位置错误的问题。","Fixed duplicate images, missing or repeated replies and out-of-order messages after context compaction in Antigravity sessions."],
        ["改善大目录浏览和长会话切换的响应速度，修复从通知进入会话后标签仍留有未读蓝点的问题。","Improved responsiveness in large folders and long conversations. Opening a conversation from a notification now clears its unread dot."]
      ]
    }, includesDevVersions: ["0.3.0","0.3.1","0.3.2","0.3.3","0.3.4","0.3.5","0.3.6","0.3.7"] },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 33, items: {
      improved: [
        ["悬停在状态栏的资源读数上即可预览，点击后固定。移入图表或切换时间范围时，入口下划线会保留。再点一次或按 Esc 关闭。","Hover over a resource in the status bar to preview it. Click to keep it open. Its underline stays visible as you move into the chart or change the time range. Click again or press Esc to close."],
        ["单项资源图不再重复显示底栏读数。「更多」同时显示磁盘读写和网络上下行，读数各自在图下方。","Single-resource charts omit the reading already shown in the status bar. More shows disk and network traffic with the current rates below each chart."]
      ], fixed: [
        ["减少额度图加载和底栏更新时的闪烁。资源图按时间段汇总采样，缺少记录的时段留空。","Reduced flicker when quota history loads and the footer updates. Resource charts group samples by time and leave gaps where no data was recorded."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 32, items: {
      improved: [
        ["Mac 版可从本机文件恢复最近一天的资源监控历史。","On Mac, resource charts restore up to a day of samples from disk."],
        ["前台追加消息等待处理时，Studio 可显示匹配的 iTerm2 Codex 模型选择窗口，由你决定是否切换。","While a follow-up is pending, Studio can show a matching iTerm2 Codex model picker for your decision."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 31, items: {
      fixed: [
        ["移除根据周额度猜测模型选择的提示。","Removed model selection prompts inferred from weekly usage."],
        ["资源图按所选时长显示，窗口隐藏时保存历史。","Resource charts respect the selected time range and save samples when hidden."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 30, items: {
      improved: [
        ["资源图可查看最近 5 分钟、1 小时或 24 小时。状态栏提前记录采样，记住每个入口的时间范围。","Resource charts offer 5-minute, 1-hour and 24-hour views. Sampling starts before you open a chart, and each entry remembers its range."],
        ["Codex 周额度不足时，Studio 会提醒你检查终端是否在等待选择模型。","When weekly Codex usage approaches the limit, Studio reminds you to check the terminal for a model choice."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 29, items: {
      improved: [
        ["点击 CPU、GPU、内存、磁盘剩余或电池查看各自趋势。三点同时显示磁盘读写和网络上下行，当前数值位于图下。","Click CPU, GPU, memory, free disk space or battery for its trend. The dots show disk and network activity with live readings below each chart."],
        ["Codex 等待 Computer Use 时显示等待原因。回合中断时，尚未写入会话的消息可取回草稿。","Studio shows when Codex is waiting for Computer Use. After an interruption, you can restore messages missing from the conversation as drafts."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 28, items: {
      improved: [
        ["点击状态栏 Disk 或旁边的三点，同时查看磁盘和网络趋势。点按 R / W 或 ↑ / ↓ 切换曲线。","Click Disk or the dots beside it to see disk and network activity together. Select R / W or ↑ / ↓ to switch each chart."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 27, items: {
      improved: [
        ["点击状态栏磁盘旁的三点按钮，查看最近一分钟的读写曲线。网络上下行以箭头和固定的 MB/s 显示最近 6 秒的平均速率。","Click the three dots beside Disk for the last minute of read and write activity. Upload and download arrows show six-second averages in MB/s."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 26, items: {
      improved: [
        ["开启翻译后，后台标签的新回复和任务进度也会排队翻译，优先处理当前会话。","With translation enabled, new replies and task updates in background tabs are queued with priority given to the active conversation."]
      ],
      fixed: [
        ["减少 Antigravity 实时回复与历史记录同步时重复显示同一段文字的情况。","Reduced duplicate text when Antigravity syncs live replies with saved messages."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 25, items: {
      improved: [
        ["普通标签和固定标签的预览下方都显示标题，左侧对齐预览中的状态标记。","Both regular and pinned tabs now show a title below the preview, aligned with the status marker."]
      ],
      fixed: [
        ["鼠标点击 Codex 思考强度和服务档位菜单时不再出现蓝色焦点框，键盘导航时仍会显示。","The Codex effort and service tier menu now shows a focus ring only for keyboard navigation."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 24, items: {
      fixed: [
        ["Codex 重连时保留本周最近一次有效的额度读数。重新载入后，底栏也可先显示当前账号的本机记录。","Codex keeps the latest valid weekly quota while reconnecting. After a reload, the footer can show the current account’s last local reading while it refreshes."],
        ["固定标签在出错或重连时也会在右上角显示红点，优先于未读蓝点。","Pinned tabs now show a red dot in the upper right for errors and reconnects. It takes priority over the blue unread dot."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 23, items: {
      improved: [
        ["跨会话长消息和命令输出使用相同的折叠方式。点击来源或剩余行数原位展开，点击展开后的灰色区域即可收起。","Long messages from other sessions now fold like command output. Click the source or remaining line count to expand in place, then click anywhere in the expanded gray area to collapse."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 22, items: {
      fixed: [
        ["向正在工作的 Codex 会话发送跨会话消息时，优先提交到当前回合。排队的消息保留在底部，收到后按接收顺序显示。","Messages from other Studio sessions now go directly to the active Codex turn when available. Queued messages stay at the bottom until received."],
        ["点击 AGY 底栏的定时任务数或倒计时，可查看运行中的任务和时间。","Click the scheduled task count or countdown in the AGY footer to see running tasks and timing."]
      ],
      improved: [
        ["跨会话长消息默认预览两行正文，点击剩余行数展开。终端回复中的公式上下标也更紧凑。","Long messages from other sessions show a two-line preview. Click the remaining line count to expand. Formula subscripts and superscripts now use more compact spacing."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 21, items: {
      fixed: [
        ["修复向 Gemini 发送消息后立即重新载入 Studio 时，刚发出的消息可能短暂消失的问题。核对期间保留原文，不会自动重发。若无法确认投递，可取回草稿。","Fixed a brief disappearance of newly sent Gemini messages when reloading Studio. Your message stays visible while Studio checks the conversation history. Studio never resends it automatically. If delivery remains unconfirmed, you can return it to the composer."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 20, items: {
      improved: [
        ["跨会话消息的来源行和箭头现在使用同一种蓝色。即使来源分成两行，下面的正文也保持原色。","The sender line and prompt arrow now share the same blue in terminal view. Wrapped sender lines stay blue, and the message body keeps its normal color."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 19, items: {
      improved: [
        ["终端视图中，来自其他 Studio 会话的消息只在开头显示蓝色箭头，整条消息不再带蓝框。","In terminal view, messages from other Studio sessions now have a blue prompt arrow without a border around the message."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 18, items: {
      added: [
        ["Mac 状态栏在 Disk 右侧显示磁盘读取和写入速率（R、W）及网络上行和下行速率（Up、Down）。右键状态栏可分别开关这两组读数。","On Mac, the status bar now shows disk read and write speeds (R, W) and network upload and download speeds (Up, Down) after Disk. Right-click the status bar to toggle each pair."]
      ],
      improved: [
        ["固定标签的悬停预览下方只显示一行左对齐的标题。长标题向右延伸，靠近窗口边缘时随预览一起向左移动。","Pinned tab previews now show a single left-aligned title without repeating the tab icon. Long titles extend to the right, and the preview shifts left near the window edge."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 17, items: {
      added: [
        ["在「设置 → 连接器 → Codex」选择「自动授权」后，可开启「自动授权后通知」，查看 Computer Use 已获准访问的应用。默认关闭。","In Settings → Connectors → Codex, choose Auto-allow and turn on Notify after automatic approval to see which app Computer Use can access. This is off by default."]
      ],
      improved: [
        ["固定标签的预览标题过长时会换到第二行，两行仍放不下时才省略。","Pinned tab previews wrap long titles onto a second line before truncating them."],
        ["点开 Codex 的思考强度菜单时直接显示可选档位，去掉了短暂闪现的「正在载入」。","The Codex effort menu opens with the available options without flashing a loading message."]
      ],
      fixed: [
        ["自动授权 Computer Use 时，右下角和通知中不再短暂提示需要手动授权。若自动授权失败，仍会提示你确认。","Automatic Computer Use approvals no longer briefly appear as pending in the status bar or notifications. If approval fails, Studio still asks you to review the request."],
        ["修复了正在查看的固定标签在回复完成后仍亮起未读蓝点的问题。","Fixed an unread dot appearing when a reply finished in the pinned tab you were viewing."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 16, items: {
      fixed: [
        ["修复了在 Mac 上开启自动授权后，Computer Use 访问 Dock 等应用时仍要求手动确认的问题。","Fixed a manual prompt that could still appear when Computer Use accessed Mac apps such as Dock with automatic approval enabled."],
        ["在终端视图拖选文字时，拖到对话区上沿或下沿会自动滚动，松手即停。","When selecting text in terminal view, drag to the top or bottom of the conversation to scroll. Release to stop."],
        ["单击正文确定起点，再按住 Shift 点击另一处，即可向前或向后跨屏选字。再次按住 Shift 点击可调整选区。","Click to set a starting point, then Shift-click earlier or later in the conversation to select across screens. Shift-click again to adjust the selection."],
        ["修复了拖选后展开或收起工具输出时，正文偶尔跳到较早消息的问题。","Fixed occasional jumps to earlier messages when expanding or collapsing tool output after selecting text."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 15, items: {
      fixed: [
        ["修复了终端视图切回后台标签时，最后一行先出现在上方、再随历史消息一起下移的问题。","Fixed the last line sliding down as earlier messages loaded when switching back to a tab in terminal view."],
        ["本地图片移动后，Studio 会尝试找回原图。找不到时，悬停可查看原路径，在 Mac 上点击图片引用可选择「重新定位图片」。","Studio now tries to find local images after they move. If an image is missing, hover to see its original path. On Mac, click the reference and choose Locate Image."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 14, items: {
      fixed: [
        ["修复了终端视图切回标签时正文先跳到顶部再落回原位的问题。原本在底部时直接显示最新消息，往上翻过时保留阅读位置。","Fixed conversations briefly jumping to the top when switching back to a tab in terminal view. Tabs at the bottom show the latest messages immediately. If you scrolled up, you keep your reading position."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 13, items: {
      fixed: [
        ["修复了 Antigravity 压缩上下文后，正在生成的回复跳到压缩记录上方的问题。","Fixed streaming Antigravity replies appearing above the context compaction marker."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 12, items: {
      fixed: [
        ["点击提问切换已读状态后，可以在输入框原来的光标位置继续打字。","Clicking a question to mark it read or unread keeps the cursor in place so you can keep typing."],
        ["修复了状态栏右侧显示模型等信息时，Working 左侧的动画变成方框的问题。","Fixed the spinner beside Working appearing as a square when model details were shown on the right."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 11, items: {
      added: [
        ["在「设置 › 连接器 › Codex」中，可让 Computer Use 立即或超时后访问任意本机应用。默认逐次询问，超时时间可调整，初始为 60 秒。","In Settings › Connectors › Codex, you can allow Computer Use to access any local app immediately or after an adjustable timeout. Studio asks each time by default. The timeout starts at 60 seconds."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 10, items: {
      fixed: [
        ["从通知首次打开 Codex 会话时，直接显示待处理请求，无需等列表再次刷新。","Opening a Codex session from a notification now shows its pending request without waiting for another refresh."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 9, items: {
      added: [
        ["右键点击一条消息，选择「另存为 Markdown…」即可将原文保存为 .md 文件。","Right-click a message and choose “Save as Markdown…” to save the original text as an .md file."],
        ["后台会话需要回答或批准时会发出通知。点击通知可回到对应的会话。","Get notified when a background session needs a reply or approval. Click the notification to return to that session."]
      ],
      fixed: [
        ["修复了底栏的待处理提示截断额度、点击后无法跳转的问题。","Fixed a footer issue where pending requests could cut off usage information or fail to open when clicked."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 8, items: {
      improved: [
        ["会话和 Markdown 文档中的本地文件链接会分别记录点击。点过的链接显示紫色，同一文件的其他链接显示青绿色，从未点开的文件链接保持蓝色。","Local file links in conversations and Markdown documents now turn purple individually. Other links to the same file turn teal. Links to files you haven't opened stay blue."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 7, items: {
      fixed: [
        ["修复了内置访达浏览大文件夹时，切换分栏、选择文件和搜索容易卡顿的问题。","Fixed slow navigation, file selection and search in large folders in the built-in Finder."],
        ["修复了会话中部分文件链接的图标偏右的问题。","Fixed file icons that appeared too far to the right in some conversation links."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 6, items: {
      fixed: [
        ["修复了标签运行指示器的点位错乱和跳动。现在按四帧循环，每帧显示四个点。","Fixed misaligned dots and jumps in the tab activity indicator. It now cycles through four frames with four dots each."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 5, items: {
      improved: [
        ["会话运行时，标签图标和标题之间会显示点阵动画。在「设置 › 布局 › 编辑区」关闭「标签运行指示动画」可恢复标题右侧的圆点。","Running sessions now show animated dots between the tab icon and title. Turn off Animated tab activity in Settings › Layout › Editor to restore the dot after the title."],
        ["悬停在固定标签上时，当前页和后台页都会显示预览。图标和标题在预览下方左对齐。","Hover over any pinned tab, including the active one, to see a preview with its icon and title aligned to the left underneath."]
      ],
      fixed: [
        ["从通知打开固定会话后，未读蓝点会消失。","Opening a pinned conversation from a notification clears its unread dot."],
        ["修复了输入框分隔线穿过「回到底部」按钮的问题。","The input divider no longer crosses the Jump to bottom button."],
        ["打开 Codex 消息筛选时会先显示上次的统计结果。修复了加载历史时已忽略的错误偶尔又被计入的问题。","Codex message filters show saved counts while history loads. Fixed an issue where ignored errors could briefly count again."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 4, items: {
      improved: [
        ["聚焦标签组时，关闭按钮会隐藏。退出聚焦后才能关闭标签页。","Close buttons are hidden while a tab group is focused. Exit focus mode to close tabs."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 3, items: {
      fixed: [
        ["修复了在 Mac 上拖动窗口下边缘时偶尔无法调整高度的问题。","Fixed an issue on Mac where dragging the bottom edge of the window sometimes failed to change its height."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 2, items: {
      improved: [
        ["将鼠标悬停在后台固定标签上，可预览内容，标题显示在预览下方。","Hover over a pinned tab in the background to preview its contents, with the title below."]
      ]
    } },
    { date: "2026-12-13", ver: "0.3.8", devBuild: 1, items: {
      fixed: [
        ["点击固定标签、会话正文或输入框，或发送消息后，未读蓝点会消失。下一条回复完成时才会重新亮起。","The unread dot on a pinned tab now clears when you click the tab, conversation, or message box, or send a message. It returns when the next reply finishes."]
      ]
    } },
    { date: "2026-12-12", ver: "0.3.7", devBuild: 7, items: {
      fixed: [
        ["拖动标签页时，松手前轻微移动鼠标也能插到蓝线指示的位置，不会意外分屏。","When you drag a tab, a slight movement as you release the mouse now keeps the tab at the blue insertion line instead of splitting the pane."]
      ]
    } },
    { date: "2026-12-12", ver: "0.3.7", devBuild: 6, items: {
      fixed: [
        ["回复里的相对文件链接可以直接点击，Studio 会从会话所在目录查找文件。","Relative file links in replies now open from the conversation’s working directory."],
        ["忽略 Codex 错误后，标签、筛选菜单和底栏不再重复提醒。后续回合出现相同错误时仍会提醒。","Dismissing a Codex error clears its alert in the tab, filter menu and status bar. The same error in a later turn still triggers an alert."],
        ["关闭会话或窗口后释放不再使用的对话记录，减少空闲标签的后台查询。","Studio releases unused conversation history when you close a tab or window and makes fewer background requests for idle tabs."],
        ["本机 Codex 暂停接收新请求时，状态栏会说明它正在等待已有任务结束。","The status bar explains when local Codex has paused new requests while waiting for running tasks to finish."]
      ]
    } },
    { date: "2026-12-12", ver: "0.3.7", devBuild: 5, items: {
      fixed: [
        ["本地 Codex 服务等待后台任务结束时，会显示「正在排空」。持续 15 秒后可选择重启服务。重启会中断此设备上所有 Codex 会话的后台任务。","Studio shows when the local Codex daemon is draining. After 15 seconds, you can restart it. Restarting interrupts running background tasks in all Codex sessions on this device."],
        ["减少了 Codex 日志中因 Studio 断开连接产生的握手错误。","Fixed repeated WebSocket handshake errors in the Codex log when Studio closed a connection."]
      ],
      added: [
        ["在「设置 › 连接器 › Codex」中可开关服务自动更新。更改后，重启 Codex 服务即可生效。","Turn automatic daemon updates on or off in Settings › Connectors › Codex. Restart the Codex daemon to apply changes."]
      ]
    } },
    { date: "2026-12-12", ver: "0.3.7", devBuild: 4, items: {
      fixed: [
        ["二档下，文件编辑后仍保留最近一条命令的预览。展开命令组可查看文件变更。","At density 2, the latest command stays visible when file edits follow it. Expand the command group to see the changes."]
      ]
    } },
    { date: "2026-12-12", ver: "0.3.7", devBuild: 3, items: {
      fixed: [
        ["重新打开长时间运行的 Codex 会话后，底栏继续显示当前进度和本轮用时。追加消息时保留进度标题。","Reopening a long-running Codex session restores the current progress title and elapsed time. Follow-up messages keep the title in place."]
      ],
      improved: [
        ["Codex 接收追加消息后，会显示等待时长。上一条模型请求尚未返回时，提示「等待模型响应」。","Follow-up messages show how long they’ve been waiting since Codex received them. If a model request is still in flight, the status reads “Waiting for model response”."]
      ]
    } },
    { date: "2026-12-12", ver: "0.3.7", devBuild: 2, items: {
      improved: [
        ["Codex 二档把文件变更收进命令组，点开可看差异。三档中，新增和修改统一显示为 Update，文件之间留一行空白。","At density 2, Codex file changes are grouped with commands. Expand the group to see the diff. At density 3, new and modified files use the Update label, with a blank line between files."]
      ]
    } },
    { date: "2026-12-12", ver: "0.3.7", devBuild: 1, items: {
      improved: [
        ["点 Codex 底栏的运行计时可查看正在执行的命令。进度弹窗把用时放在标题右侧。","Click the running command timer in the Codex footer to see the command. The progress popup shows elapsed time to the right of the title."],
        ["二档折叠时，长命令输出可换行预览，最多显示三行。文件变更单独列出路径和增删行数，点开可看差异。","At the second collapse level, long command output wraps across up to three lines. File changes show paths and line counts. Click to see the diff."],
        ["会话列表用两个图标切换简洁和完整视图。","Switch between compact and full session lists with two toolbar icons."]
      ],
      fixed: [
        ["Codex 重连时显示重试状态。修复部分新增或修改的文件显示为无变更的问题。","Codex shows retry status while reconnecting. Added and edited files no longer appear as unchanged when Codex reports a patch separately."],
        ["区分追加到当前回合和排到下一回合的同文消息。待发消息的时间固定在首行右侧。","Identical messages sent to the current turn and queued for the next turn stay separate. Pending timestamps stay on the right of the first line."]
      ]
    } },
    { date: "2026-12-11", ver: "0.3.6", devBuild: 5, items: {
      improved: [
        ["点 Codex 底栏的推理强度，左侧选强度，右侧选服务档位。开启 Fast 后，强度旁会显示 Fast。可在底栏菜单中隐藏这个标记。","Click the reasoning effort in the Codex footer to choose effort on the left and service tier on the right. Fast appears beside the effort only when enabled. Hide the indicator from the footer menu."],
        ["Codex 有当前进度标题时，标题会替换 Working。点开标题可查看该项已用时间，点译文可切换原文。","The current Codex activity title replaces Working when available. Click it to see the elapsed time for that activity, then click the translation to see the original."]
      ]
    } },
    { date: "2026-12-11", ver: "0.3.6", devBuild: 4, items: {
      added: [
        ["Codex 会话底栏可单独切换 Fast。出现 Progressing 时，点开可查看当前进度标题，译文跟随任务翻译设置。","Toggle Fast in the Codex session footer. Click Progressing to see the current activity title with your task translation preferences."],
        ["在设置中选择逐行显示 Codex 回复，或等整条消息写完再显示。","Choose whether Codex replies appear line by line or as complete messages."],
        ["状态栏可在磁盘剩余空间旁显示电量和充电状态。","The status bar can show battery level and charging status next to free disk space."]
      ],
      fixed: [
        ["修复了对话刷新后收藏圆点变灰、最新命令被折叠和展开后部分命令内容缺失的问题。","Fixed favorite markers losing color after a refresh, the latest command collapsing, and missing details in expanded commands."],
        ["聚焦标签组时，即使隐藏了标签页，也能使用筛选和退出聚焦等按钮。","Filter and exit-focus controls remain accessible when tabs are hidden in a focused group."]
      ]
    } },
    { date: "2026-12-11", ver: "0.3.6", devBuild: 3, items: {
      added: [
        ["点文件浏览器标签栏的文件夹按钮，可在系统访达中打开当前目录。已打开的目录会切回原标签，其他目录优先在现有窗口新建标签。","Click the folder button in the file browser’s tab bar to open the current folder in Finder. Studio switches to a matching tab or opens a new tab in the existing window when possible."]
      ],
      improved: [
        ["底栏空间不足时先隐藏 `esc to interrupt`，给额度留出位置。仍可按 Esc 中断。","When space is tight, the status bar hides `esc to interrupt` before the quota. Esc still works."],
        ["鼠标移到 Codex 授权选项上时，整行高亮。","Hovering over a Codex approval option highlights the entire row."]
      ],
      fixed: [
        ["修复窄分屏下文件预览和工具栏按钮被遮挡的问题。空间不足时，可从「显示方式」菜单切换四种视图。","File previews and toolbar buttons are visible in narrow panes. Use the View menu to switch between all four layouts when space is limited."]
      ]
    } },
    { date: "2026-12-11", ver: "0.3.6", devBuild: 2, items: { fixed: [
      ["左右分屏时，输入框的两条横线和底部状态栏保持对齐。","The input dividers and status lines stay aligned across split panes."],
      ["修复 Codex 刷新后一直显示发送中的问题。尚未发出的消息可以重试，已发出但没有回执的消息会标为「投递未确认」。","Codex messages no longer stay stuck on Sending after a reload. Unsent messages can be retried. Messages awaiting a receipt are marked as unconfirmed."],
      ["远程连接恢复时会跳过已超时的请求，避免重复执行。","Reconnecting skips expired requests so they cannot run later."],
      ["修复搜索历史会话时漏掉 Google Antigravity 消息的问题。","History search now finds Google Antigravity messages that were previously missed."],
      ["保存 UTF-8 文件时保留原有的字节顺序标记。其他编码的文件采用只读预览，避免保存后出现乱码。","Saving a UTF-8 file preserves its byte order mark. Files with other encodings open read-only to prevent accidental corruption."],
      ["修复 Windows 上会话用量、错误统计和通知记录无法加载的问题。","Fixed an issue that prevented session usage, error counts and notifications from loading on Windows."]
    ] } },
    { date: "2026-12-11", ver: "0.3.6", devBuild: 1, items: { fixed: [["修复 Agents 侧栏里多行会话标题盖住相邻条目的问题。长标题在行末显示省略号，整段标题都可以搜索。","Multiline session titles now stay on one row in the Agents sidebar. Long titles end in an ellipsis and remain fully searchable."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 26, items: { improved: [["JSONL 文件的翻页控件移到路径导航右侧，正文紧接在导航下方。","Page controls for JSONL files now sit to the right of the breadcrumbs, with file contents directly below."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 25, items: { fixed: [
      ["Codex 编辑文件时，更新标题显示实际路径，点击可打开文件。", "Codex file edits show the resolved path in the update title. Click it to open the file."],
      ["Mac 上的 Codex 会话显示正在运行的命令或后台终端等待状态。向运行中的回合追加消息后，Studio 会显示 Codex 的收件回执。", "Mac Codex sessions show when a command is running or a turn is waiting for a background terminal. Studio also shows when Codex has received a follow-up for a running turn."]
    ] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 24, items: { fixed: [["修复 Mac 上对话仍能滚动，但新回复不再显示、待发送标记不消失、聚焦按钮没有反应的问题。","Fixed a Mac issue where conversations still scrolled but new replies stopped appearing, messages stayed pending, and the focus button stopped responding."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 23, items: { fixed: [["输入框失焦时清理残留的选词状态，并记录会话的提交和收件时间，便于排查发送后没有反馈。","Clear stale composition on composer blur and record submit and receipt times to diagnose missing feedback."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 22, items: { improved: [["前台会话每 30 秒保存输入事件计数、界面延迟和消息读取进度，供卡顿后排查。","Save foreground input event counts, interface latency and delivery progress every 30 seconds for stall diagnosis."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 21, items: { fixed: [["在 Codex 会话底部发送消息时继续跟随回复，上翻后发送则保留阅读位置。筛选菜单重开时先显示上次的计数，再更新变化。","Follow new Codex replies when sending at the bottom and preserve the reading position when scrolled up. Show saved filter counts immediately while refreshing them."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 20, items: { fixed: [["Codex 发送消息后按回执清除待发送标记，收到回合开始确认后才显示 Working。","Clear pending Codex messages on receipt and show Working when the turn is confirmed."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 19, items: { fixed: [["Codex 等待新事件时不再按静默时间推断正在深度思考。","Stop inferring Codex reasoning from elapsed time between events."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 18, items: { fixed: [["输入法选词期间暂缓会话草稿同步，防止确认候选的回车触发发送。","Defer composer draft synchronization during IME composition and guard the candidate confirmation Enter key."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 17, items: { improved: [["完成通知省略回合耗时。","Omit elapsed time from completion notifications."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 16, items: { fixed: [["恢复 Studio 前台横幅，默认停留 10 秒，悬停时暂停。","Restore in-app foreground banners with a ten-second timeout that pauses on hover."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 15, items: { fixed: [["在 Codex 会话中发送消息时保留阅读位置。Mac 前台通知使用系统横幅。","Keep the reading position when sending Codex messages and use system banners for foreground Mac notifications."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 14, items: { improved: [["Codex 用户消息默认收起灰底内的上下空行。","Remove the extra blank lines inside Codex user messages by default."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 13, items: { fixed: [["重新打开 Codex 长会话时复用历史筛选计数。忽略错误后收起操作按钮。","Reuse historical filter counts when reopening long Codex sessions and hide the action after dismissing an error."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 12, items: { fixed: [["已忽略的会话错误可以撤销忽略。手动启动 Mac App 时自动载入待更新版本。","Undo dismissed transcript errors and apply staged updates when launching Studio on Mac."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 11, items: { fixed: [["后台重载后，返回窗口时恢复会话输入焦点，并保留 WebKit 正在使用的输入视图。","Restore session input focus when returning after a background reload and preserve WebKit’s active input view."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 10, items: { improved: [["微调会话正文中的 emoji 位置。","Adjust emoji placement in terminal transcripts."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 9, items: { fixed: [["会话错误下方单独显示「忽略错误」，长错误也能直接操作。","Place the dismiss action below transcript errors so it stays accessible for long messages."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 8, items: { fixed: [["Codex 终端回复按完整行显示。会话中的本地文件链接支持未转义的路径空格。", "Show complete lines during Codex terminal replies and recognize local file links containing unescaped spaces."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 7, items: { fixed: [["macOS 上的 Codex 会话可在回复生成时显示增量文本。", "Show incoming Codex reply text as it is generated on macOS."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 6, items: { added: [["Agents 列表支持 Ctrl 或 ⌘ 点选、Shift 连选，并可右键批量归档或取消归档。", "Select sessions with Ctrl or Command, extend the selection with Shift, and archive or unarchive them from the context menu."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 5, items: { fixed: [["Codex 底栏显示会话当前模型，模型菜单保留下一句的选择。", "The Codex footer shows the current session model while the model menu retains the next-turn selection."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 4, items: { improved: [["固定标签预览用直角边框，只显示标签图标和标题。", "Pinned tab previews show the tab icon and title inside a square-cornered border."]] } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 3, items: {
      fixed: [
        ["打开额度图时立即显示当前读数，历史曲线在读取完成后补上。","Quota charts show the current reading while history loads."],
        ["Mac 退出时在正常事件循环中保存窗口草稿。","Studio saves window drafts on the normal macOS event loop before quitting."]
      ]
    } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 2, items: {
      improved: [
        ["统一固定标签页（Pinned Tab）文字悬停预览卡片的视觉风格：改用 Vibing Studio 统一的浮层样式（`--st-canvas` 背景、`--st-line` 边框、`--st-shadow` 阴影、`--st-r-md` 圆角与 `--st-font` / `--st-fs` 字体字号），与菜单、步骤浮层及整体界面保持一致。","Aligned pinned tab hover text preview cards with Vibing Studio's native popover design tokens (`--st-canvas`, `--st-line`, `--st-shadow`, `--st-r-md`, `--st-font`, `--st-fs`) so they match menus, step popovers, and the rest of the workspace."]
      ]
    } },
    { date: "2026-12-10", ver: "0.3.5", devBuild: 1, items: {
      added: [
        ["新增 5h 与每周额度重置提醒通知：持续监控 Codex、Claude Code、Antigravity 等所有带 5h / weekly 额度窗口的连接器，在窗口到期或额度刷新恢复时自动发送通知，并在通知中心归入独立的「额度」分组，不与会话消息通知合并。","Added 5h and weekly quota reset notifications across Codex, Claude Code, Antigravity, and other windowed-quota connectors: alerts automatically when a used 5h or weekly window resets or refreshes, grouped under a dedicated `Quota` category so it never merges with conversation message notifications."]
      ],
      improved: [
        ["优化固定标签页（Pinned Tab）悬停预览：悬停固定标签页时改为紧贴标签下方展示类似 Safari 风格的圆角文字预览卡片（加粗多行标题 + 次行域名/连接器与工作区/路径信息），不再弹出笨重的整页缩略图，普通标签页保持原有画面预览。","Improved pinned tab hover preview: hovering a pinned tab now displays a clean Safari-style rounded text preview card (bold multi-line title plus muted domain, connector/workspace, or path subtitle) instead of a bulky scaled pane thumbnail, while regular tabs retain visual previews."]
      ]
    } },
    { date: "2026-12-09", ver: "0.3.4", devBuild: 2, items: {
      fixed: [
        ["彻底修复包含超大 `compacted` 记录行（单行超过 16MB）的 Codex 长会话只显示最后几行、往上拉不动且底部错显 `Jump to bottom ↓` 的回归问题：`codex.js` 的 `readPage()` 改用按块查找当前块换行符 + 线性拼接分段字节，不再被上一段尾部的 `\\n` 误导返回零推进的 `start === end`，可稳定跨过几十 MB 的单行压缩记录并继续向上翻页；同步修复 `live.js` 在内容本就已在最底部（`atBottom()`）时仍误显示 `Jump to bottom ↓` 按钮的问题。","Fixed Codex long sessions containing oversized single-line `compacted` records (>16MB) getting stuck showing only the last few lines, failing to scroll up, and falsely displaying `Jump to bottom ↓`: `readPage()` in `codex.js` now locates newlines within the newly read block and concatenates chunks in O(N) without stalling at `start === end`, cleanly crossing multi-10MB lines when paging backward; `live.js` also hides `Jump to bottom ↓` whenever the viewport is already at the bottom."]
      ]
    } },
    { date: "2026-12-09", ver: "0.3.4", devBuild: 1, items: {
      fixed: [
        ["修复切换回 Codex 等长会话标签页或滚动到顶部附近时，视口下方整块对话变成大片空白但滚动条和 `Jump to bottom ↓` 仍在的问题：`farIO`（`IntersectionObserver`）忽略面板隐藏/重排瞬间 `clientHeight === 0` 或零宽高元素的误判离屏，防止把视口内块错标为 `.cvfar`（`content-visibility: hidden`）；移除 `P.revealNear()` 在 `scrollTop === 0` 时的提前返回，并在切回标签页（`resumeHistory()`）时强制立即释放视口附近的 `.cvfar` 块。","Fixed Codex and other long-session tabs occasionally leaving a large blank area below visible turns (with scrollbar and `Jump to bottom ↓` still present) after switching tabs or scrolling near the top: `farIO` now ignores zero-sized / collapsed-viewport callbacks when applying `.cvfar` (`content-visibility: hidden`), `P.revealNear()` no longer bails out at `scrollTop === 0`, and `resumeHistory()` forces an immediate `P.revealNear(undefined, true)` when returning to a tab."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 18, items: {
      fixed: [
        ["修复在终端重开 `agy`（如 `agy resume`）后 Studio 长时间自动连不上、且连上后底栏仍错显示上一轮 `Worked for ...` 状态的问题：`ext.js` 在检测到已断开会话的 `.db-wal`/日志变动时立即拉起 `watchPlanner()` 并触发 `refreshAgy()` + `updateScreen()` 秒级重连新终端 `tty`；将非聚焦但可见窗口的 `refreshAgy()` 轮询间隔从 60s 缩短至 10s；同步修复 `syncHistoryPlannerFrame()` 漏更新 `lastLiveFrameAt` 导致活跃思考/运行状态被误判为 `idle` 的问题。","Fixed AGY tabs failing to reattach promptly after restarting `agy` in Terminal (e.g. `agy resume`) and showing stale `Worked for ...` idle status while actively running: `ext.js` now immediately starts `watchPlanner()` and triggers `refreshAgy()` + `updateScreen()` when a headless tab's `.db-wal`/transcript changes, shortens visible-unfocused `refreshAgy()` polling from 60s to 10s, and updates `lastLiveFrameAt`/`lastLiveCmdsAt` on history-seeded live frames so status switches to `Working` immediately."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 17, items: {
      improved: [
        ["优化底栏步骤进度显示：当有多个步骤同时处于进行中（`in_progress`）时，底栏不再只显示单个序号（如 `1/3 steps`），而是准确列出并行中的步骤号（如 `1&2/3 steps`、`1&2&3/4 steps`，超过 3 个时紧凑显示为 `1&2+N/M steps`）；单步进行中也改为直接显示实际进行中的步骤序号。","Improved the footer steps indicator for parallel in-progress steps: when multiple steps are `in_progress` at once, the footer now displays all active step numbers (e.g. `1&2/3 steps`, `1&2&3/4 steps`, or compact `1&2+N/M steps` for 4+), and single active steps show their actual 1-based step index."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 16, items: {
      fixed: [
        ["彻底修复 `⌘R` /「重新载入以更新」后原生桥接卡死（发送消息卡在「正在发送给 Agent…」、`watch-planner` 不重启）与 macOS 中文输入法失灵的问题：`Bridge.swift` 的 `window.reload` / `window.reloadAll` 改为异步派发，不再在 `WKScriptMessageHandlerWithReply` 尚未回复前同步销毁页面弄坏 WebKit IPC；`WebController.swift` 在 `didCommit` 清理上一页残留子进程与命令队列、在 `didFinish` 将 `firstResponder` 重新交回 `WKWebView` 以防 `NSTextInputContext` 脱离；`ext.js` 补齐 `pageshow` 重置 `pageUnloading` 并将 `--send-iterm` 超时收紧至 20s。","Fixed `⌘R` / Reload to Update wedging the native bridge (messages stuck on Sending to Agent, planner watchers not restarting) and breaking macOS Chinese IME: `Bridge.swift` now dispatches `window.reload` / `window.reloadAll` asynchronously after `WKScriptMessageHandlerWithReply` completes, `WebController.swift` cleans up stale page jobs/procs on `didCommit` and restores `WKWebView` as `firstResponder` on `didFinish` so `NSTextInputContext` stays attached, and `ext.js` resets `pageUnloading` on `pageshow` and tightens `--send-iterm` timeout to 20s."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 15, items: {
      fixed: [
        ["修复开启回复翻译（「只显示译文」）时 AGY 与 Codex 回复完全没有流式输出的问题：AGY `plannerFrame` 与 Codex `codexLiveText` 的流式文本块同时带有 `whole: true` 和 `streaming: true`，原先渲染逻辑只看 `!p.whole` 判定是否流式，导致每一帧流式增量都被误当成已完成文本送去翻译并直接替换成占位 `…`；现统一按 `p.streaming || p.acpLive || stm` 识别流式状态，流式阶段实时逐字显示，结束后再翻译替换。","Fixed AGY and Codex live responses having no streaming output when reply translation (Translation Only) is enabled: streaming chunks from AGY `plannerFrame` and Codex `codexLiveText` carry both `whole: true` and `streaming: true`, and the renderer previously checked only `!p.whole`, hiding every streaming chunk behind `…` while queueing partial translations; TUI and GUI now gate translation on `!(p.streaming || p.acpLive || stm)` so streaming renders live and translates only after completion."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 14, items: {
      fixed: [
        ["彻底修复 AGY 思维链刚结束进入工具调用或翻译时闪烁/消失的问题：`agy_sessions.py` `_query_planner_frame()` 在上一步活跃思考刚完成且紧接着写入工具步时，先补发一次带 `done: true` 的完整终态帧；`ext.js` 收到 `clearFrame` 时不再立即清空 `rt.plannerFrame`，而是保留已完成的思维链直至 `applyMessages()` 写入持久化历史后再清除，并将 `syncHistoryPlannerFrame()` 移至 `applyMessages()` 之后执行，消除过渡空窗。","Fixed AGY thinking blocks flickering or disappearing when transitioning to a tool call or starting translation: `agy_sessions.py` `_query_planner_frame()` now emits the final `done: true` frame once when a tool step immediately follows a live planner step, and `ext.js` retains the completed `rt.plannerFrame` across `clearFrame` until `applyMessages()` persists the thinking block into `session.turns`."],
        ["大幅提速闲置 Codex 会话打开速度并修复打开大历史会话卡死黑屏 30 秒以上的问题：`codex.js` 停止在每次打开标签页时自动后台全量解压并解析整个 `.zst`/`.jsonl` 日志（改为按需在打开筛选时才构建），将 `preloadQuestions()` 延后到首屏渲染之后且对超大日志（`.zst` > 8MB / `.jsonl` > 32MB）改为按需扫描，为 `.zst` 归档会话新增 IndexedDB 历史缓存，将 `cx-origin` 持久化到 `localStorage`，并将 `readPage()` 单页回溯上限限制为 16MB 且对大页分片让出主线程。","Fixed opening idle Codex sessions hanging on a blank pane for 30+ seconds: `codex.js` no longer eagerly decompresses and parses entire multi-GB `.zst`/`.jsonl` rollouts in the background on every tab open (building filter history lazily on demand), defers `preloadQuestions()` until after first paint and skips eager full-file scans on huge rollouts, adds IndexedDB caching for `.zst` sessions, persists `cx-origin` in `localStorage`, caps `readPage()` backward scans to 16MB, and yields to the main thread when parsing large pages."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 13, items: {
      fixed: [
        ["修复开启「只显示译文」时思维链在翻译过程中整段突然消失（变成单个 `…` 和大片空白行）的问题：`translate.js` `thought()` 在译文尚在请求中时改为继续保留已展示的思维链原文，`live.js` 与 `gui.js` 不再将翻译中的思维链清空为占位空白，待译文到达后原地无缝替换为译文并照常支持点击切换原文。","Fixed thinking / chain-of-thought blocks suddenly vanishing into a single `…` and blank lines while being translated under Translation Only mode: `translate.js` `thought()` now keeps displaying the original thinking text while translation is in flight instead of blanking it out in `live.js` and `gui.js`, swapping in the translation seamlessly once ready."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 12, items: {
      fixed: [
        ["修复 AGY 运行状态行（如 `Working (22s · searching web for 2s ... ↓)`、`Working (32s · generating... ... ↓)`）中残留终端右对齐滚动箭头 `↓` 与一大段空白填充的问题：`agy_sessions.py` `parse_terminal_screen()` 与 `live.js` `agyWorkingActivity()` 统一剥离行尾独立 `↓`/`↑` 指示符并折叠多余连续空格，恢复紧凑清晰的状态展示。","Fixed AGY working status lines (such as `Working (22s · searching web for 2s ... ↓)` and `Working (32s · generating... ... ↓)`) leaking the terminal's right-aligned scroll arrow `↓` and wide blank padding: `agy_sessions.py` `parse_terminal_screen()` and `live.js` `agyWorkingActivity()` now strip trailing standalone `↓`/`↑` indicators and collapse extra whitespace."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 11, items: {
      improved: [
        ["为 Markdown 表格新增行内代码未转义竖线容错：当模型在表格单元格的行内代码（如 `` `12-01 14:57 | author` ``、`` `string | number` ``、`` `a || b` ``）中漏写 `\\|` 导致整行按 `|` 切分超出表头列数时，TUI、GUI 与 Markdown 文档预览会自动将闭合反引号内的未转义 `|` 补转义为 `\\|`，不再丢弃后半截内容，也不误伤任何合法表格或代码块。","Added Markdown table tolerance for unescaped pipes inside inline code spans (such as `` `12-01 14:57 | author` ``, `` `string | number` ``, or `` `a || b` ``): when a table row overflows the header column count, TUI, GUI, and Markdown document preview automatically escape unescaped `|` inside matched backtick spans so trailing cell content is no longer dropped, without affecting valid tables or fenced code blocks."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 10, items: {
      fixed: [
        ["打包发布 macOS 原生客户端修复（含 `WebController` 刷新直走 `showLocal` 修复 `⌘R` 后偶发原生桥接/输入法/拖拽卡死、`WebView` 拖放状态隔离修复拖图失效、以及 `⌘Q` 退出防卡死兜底），重启以更新即可生效。","Built and staged the macOS native app update with the `WebController` `showLocal` reload fix (preventing `⌘R` from wedging the native bridge, IME, and drag-and-drop), `WebView` drag-session isolation fix, and `⌘Q` quit-hang watchdog."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 9, items: {
      fixed: [
        ["修复在输入框右键选择「粘贴为纯文本」（或粘贴含 `\\r`、`\\r\\n`、Unicode 行/段分隔符 `U+2028`/`U+2029` 的短文本）后，后续输入被折到第 2 行第 0 列且缺少缩进、方块光标与中文输入法候选框却错位漂浮在第 1 行右侧的问题：macOS WebKit 的 `document.execCommand('insertText')` 会把剪贴板中的原始 `\\r` 原样写入 `<textarea>` 而不转成 `\\n`，导致 `wrapKeep()` 未切行而 WebKit 强制换到第 0 列；现已在 `insertClipboardText`、`pasteFromClipboard`、`TSU_CHAT_PASTE.text` 与输入框 `input` 路径统一将 `\\r\\n` / `\\r` / `\\u2028` / `\\u2029` 规范化为 `\\n`，并同步加固 `wrapKeep()` 按全量换行分隔符切行与偏移计算。","Fixed right-clicking Paste as Plain Text (or pasting short text containing `\\r`, `\\r\\n`, or Unicode line/paragraph separators `U+2028`/`U+2029`) causing subsequent input to wrap onto column 0 of the next line without indentation while the block cursor and IME candidate popup drifted off to the right on line 1: WebKit's `document.execCommand('insertText')` left raw `\\r` in `<textarea>.value` so `wrapKeep()` kept a single line while WebKit broke the line visually; clipboard insertion, paste handlers, textarea input sanitization, and `wrapKeep()` now normalize and split all line separators consistently."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 8, items: {
      fixed: [
        ["修复点击折叠条目（如上下文压缩摘要、工具折叠块等）时标题被向上顶走而不是原位向下展开的问题：`onTranscriptClick` 对所有带回合索引前缀的 `.grp`（不再仅限 `.ccg`）同步最新回合号以命中重绘后的锚点，并通过 `user` 滚动定位 + 下一帧二次校验将点击的标题牢牢钉在原屏幕纵坐标，确保内容始终原位向下展开。","Fixed clicking collapsible items (such as compaction summaries or tool groups) pushing the clicked heading upward instead of expanding downward in place: `onTranscriptClick` now normalizes shifted turn-index keys for all `.grp` elements (not only `.ccg`) and pins the heading's viewport Y position immediately and on the next animation frame in `user` scroll mode."]
      ],
      improved: [
        ["优化 AGY 压缩记录单行文案为更自然紧凑的表达：`● 已压缩 xM 上下文至 y，耗时 z`（英文 `● Compacted xM context to y, took z`）。","Refined AGY's single-line compaction label to a cleaner format: `● 已压缩 xM 上下文至 y，耗时 z` (`● Compacted xM context to y, took z`)."],
        ["大幅提速重启/重载后的 AGY 历史加载：IndexedDB 缓存改为 Stale-While-Revalidate + 增量 `--known-prefix` 复用（不再因 `.db-wal` 或日志变动 1 字节就整份作废重下 20MB 全量历史），重启后毫秒级秒开缓存内容并在后台仅拉取最后几 KB 增量。","Significantly sped up AGY history loading after app restarts/reloads: switched IndexedDB history caching to stale-while-revalidate with incremental `--known-prefix` deltas instead of discarding the entire cache whenever `.db-wal` or transcript mtime changes, painting cached turns immediately and fetching only the small delta in the background."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 7, items: {
      improved: [
        ["更新后「更新内容」默认改为在后台标签页静默打开，不再自动切走你正在看的会话；在「设置 › 通用 › 更新后打开更新内容」支持切换「后台打开」（默认）/「前台打开」/「不自动打开」，后台打开时保留未读圆点提示直至点开查看。","Changed post-update What's New to open quietly in a background tab instead of stealing focus from your active conversation; added Settings › General › Open What's New After Update (`Background tab` default / `Open & switch` / `Don't open`), keeping the tab indicator dot until viewed."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 6, items: {
      improved: [
        ["将 AGY 的上下文压缩记录改为对齐 Codex 风格的极简单行样式（`● 已压缩上下文 · N 步 · pre → post · 耗时` / `● Context compacted · ...`），去掉原本占两行的居中横线与副行，点击或 `ctrl+o` 仍可展开查看完整摘要。","Simplified AGY compaction entries into a crisp single-line Codex-style row (`● Context compacted · N steps · pre -> post · duration`), replacing the two-line centered divider while keeping click / `ctrl+o` summary expansion."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 5, items: {
      improved: [
        ["精简 AGY 压缩分隔条副行文案：去掉冗余的 `ctrl+o 查看摘要` / `ctrl+o to see summary` 提示字样（点击分隔条或按 `ctrl+o` 仍照常展开/收起摘要），同时在 SQLite 补全中兼容 `status=5` 的 `CHECKPOINT` 记录。","Cleaned up the AGY compaction divider subtitle by removing the redundant `ctrl+o to see summary` hint (clicking the divider or pressing `ctrl+o` still toggles the summary), and included `status=5` `CHECKPOINT` rows in SQLite synthesis."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 4, items: {
      fixed: [
        ["彻底修复重启或缓存升级时多标签并发加载大 AGY 会话互相饿死、再次触发「Studio AGY 历史记录读取超时」的问题：`ext.js` 新增 `runSerializedSessionLoad()` 将多个标签页的 `--session` 重载排队串行执行（避免 3 个大标签同时抢占单线程 JSONL 解压与原生桥接 `TSU_LOCAL.read` 导致分块读超时），同时将 `--session` 的 `exec` 与分块读超时放宽至 90s；同步修复 `Studio` 错误行出现后标签页状态灯未触发重绘仍停在绿点的问题（`live.js` `tabStatus` 补齐 `studioErrorLabel()` / `errorLabel()` / `reconnectLabel()`，`ext.js` `reset` 后立即补发 `status`）。","Fixed multiple large AGY tabs starving each other on cold restart or cache upgrade and hitting `Studio AGY 历史记录读取超时`: `ext.js` now serializes `--session` history loads across tabs via `runSerializedSessionLoad()` (preventing concurrent gzip/JSONL parsing and `TSU_LOCAL.read` bridge contention) and raises `--session` `exec` and per-chunk read timeouts to 90s; also fixed tabs staying green after a `Studio` load error by adding `studioErrorLabel()`, `errorLabel()`, and `reconnectLabel()` to `live.js` `tabStatus` and emitting `status` right after `reset`."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 3, items: {
      fixed: [
        ["补齐 AGY 会话的上下文压缩（`compact`）完整显示，与 Codex / Claude Code 对齐：`agy_sessions.py` 解析 `CHECKPOINT`（`step_type=23`，含未刷盘到 `transcript.jsonl` 的 SQLite 实时记录）并输出 `compact` 事件（含已总结步数、压缩前后 token、摘要 token、耗时与清理后的 Markdown 摘要，并在下一个 `PLANNER_RESPONSE` 到来时自动回填精确压缩后上下文 token）；对话区渲染居中 `── 已压缩上下文 ──` / `── Conversation compacted ──` 分隔条与副行统计，点击或 `ctrl+o` 可展开查看（支持翻译），并兼容回合中自动压缩的续接排版；同步接入实时 `compacting` 状态检测（SQLite 活跃 `step_type=23` 与终端状态行），压缩期间底栏显示紫色 `正在压缩上下文…` / `Compacting conversation…` 计时，标签页与侧栏图钉亮起紫色压缩状态灯。","Added full context compaction (`compact`) visibility for AGY sessions on par with Codex and Claude Code: `agy_sessions.py` now decodes `CHECKPOINT` (`step_type=23`, including not-yet-flushed SQLite rows right after `/compact`) into `compact` turns with summarized step count, pre/post context tokens, summary tokens, duration, and cleaned Markdown summary (backfilling exact post-compaction tokens from the next `PLANNER_RESPONSE`); the transcript renders a centered clickable `Conversation compacted` divider and wrapped stats line (expandable via click or `ctrl+o`, with translation and mid-turn continuation support); live `compacting` state from SQLite `step_type=23` and terminal status lines now drives the lavender footer indicator and purple tab/pin compact dot."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 2, items: {
      fixed: [
        ["修复多 `agy` 实例并存（如 Studio 无头 ACP 卡住后转到终端 `agy --resume` 继续）时，Vibing Studio 历史记录停在旧回合不再刷新的问题：`agy_sessions.py` 的 `branch_rows()` 与 `rows()` 遇到并发写入产生的损坏/交错 JSONL 行改为安全跳过而非整段抛 `JSONDecodeError` 中断，同时将 `.db` 与 `transcript.jsonl` 的步骤时间戳比对放宽至 ±2 秒容差，避免 1 秒时钟偏差导致后续回合被静默过滤。","Fixed AGY transcripts freezing on an older turn when an interactive terminal `agy --resume` continues a session alongside a stalled headless `agy acp` process: `agy_sessions.py` `branch_rows()` and `rows()` now skip torn/interleaved JSONL lines instead of raising `JSONDecodeError` and aborting the entire reload, and allow ±2s timestamp tolerance between SQLite `.db` and `transcript.jsonl` so 1-second rounding skew never drops subsequent turns."]
      ]
    } },
    { date: "2026-12-08", ver: "0.3.3", devBuild: 1, items: {
      improved: [
        ["AGY 额度查询优先改用官方 `agy usage --json`（`agy 1.5.26+`）：`agy_sessions.py` `weekly_quota()` 不再每次冷启动完整交互式 PTY `agy --settings` 抓状态行，秒出结果且零额外 Go 内存峰值（旧版 `agy` 自动回退原实现）。","Migrated AGY quota probing (`agy_sessions.py` `weekly_quota()`) to prefer the official `agy usage --json` subcommand on `agy 1.5.26+`, eliminating full interactive PTY cold starts and Go heap spikes while keeping the legacy PTY fallback for older versions."],
        ["优化 `agy 1.5.26+` 本地内部服务启用 CSRF 鉴权后的错误提示：调用 `/rename`、回退步骤或外部提问回答遇到 `unauthenticated: missing CSRF token` 时，改为清晰的中文操作提示（引导在 `agy` 终端使用 `/rename`、`/rewind` 或直接回复），并同步登记至上游追踪文档。","Improved error messaging when `agy 1.5.26+` rejects unauthenticated external calls to its local `LanguageServerService` (`unauthenticated: missing CSRF token`), replacing the raw RPC error with clear action-specific guidance for `/rename`, `/rewind`, and interactive prompts."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 31, items: {
      fixed: [
        ["修复 AGY 连续发消息时新消息短暂与上一条提问粘连、把中间刚收到的 Agent 回复吞掉几秒后才重新出现的闪烁问题：`agy_sessions.py` 改为用 `_recent_db_planners()` 将 SQLite `.db` 中最近 20 条已完成 `PLANNER_RESPONSE` 按 `step_index` 与 `transcript.jsonl` 归并去重（即使下一条 `USER_INPUT` 先于上一轮回复刷盘到 `transcript.jsonl`，也不会再被 `idx > max_logged_step` 过滤丢失）；`ext.js` 在 `send()` 结束后为流式 `latestText` / `latestThought` 保留 15 秒缓冲保护，避免 `transcript.jsonl` 刷盘前的一次增量 `load()` 瞬间抹掉已显示的回复。","Fixed a transient flicker when sending back-to-back messages in AGY where the new prompt briefly appeared glued to the previous prompt while swallowing the intervening agent reply for a few seconds: `agy_sessions.py` now merges the last 20 completed SQLite `.db` `PLANNER_RESPONSE` rows by `step_index` with `transcript.jsonl` (so a reply is preserved even when the next `USER_INPUT` flushes to `transcript.jsonl` first), and `ext.js` keeps streamed `latestText`/`latestThought` protected for a 15s grace window after `send()` completes so an intermediate reload never wipes out an already-rendered reply."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 30, items: {
      fixed: [
        ["修复 Vibing Studio 偶发「窗口还能滚动，但 `⌘R`、菜单栏重新载入页面和 `⌘Q` 退出全部失灵、只能强制退出」的顽疾：原生 `WebController.reloadPageNow()` 对 `loadSimulatedRequest` 载入的本地界面改为直接 `stopLoading()` + 重走 `showLocal()`（不再依赖 WebKit 易静默失效的 `webView.reload()`）并暴露 `window.reload` 桥接；`TSU_TERM.reload()` 移除 Studio 下 `persistAll()` 失败时的静默吞错、为 `reloadingPage` 增加 3 秒超时复位并优先走 `window.reload`；原生退出链路改为异步派发 `NSApp.terminate`、关闭隐藏 `standby` 窗口、防重入（二次 `⌘Q` 立即收尾退出）并在 `reply(toApplicationShouldTerminate: true)` 后增加 1.5 秒兜底，彻底杜绝退出卡死。","Fixed an intermittent freeze where the window could still scroll while `⌘R`, Window > Reload Page, and `⌘Q` all stopped working until Force Quit: native `WebController.reloadPageNow()` now stops loading and re-runs `showLocal()` directly for `loadSimulatedRequest` local UI pages (instead of relying on WebKit's flaky `webView.reload()`) and exposes `window.reload`; `TSU_TERM.reload()` no longer swallows reloads silently when `persistAll()` fails in Studio, resets `reloadingPage` after a 3s watchdog, and prefers `window.reload`; native quit now dispatches `NSApp.terminate` asynchronously from `performKeyEquivalent`, tears down the hidden `standby` window, handles re-entrant `⌘Q` immediately, and adds a 1.5s fallback watchdog after `reply(toApplicationShouldTerminate: true)`."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 29, items: {
      fixed: [
        ["修复 `Dev 27` 引入的超大 AGY 会话重载报「AGY 历史记录读取超时」的回归：将 `readAgy()` 的 `exec` 超时与分块 `fs.read` 超时解耦（`exec` 返回后立即清掉总计时器，每批分块独立 30s 超时，不再误伤纯内存 gzip 解压及远程 `ticket` 路径），并将解压解析让出切片由 5ms 放宽至 16ms 加快重启恢复。","Fixed a `Dev 27` regression where reloading very large AGY sessions threw `AGY 历史记录读取超时`: decoupled the `exec` timeout from chunked `fs.read` (clearing the `exec` timer on completion, using a per-chunk 30s timeout, removing the abort on in-memory gzip decompression and fixing remote `ticket` reads), and raised the JSONL parse yield slice from 5ms to 16ms for faster cold restarts."],
        ["修复终端挂载 AGY 会话在后台有 `1 task(s)` 任务时最新一轮回复已出却在 Studio 里丢失并卡在 `Working (stuck for ...)` 的根因：`agy_sessions.py` `history()` 新增 `_trailing_db_planners()`，当 `agy` 已将已完成的 `PLANNER_RESPONSE` 写入 SQLite `.db` 但尚未刷入 `transcript.jsonl` 时直接从 `.db` 补齐思考与回复正文并回填 `finalAt`；同时放宽 `parse_terminal_screen()`，在窄终端窗口省略右侧模型信息、仅保留 `? for shortcuts` / `esc to interrupt` 时仍能准确识别终端空闲帧。","Fixed terminal-attached AGY sessions missing the latest completed reply and staying stuck on `Working (stuck for ...)` while a background `1 task(s)` shell is running: `agy_sessions.py` `history()` now synthesizes trailing completed `PLANNER_RESPONSE` steps directly from SQLite `.db` whenever `agy` has not yet flushed them to `transcript.jsonl` (populating both thought/answer and `finalAt`), and `parse_terminal_screen()` now falls back to `? for shortcuts` / `esc to interrupt` footers in narrow terminal windows that omit the right-side model summary."]
      ],
      improved: [
        ["分离「Studio 自身错误」与「连接器/Agent 错误」两套语义错误色表与呈现：`studio.css` 独立定义 `--st-err-studio` / `--st-err-studio-fg` / `--st-err-studio-soft` / `--st-err-studio-dot` 与 `--st-err-agent` / `--st-err-agent-fg` / `--st-err-agent-soft` / `--st-err-agent-dot`（当前默认色值同 danger 系，便于后续按来源区分）；AGY / DSH 历史读取失败等 Studio 侧异常不再伪装成普通灰字 `note` 且误亮绿点，改为带 `Studio` 标签的红色错误行，并在标签页与置顶图钉上立即亮红灯（`.tab-studio-err-dot`）。","Separated Studio errors from Connector/Agent errors with dedicated semantic color tokens (`--st-err-studio*` vs `--st-err-agent*` in `studio.css`, currently sharing danger values so they can diverge independently): Studio-side load/timeout failures in AGY and DSH now render as `Studio`-badged error rows instead of plain gray notes and immediately show a red status dot (`.tab-studio-err-dot`) on tabs and pinned rows rather than a green idle dot."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 28, items: {
      fixed: [
        ["修复 AGY `Web Search(...)` 工具调用标题折行时续行顶格到 `●` 圆点下方未对齐的问题：为折行后的第 2 行及后续行补齐 2 格悬挂缩进，与首行 `Web` 及下方 `⎿` 对齐。","Fixed AGY `Web Search(...)` tool-call header continuation lines starting at column 0 under the `●` bullet instead of hanging-indented by 2 spaces under `Web` and `⎿`."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 27, items: {
      fixed: [
        ["修复运行中状态栏 `Working (XXs)` 偶发跳秒（如 `25s → 27s → 29s`）的问题：AGY / DSH 的耗时显示与 `stuck for` 改用整秒向下取整（避免 `fmtDur` 的 `Math.round` 在 `.5s` 抖动跳秒）；`tick()` 与 `ext.js` `follow()` 改按真实耗时秒数（`Math.floor((now - started) / 1000)`）而非墙钟整秒触发重绘以消除相位差；将 AGY 秒表推送移出 `loading || checking` 阻塞路径（大记录重载不再卡住计时），并在 120ms `updateWorkingSpinner()` 中按耗时秒边沿直接轻量刷新底栏，覆盖全部连接器。","Fixed `Working (XXs)` timer occasionally skipping seconds (e.g. `25s -> 27s -> 29s`): floored AGY/DSH live elapsed seconds and `stuck for` instead of rounding at `.5s` inside `fmtDur`, keyed `tick()` and `ext.js` `follow()` repaints on elapsed seconds rather than wall-clock seconds to eliminate phase-beat skips, moved AGY's clock tick above the `loading || checking` guard so transcript reloads no longer freeze the timer, and synced the 120ms footer spinner loop to trigger a lightweight footer repaint right on each elapsed-second boundary across all connectors."],
        ["修复终端挂载的 AGY 会话已回复空闲却在 Studio 里卡住不更新并持续显示 `Working (stuck for ...)` 的多处根因：`parse_terminal_screen()` 改为回溯末尾 6 行非空内容识别折行状态栏、支持右缘截断的后台任务状态（如 `runn`）与 `[─━―]` 分隔线，并在底栏出现 `? for shortcuts` 且无 `esc to interrupt` 时避免盲文字符误判忙碌；当终端帧确认空闲或末轮已有完整 `finalAt` 回复（即使后台挂着 `1 task(s)` shell）时，不再被残留 `summaryWorking` / `cascadeWorking` / 过期 `plannerFrame` 或 `runningCommands` 锁死在 `Working`；终端从忙转闲时强制刷新 `revision`，运行中停滞超 15 秒自动复检（45 秒清空 `knownSource`），`load()` 异常时重置增量缓存并打日志，并为 `readAgy()` 的分块 `fs.read` 与 gzip 解压补齐 `AbortSignal` 45 秒超时保护防止 `loading` 永久死锁。","Fixed terminal-attached AGY sessions staying stuck on `Working (stuck for ...)` and missing replies after finishing in the terminal: `parse_terminal_screen()` now scans the last 6 non-empty lines for wrapped footers, recognizes edge-truncated background task statuses (e.g. `runn`) and `[─━―]` dividers, and honors `? for shortcuts` idle footers; `ext.js` no longer lets stale `summaryWorking`/`cascadeWorking` (such as an active background `1 task(s)` shell) or stale `plannerFrame`/`runningCommands` (>5s) override a confirmed idle terminal frame or completed last turn (`finalAt >= last.at`); added forced reload when `terminalWorking` flips idle, periodic 15s stagnant-working re-checks (45s `knownSource` reset), cache reset on `load()` failure, and 45s `AbortSignal` timeouts on `readAgy()` `fs.read` chunks and gzip decompression to prevent permanent `loading` deadlocks."]
      ],
      improved: [
        ["底栏 `N Steps Done!` 完成嘉奖提示的保留时长由 `10s` 延长至 `1 分钟`（期间出现新步骤时立即切回 `1/N steps`，打开任务弹窗时照常保持不消失）。","Extended the footer `N Steps Done!` completion hold duration from `10s` to `1 minute` (still clears immediately as soon as new pending steps appear, and stays open while the tasks popover is expanded)."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 26, items: {
      fixed: [
        ["修复中文 Markdown 粗体包含行内代码时 `**` 错位裸露的渲染 Bug（如 `**大头确实是 `agy` 本身**（说明）` 被错挪为 `特性（**不是`）：`cjkEm()` 改为按精确反引号长度将行内代码替换为占位符后，在整行上用 `**` 分隔符栈配对并处理紧邻中文标点，同步支持粗体内单星号 `*`、反斜杠转义、未闭合孤立 `**` 与多反引号围栏代码块。","Fixed a Markdown bold rendering bug where inline code inside CJK bold spans caused `**` delimiters to pair out of phase and shift past adjacent punctuation: `cjkEm()` now masks inline code spans with exact backtick run matching before pairing `**` across the full line with a delimiter stack, also preserving literal single `*`, backslash escapes, unmatched `**`, and multi-backtick fenced blocks."]
      ],
      improved: [
        ["建立统一语义色表、圆角阶梯与浮层细线/玻璃 Design Tokens：在 `studio.css` `:root` / `html.light` 正式定义 `--st-accent`（补齐此前 `clips.css` / `devices.css` / `eco.css` / `rdp.css` / `ccinfo.css` / `vsplit.css` 引用但未定义导致退回写死 `#0a84ff` 的缺口，自动跟随各配色方案的 `--st-focus` 以及 Claude / macOS 风格覆写）、`--st-accent-fg` / `--st-on-accent` / `--st-accent-soft` / `--st-accent-ring`、`--st-info` / `--st-success` / `--st-warn` / `--st-warn-fg` / `--st-danger` / `--st-danger-fg` / `--st-dnd`、`--st-mark-fav` / `--st-mark-flag` / `--st-mark-both`、`--st-brand-claude` 与同心圆角 `--st-r-xs..xl` / `--st-r-pill`，并收拢 `studio.css`、`clips.css`、`askpop.css`、`macos.css` 中的散落硬编码色值。","Introduced unified semantic color, concentric radius, and surface/glass design tokens (`--st-accent` linked to `--st-focus`, `--st-on-accent`, `--st-info`, `--st-success`, `--st-warn`/`--st-warn-fg`, `--st-danger`/`--st-danger-fg`, `--st-dnd`, `--st-mark-fav`/`--st-mark-flag`, `--st-brand-claude`, and `--st-r-xs..xl` / `--st-r-pill`) with `html.light` contrast tuning and `macos.css` linkage, fixing six stylesheets that previously fell back to hardcoded `#0a84ff` because `--st-accent` was undefined, and migrating scattered hex values across `studio.css`, `clips.css`, and `askpop.css`."],
        ["优化 Vibing Studio 侧 `agy` 进程内存与生命周期：`agy_acp.py` 默认按宿主内存注入 Go 软上限 `GOMEMLIMIT`（<=18 GB 为 `512MiB`、<=38 GB 为 `768MiB`、更高为 `1024MiB`，不覆盖用户显式设置）；分离真实 RPC 活跃时间 `last_io` 与后台轮询节流，新增 `session_mcp.py` 排除的子进程检测，支持 5 分钟静默自动清理漏终态的 `background` `toolCallId`、旧代退位 worker 2 分钟无活回收、30 分钟零 I/O 且 transcript 未变且无活跃子进程的僵尸硬回收（`terminate` 超时 3 秒兜底 `kill`）；`ext.js` 将 `weekly_quota` PTY 探针间隔由 5 分钟放宽至 15 分钟（失败 3 分钟）、后台隐藏窗口跳过并通过 `localStorage` 跨窗口共享冷却与结果。","Optimized Vibing Studio's `agy` process memory and lifecycle: `agy_acp.py` now sets an adaptive Go soft memory limit via `GOMEMLIMIT` (`512MiB` on <=18 GB hosts, `768MiB` on <=38 GB, `1024MiB` above, preserving explicit user overrides), separates real RPC activity (`last_io`) from background polling, detects live non-MCP child processes to clear leaked `toolCallId`s after 5m quiet, retires superseded generation workers after 2m quiet, and enforces a 30m zombie safeguard when transcript mtime and child processes are idle (with 3s `SIGKILL` escalation); `ext.js` throttles `weekly_quota` PTY cold-starts from 5m to 15m (3m retry), skips while hidden, and shares cooldown and results across windows via `localStorage`."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 25, items: {
      improved: [
        ["通知中心点击「全部清除」或清空最后一条/最后一组通知后直接收起弹窗，不再滞留「没有通知」空卡片（原本为空时主动点击铃铛仍正常显示空态提示）。","Notification Center now closes automatically after clicking `Clear All` or dismissing the last remaining notification/group instead of lingering on an empty `No Notifications` card (opening the bell when already empty still shows the empty state)."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 24, items: {
      improved: [
        ["拆分「专注模式」（是否打扰）与「通知详细度」（推送范围），并在控制中心与「设置 › 通用」同步提供「推荐 / 最详细」切换：默认「推荐」仅推送后台会话（自动屏蔽当前可见窗口中的前台标签页、同屏可见分屏面板、重复打开的可见副本以及跨窗口前台可见会话的完成、等待确认、请求异常与未送达通知横幅；窗口最小化/完全遮挡或切换到后台标签后正常推送），「最详细」保留前台与后台全部推送；同时补齐「等待确认」在应用前台时的系统通知去重与重载防误弹。","Separated Focus mode (interruption control) from Notification detail (scope) in both Control Center and Settings > General with `Recommended` (default) and `Most detailed` options: `Recommended` only notifies background sessions and suppresses alerts for any session currently displayed in a visible active tab, side-by-side split pane, duplicate pane, or visible sibling Studio window (covering completion, waiting, API errors, and live unsent failures; error telemetry still records to SQLite), while `Most detailed` notifies all foreground and background sessions; also deduplicated native OS waiting notifications while Studio is focused and prevented reload burst alerts."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 23, items: {
      fixed: [
        ["移除顶栏控制中心图标右上角多余的蓝/紫角标圆点（专注/勿扰模式下不再显示易误认为未读通知的圆点，状态保留在悬停提示与右侧通知铃铛上）。","Removed the extraneous blue/purple corner badge dot on the titlebar Control Center button so Focus/Do Not Disturb modes no longer look like an unread notification badge (status remains in the tooltip and on the Notifications bell)."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 22, items: {
      fixed: [
        ["修复切换标签组聚焦模式时标签栏右侧图标横向跳动的问题：将条件显隐的「向右拆分」（`split`）与「切换标签组」（`switch-group`）按钮移至消息筛选/内容密度按钮左侧，使「筛选」「内容密度」「聚焦」与「更多（`···`）」始终锚定在右端固定位置（0px 位移），同步修复单分组下退出聚焦时原位误点分屏及长按聚焦拖拽预览锚点偏移 26px 的问题。","Fixed tab-bar action buttons shifting horizontally when toggling tab-group focus mode: moved conditional `split` and `switch-group` buttons to the left of the message/density filter icons so filter, density, focus, and more (`···`) stay anchored at exact right-edge positions (`0px` shift), also preventing accidental split clicks when exiting single-group focus and fixing the 26px anchor offset during long-press focus drag preview."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 21, items: {
      fixed: [
        ["修复 Antigravity（AGY）后台/无头会话按 `Esc` 报「该会话没有在终端前台运行」且无法停止的问题：支持扫描全部活跃及旧代 `agy-runs` 锁文件、为 ACP 通信增加 3 秒超时并支持在尚未完成 `session/resume`（`loaded=false`）或卡死时直接向子进程发 `SIGINT`；补齐非前台终端（`pgid != tpgid`）与外部独占后台 `agy` 进程（`tty=??`）的中断信号发送（对多会话共享进程保持安全提示不误杀）；若 1.2–25 秒内仍未停下，再次按 `Esc` 自动升级为 `--force` 强制中断（兼容旧版已运行的 ACP 守护进程）。","Fixed Antigravity (AGY) background/headless sessions failing on `Esc` with a terminal-foreground error: scans all active and retired `agy-runs` markers, adds a 3s socket timeout for ACP interrupt calls, signals `SIGINT` when `session/resume` is stuck unloaded or the socket is unreachable, interrupts non-foreground terminal (`pgid != tpgid`) and exclusive external background `agy` processes (safely refusing to kill shared multi-session processes), and escalates a second `Esc` (within 1.2–25s) to `--force` (including compatibility with already-running ACP owners)."],
        ["修复 AGY 无头会话已完成回复后偶发残留 `Working / stuck for ...` 假忙碌死锁：`syncHistoryPlannerFrame()` 与 `follow()` 在确认无活跃持有进程后自动清理残留的 `plannerFrame` 与 `runningCommands`；按 `Esc` 若检测到已无任何存活进程，改为直接返回 `idle` 同步清掉假忙碌状态并提示「会话已空闲，已同步状态」。","Fixed ghost `Working / stuck for ...` state on finished headless AGY sessions: `syncHistoryPlannerFrame()` and `follow()` now clear orphaned `plannerFrame` and `runningCommands` once no live owner process holds the session, and pressing `Esc` on an already-idle session cleanly resets stale UI flags and reports status synced instead of throwing a terminal error."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 20, items: {
      improved: [
        ["彻底升级通知横幅与通知中心卡片内容密度：修复此前仅调用空实现 `rt.tail()` 导致所有连接器完成通知正文空白、只剩泛泛「回复已完成」的问题；改为直接从刚完成的轮次提取真实最终回复摘要（自动清洗 Markdown 链接/标题/代码块噪声并脱敏主目录路径）及执行统计（耗时、实际改动文件名、命令数、子任务数、失败项），等待确认通知同步提取待执行命令或提问正文，异常通知提取 HTTP 状态码并脱敏。","Upgraded notification banners and Notification Center cards with real actionable content: fixed blank completion bodies caused by calling unimplemented `rt.tail()`, extracting the actual final reply excerpt (Markdown syntax cleaned & home paths scrubbed) plus concrete turn stats (duration, edited file names, commands, subagents, failures), pending tool command/question text for waiting alerts, and HTTP status codes for API errors."],
        ["调整会话通知信息层级（对齐 macOS 信息/邮件习惯）：首行加粗直接展示会话标题（不再浪费在「回复已完成」），次行按需展示低调统计条或带琥珀/红色微着色的状态行（`等待你的确认 · 运行命令` / `请求异常 · HTTP 429` / `消息未送达`，纯闲聊轮次省略废话副标题），正文扩展至最多 3 行可读摘要；同步升级系统原生通知文案与控制中心「预览横幅」，并加上 `loadingSession` 误触发保护与更从容的停留时长（普通 6s / 紧急 8.5s）。","Flipped session notification hierarchy after macOS Messages/Mail: bold line 1 now shows the session title directly (dropping filler `Turn completed`), line 2 shows concise dim work stats or subtle amber/red status (`Awaiting confirmation · Command` / `Request error · HTTP 429`, omitted for quick text-only turns), and body expands to a crisp 3-line readable preview; updated native OS notifications and the Control Center test banner to match, added a `loadingSession` false-trigger guard, and tuned banner dwell times (`6s` / `8.5s`)."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 19, items: {
      improved: [
        ["重做 `Agent Sessions` 简洁模式悬停 Token 条为「实底贯通整行」：移除 `.terminal-style-ui` 类导致的透明背景透字问题（改为与当前行悬停/选中态完全一致的 100% 不透明实底、细描边与轻投影）；由原先割裂在侧栏边线外的小尾巴改为从行首直接贯通跨过侧栏分隔线的完整连续悬浮条（原位保留圆点/图标、自动展开被截断的完整标题、仅显示一次相对时间不重复，再用细竖线无缝衔接分级着色的 `in+out+cache`），保持零动画瞬时响应与 `pointer-events: none` 全穿透点击，左右侧栏停靠均适配。","Redesigned the compact `Agent Sessions` hover token flyout into a single seamless, fully opaque continuous bar: fixed the transparent bleed-through caused by `.terminal-style-ui` (now matching the exact solid hover/active row surface with a hairline ring and subtle shadow), removed the duplicated relative timestamp, and extended the hovered row itself smoothly across the sidebar divider—keeping icon/title/time pixel-locked (while naturally revealing truncated titles) followed by a subtle vertical hairline and rank-colored `in+out+cache`, with zero animation, full click-through, and right-sidebar support."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 18, items: {
      improved: [
        ["重做底栏额度弹窗趋势图排版与坐标轴：由并排双列改为上下两行全宽堆叠（上行 `this week / 7d`，下行 `24h / 1h`），严格锁定与下方明细文字完全一致的宽度，彻底去除图框圆角（直角细线边框 `border-radius: 0`）；默认仅绘制主 `weekly` 单条纯单色曲线（不再混画 `5h` 与 `Third-party`，悬停或点击下方对应行仍可按需切换预览单条曲线）；修复 `this week` 横轴语义为完整 7 天周期 `[reset - 7d .. reset]`（无重置时间时回退本地周一 `00:00` 至下周一 `00:00`），曲线从左侧起点画至当前时刻并保留右侧剩余周期空白与 `now` 虚线标记；将切换标签移至图框上方避免压线，并在图框底部补齐对齐刻度的横向日期/时间轴标。","Rebuilt the footer quota popover trend charts layout and axes: stacked the two charts in two full-width rows (`this week / 7d` on top, `24h / 1h` below) locked to the exact width of the text rows beneath with sharp rectangular frames (`border-radius: 0`). Plots only the primary `weekly` monochrome curve by default (no `5h` or `Third-party` clutter; hovering or clicking any quota row still previews/pins that single series on demand). Fixed `this week` to span the full 7-day cycle `[reset - 7d .. reset]` (falling back to local Monday `00:00` through next Monday `00:00`) so usage progresses from the left edge to `now` with remaining week space open on the right. Moved inline mode toggles strictly above the plot area to prevent overlap and added aligned horizontal date/time axis ticks and labels below each chart."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 17, items: {
      improved: [
        ["重写底栏额度弹窗迷你趋势图：去掉所有彩色曲线、色点、外部标题栏与行悬停 `title` 提示，完整恢复原本 5 列等宽对齐与紧凑弹窗宽度；将两张纯单色小图（`50px` 高、角标内嵌）移至文字上方，左图默认 `this week`（按周重置周期起点，缺省回退周一 `00:00`；点击切换 `7d`），右图默认 `24h`（点击切换 `1h`），悬停时在曲线交点旁直接浮现单色数值与时间读数。","Redesigned footer quota popover sparklines: removed all multi-color lines, dots, outer chart headers, and noisy row hover `title` tooltips, restoring the original 5-column monospace grid alignment and compact popover width. Placed two minimal monochrome mini-charts (`50px` tall with embedded corner labels) above the text rows—left defaults to `this week` (from weekly cycle start, fallback Monday `00:00`, click to toggle `7d`) and right defaults to `24h` (click to toggle `1h`)—showing a compact readout pill directly at the hovered curve intersection."],
        ["`Agent Sessions` 宽列表在「活跃」右侧新增可排序的「最近打开」列（支持从本地历史记录回补旧打开时间，并加入 `··· › 排序`）；简洁模式下悬停任意会话行即刻在右侧展开零动画单行 Token 条（紧凑 `in+out+cache` 带 `+` 号分级着色显示与活跃时间）。","Added a sortable `Opened` (`最近打开`) column right of `Active` in wide `Agent Sessions` (backfilled from local browsing history and added to `··· › Sort`). In compact mode, hovering any session row instantaneously extends a zero-animation single-line `in+out+cache` flyout (colored by rank with `+` separators and activity time) flush to the right edge."],
        ["极简收藏与 Flag 标记：去掉对话消息上的全部边框与左右竖线，仅将行首圆点（`.tdot`）或提问箭头（`❯`）染成粉色（收藏）或橙色（Flag），同时命中时双色渐变显示。","Simplified transcript favorite and flag indicators: removed all borders and side bars, tinting only the leading reply dot (`.tdot`) or prompt chevron (`❯`) in pink (favorite) or orange (flag), with a split gradient when both are active."],
        ["修正控制中心与通知卡片圆角为严格的 macOS 桌面同心圆角与紧凑比例（控制中心外 `13px` / 内距 `6px` / 内卡 `7px` / 选项 `4.5px`，通知卡 `11px` / 图标 `7px`），去掉臃肿大圆角感。","Tightened Control Center and Notification cards to true concentric macOS desktop radii and proportions (`13px` outer / `6px` padding / `7px` inner tile / `4.5px` row; `11px` notification card / `7px` icon)."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 16, items: {
      added: [
        ["新增 macOS 风格「控制中心」与「专注模式（Focus）」：在标题栏通知铃铛左侧加入经典双滑块图标（支持右键标题栏显隐），展开轻量毛玻璃 Bento 面板，支持一键切换「标准（全部横幅）」「专注（仅等待确认与异常）」「勿扰（全部静默，铃铛显示静音斜线并同步抑制原生提醒与 Dock 弹跳）」，并附带「系统推送」开关、「预览横幅」即时试弹与「外观（自动 / 浅色 / 深色）」快切。","Added a macOS-style Control Center with Focus modes right beside the titlebar notification bell (two stacked toggle pills, toggleable from the titlebar context menu). Opens a frosted-glass bento popover offering `Standard` (all banners), `Focus` (waiting & errors only), and `Do Not Disturb` (silent, crossed bell icon, suppresses native notifications & Dock bounce), plus quick `OS Alerts`, ephemeral `Test Banner`, and `Appearance` (`Auto / Light / Dark`) controls."],
        ["新增右上角自动弹出通知横幅（Banner）：新会话完成、等待确认、API 异常或投递失败到达时，按当前专注模式从右上角滑出同款毛玻璃通知卡片（不抢占键盘焦点，最多同时叠放 3 条）；普通通知停留 5 秒、等待/异常停留 7.2 秒后自动静默收进通知中心保留未读，悬停自动暂停倒计时，点 `×` 立即归档，点卡片直达会话并清除，展开通知中心时自动收起重复横幅。","Added automatic transient top-right notification banners reusing the frosted-glass notification cards without stealing keyboard focus (up to 3 stacked). Governed by the active Focus mode, banners stay 5s (7.2s for waiting/errors) and retire quietly into the Notification Center keeping items unread; hovering pauses the countdown, clicking `×` archives to SQLite history, clicking the card jumps straight to the session, and opening Notification Center clears duplicate banners."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 15, items: {
      improved: [
        ["按 macOS 原生通知中心重做右上角通知浮层：通知即未读，彻底移除蓝色未读数字胶囊、「全部 / 未读 / 会话 / 系统」筛选栏、「已收起 N」入口、底部数据库保留文案、已读圆点与多余标签（清除后的通知仍静默永久存入本地 SQLite 作为未来「通知历史」，暂不开放 UI）；改为独立毛玻璃圆角悬浮卡片（左侧 36px 圆角方形来源图标、自然相对时间、悬停左上角浮现圆形 `×` 滑出清除、点击直达会话并清除），同一来源多条通知自动叠成卡片栈，点击可展开/收起或整组清除。","Redesigned the top-right Notification Center after macOS: notifications mean unread only—removed the blue count pill, `All / Unread / Sessions / System` tabs, `Archived` toggle, database-retention footer, read-dot toggles, and clutter tags (dismissed items still archive silently in SQLite without deletion for a future History view). Replaced the boxy dialog with independent frosted-glass floating cards (36px squircle app/source icons, natural relative timestamps, hover top-left circular `×` with slide-out animation, click-to-jump-and-clear) and automatic per-source card stacking with expand/collapse and group clear."],
        ["在 `Agent Sessions` 标题右侧新增 macOS 胶囊式「简洁 / 完整」双图标切换器：简洁模式共享窄侧栏宽度记忆（默认 `250px`，隐藏 Token 列），完整模式记忆独立宽侧栏宽度并展示完整 `in / out / cache / 活跃` Token 履历列；同时调换左侧活动栏前两位顺序，`Agent Sessions` 回到首位（默认视图），`Tabs` 位于第二位。","Added a macOS pill-style `Compact / Full` segmented icon switcher right next to the `Agent Sessions` title: `Compact` shares the narrow sidebar width memory (`250px` default, hides Token columns) while `Full` keeps its own wide width memory with `in / out / cache / Active` Token ledger columns. Swapped the top two Activity Bar icons back so `Agent Sessions` is first (default) and `Tabs` is second."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 14, items: {
      improved: [
        ["`Agent Sessions` 固定为原生宽列表（Token 履历视图）：移除 `···` 菜单中多余的「宽列表（Token 履历）」开关，切入 `Agent Sessions` 即默认启用宽栏记忆与 Token 列，切至 `Tabs` 等其余视图时自动恢复窄栏记忆并停止后台履历轮询。","Made `Agent Sessions` inherently wide (with Token ledger columns always on): removed the redundant `Token ledger columns` toggle from `···`; switching to `Agent Sessions` automatically uses wide-sidebar width memory, while `Tabs` and other views restore narrow width memory and pause ledger polling."],
        ["将 `Tabs` 与 `Agent Sessions` 顶栏的 `···` 按钮移回最右侧对齐（与其他主侧栏视图一致，菜单右对齐向下展开），并为 `···` 顶部菜单项补齐原生图标（`排序`、`按工作目录显示`、`新建文件夹…`）。","Aligned the `···` button to the far right edge in both `Tabs` and `Agent Sessions` headers (matching other primary sidebar views, with right-aligned dropdown menus) and added crisp native menu icons for `Sort`, `Group by directory`, and `New Folder…`."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 13, items: {
      added: [
        ["额度弹窗新增「过去 1h」与「过去 24h」横向趋势图：点击底栏剩余额度时在明细下方并排绘制交互式 SVG 曲线（支持悬停擦洗读数、点击色点行聚焦单条曲线、自动标注重置竖线），覆盖 `quota-history.jsonl` 中记录的所有连接器（Antigravity、Claude Code、Codex、pi、DSH、Paimon），并在「设置 › 用量」新增「额度弹窗趋势图」开关（默认开启）。","Added side-by-side `Last 1h` and `Last 24h` interactive SVG trend charts inside the footer quota popover (hover scrub readouts, click-to-focus series rows, reset markers) for all connectors logged in `quota-history.jsonl` (Antigravity, Claude Code, Codex, pi, DSH, Paimon), with a default-on `Quota Popover Trend Charts` toggle under Settings › Usage."],
        ["左侧活动栏拆分为独立的「标签（`Tabs`）」与「`Agent Sessions`」：`Tabs` 位于首位（默认视图），直接展示清爽的垂直标签组列表（仅保留 `Tabs ···` 顶栏，默认命名为「视图组 1」「视图组 2」，移除冗余计数与粗体）；原 `Agents` 更名为 `Agent Sessions` 位于第二位，顶栏左侧仅留标题与 `···`，右侧保留自适应搜索框。","Split the left Activity Bar into `Tabs` (first & default view: clean vertical tab groups with only `Tabs ···`, default `Group 1` / `Group 2` names, no counts or bold weights) and `Agent Sessions` (second view replacing `Agents`, with `Agent Sessions ···` on the left and responsive search on the right)."],
        ["全局持久化通知中心迁至窗口标题栏最右侧（标签页概览图标右侧）：按来源区分会话通知（带连接器图标与点击直达会话）与系统通知，支持「全部 / 未读 / 会话 / 系统」筛选、单条已读/未读圆点切换（展开不再自动清空未读）、「全部已读」与非破坏性「收起」；全部通知永久保存在本地 SQLite `notifications` 表中不自动删除，首次升级自动迁移旧通知并附带预览示例。","Relocated the global persistent Notification Center to the far right of the window titlebar (right of Tab Overview): organized by source (`session` with connector logo and click-to-jump, plus `system`), with `All / Unread / Session / System` tabs, per-item read/unread dot toggles (opening no longer auto-clears unread), `Mark all read`, and non-deleting archive; backed permanently by a local SQLite `notifications` table (zero deletes) with legacy migration and preview seeds."],
        ["新增脱敏 API 错误系统日志（SQLite `SCHEMA_VERSION = 4` 增量迁移，保留全部已有会话记录）：自动扫描 AGY / Claude Code / Codex API 错误并实时记录会话报错，入库前自动脱敏本机路径、邮箱、Bearer Token 与 API Key；在「活动监视器」新增 `API 错误` 页签用于汇总与排查。","Added redacted API error logging (additive SQLite `SCHEMA_VERSION = 4` migration preserving existing session rows): scans AGY, Claude Code, and Codex API errors plus live session failures while redacting home paths, emails, Bearer tokens, and API keys; surfaced under a new `API Errors` tab in Activity Monitor."]
      ],
      improved: [
        ["主侧栏宽度记忆拆分为宽 / 窄两组：`Agent Sessions` 独立记忆宽栏尺寸，其余视图（`Tabs`、连接器、搜索、应用、文件）共享窄栏宽度记忆（默认 `250px`），切换视图不再互相拉宽或压扁。","Split primary sidebar width memory into wide and narrow groups: `Agent Sessions` keeps its own wide width while all other views (`Tabs`, Connectors, Search, Apps, Files) share a separate narrow width memory (`250px` default)."],
        ["精简 `Agent Sessions` 顶栏与 `···` 菜单：移除激活按钮的灰色圆角框，将「排序」子菜单、「按工作目录显示」（默认关闭）与「宽列表（Token 履历）」收进 `···` 顶部菜单组，并移除两个视图底部多余的「刷新」「全部折叠」「隐藏主侧栏」。","Decluttered the `Agent Sessions` header and `···` menu: removed the gray pressed box on active buttons, moved `Sort`, `Group by Working Directory` (default off), and `Wide List (Token History)` into the top group of `···`, and dropped the redundant bottom `Refresh` / `Collapse All` / `Hide Primary Sidebar` items."],
        ["底栏 `N Steps Done!` 完成提示停留时间延长至 10 秒并支持点击打开任务列表（浮层打开期间保持显示，关闭后自动收起），同时修正内部计时器清理位置。","Extended the footer `N Steps Done!` completion pill to stay visible for 10 seconds and made it clickable to open the task list (staying anchored while the popover is open, hiding on close), fixing the unmount timer cleanup."],
        ["右侧辅助侧栏 `History` 标签页升级为可点击跳转的轮次 / 里程碑时间线：支持「全部 / 改文件 / 命令 / 错误」筛选、上下文压缩分隔线、`···` 菜单倒序排列 / 跳到最新一轮，以及可选展开任务与后台详情。","Upgraded the secondary sidebar `History` tab into a clickable turn & milestone timeline (`All / Edits / Commands / Errors` filters, compaction dividers, reverse order / jump to latest in `···`, plus optional task & background details)."],
        ["优化检查更新弹窗文案与换行：去除标题末尾句号，并将版本号移至副文案且使用不换行空格，避免 `Dev` 与编号被错误拆行。","Polished update-check alert copy and line breaks: stripped trailing periods from titles and placed the version tag in the subtitle with non-breaking spaces so `Dev` and its build number never wrap apart."],
        ["调整对话内收藏与 Flag 的高亮边框：去掉上下横线，仅保留左右两侧细竖线（同时收藏与标记时左右双线并排分层），视觉更干净轻盈。","Refined transcript favorite and flag highlight borders: removed top and bottom lines leaving only crisp left and right vertical bars (cleanly layered when favorite and flag overlap)."]
      ],
      fixed: [
        ["修复「历史记录」页面（`⌘Y`）及 macOS 菜单图标错误与记录不完整问题：补齐 AGY / DSH 连接器实时标志与内置页面图标（解决 AGY 会话误显示灰色时钟图标的问题），全面记录打开的文件（含跨天切回、分屏组、`Files` 卡片、Quick Look 与外部打开方式）、内置页面（如「更新内容」「设置」「活动监视器」等）与网页访问，保持「今天访问」默认展开，并一次性从已访问链接回补历史记录。","Fixed wrong icons and incomplete visit tracking on the `History` page (`⌘Y`) and macOS History menu: wired live AGY/DSH connector logos and built-in page icons (fixing gray clock icons on AGY sessions), recorded files (including cross-day tab switches, split groups, `Files` card, Quick Look, and external open-with), built-in pages (Release Notes, Settings, Activity Monitor, etc.), and web URLs, kept `Today` expanded by default, and backfilled prior visited links once."],
        ["修复 `Agent Sessions` 侧栏「置顶」分组与各连接器在 `活跃 ↓` 及 Token 排序下顺序错乱的问题：「置顶」组不再只按置顶时间排序，改为统一遵循当前排序维度与「活跃会话置前」，并与行内 `活跃中` 展示状态严格一致，杜绝 `活跃中` 穿插在 `3小时前` / `1天前` 之间的情况。","Fixed misordered rows inside the `Pinned` section and connector lists under `Active ↓` and token sorting in `Agent Sessions`: `Pinned` now follows the active sort mode and `Keep active sessions first` (aligned 1:1 with the displayed `Active` badge) so active sessions never interleave with `3h ago` / `1d ago` entries."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 12, items: {
      added: [
        ["新增单会话通知中心：在 Agent 标签栏分屏图标右侧加入铃铛 SVG 按钮与右上角未读圆点（每个会话独立计数与已读状态），点击从会话右上角向下展开与底部浮层风格一致的通知卡片面板，支持单条忽略、一键清除全部，以及对未送达消息执行查看定位、重试、取回草稿与移除；同时将原本常驻对话底部的「N 条消息未送达 · 查看」提示迁入通知中心，不再污染对话正文。","Added a per-session Notification Center: placed a bell icon with an independent top-right unread dot right of the split button on agent tab bars, opening a downward popover anchored to the session's top-right corner with notification cards (`Show`, `Retry`, `Edit`, `Remove`, per-item dismiss, and `Clear`). Moved the inline `N messages not sent · show` transcript reminder into this panel so non-conversation Studio notices stay out of the chat stream."],
        ["聚焦按钮新增「长按实时轮廓预览（pre-form）」：按住 `[◎]` 约 0.24 秒弹出透明毛玻璃桌面预览框（进入聚焦时预览裁剪后的分组窗口，退出聚焦时反向预览完整工作区与当前分组高亮框），拖拽时聚焦图标始终锁定在指针正下方，松手即精确落位到预览位置，按 `Esc` 取消（需重启更新原生 App）。","Added live press-and-hold desktop pre-form preview on the focus button (`[◎]`): holding ~240ms opens a translucent frosted-glass outline (showing the cropped group when entering focus, or the full workspace with the active group highlighted when exiting) locked so the focus icon stays directly under the cursor while dragging; release snaps into place and `Esc` cancels (native app restart required)."],
        ["Agents 侧栏漏斗（垂直标签页）视图升级为可命名的「视图组」分组列表：按当前分屏标签组拆分并支持折叠，默认按布局自然命名为「左视图 / 右视图」「上视图 / 下视图」「主视图」或「视图组 1/2/3」，点击组名即可就地重命名并随布局持久化（留空恢复自然命名）；每行左侧补齐统一的 16px 标签页 Pin 槽位与图钉图标（对应标签页固定 `tabPinned`，支持悬停点击直接切换固定状态，组内固定标签排前）；未打开的后台运行会话归入末尾「后台运行」。","Upgraded the Agents sidebar vertical-tabs (`runningOnly`) view into collapsible, renamable tab-group sections (`Left` / `Right`, `Top` / `Bottom`, `Main`, or `Group 1/2/3` by default; click any group name to rename inline and persist with the workspace, clear to reset), reserved a 16px left tab-pin gutter with clickable pin icons reflecting `tabPinned` (pinned tabs stay first per group), and grouped unopened live sessions under `Background`."]
      ],
      improved: [
        ["垂直标签组视图下自动隐藏无关的「排序」与「目录 / 平铺」按钮，统一 Agents 顶栏 SVG 视觉尺寸（`14px`）、线宽与 `2px` 间距及统一的激活态底色，并将各连接器分组标题行的新建 / 筛选 / 折叠小按钮锁定在左侧固定列（`166px`），展开宽视图或拖动侧栏宽度时不再左右偏移。","Automatically hid `Sort` and `Tree / Flat` buttons while in vertical tab-group view, harmonized Agents header SVGs to a consistent `14px` optical frame, stroke weight, `2px` spacing, and pressed-state tint, and locked connector group header action buttons (`new` / `filter` / `collapse`) to a fixed left column (`166px`) so they never shift when resizing or toggling wide mode."],
        ["聚焦模式切换后台标签组时，窗口改为按目标分组自身的原始分屏尺寸定位于当前窗口左上角（并记住切出分组的当前聚焦尺寸），不再把后台分组强行拉成当前分组大小（需重启更新原生 App）。","When switching to a background tab group in focus mode, the focused window now resizes to that group's own split dimensions anchored at the current top-left corner (remembering any manual resize on the outgoing group) instead of stretching it to the active group's size (native app restart required)."],
        ["调整右侧辅助侧栏标签与排版：`Metadata` 移至首位并设为默认标签页，原详情 `(i)` 移至右侧并改名为带文字与时钟箭头图标的 `History`；移除会话名称下方重复的独立 `Session ID` 行；对齐会话名称文字与下方 `Metadata` 字段左缘；隐藏 `Token 统计` 与 `会话信息` 两个分组标题，仅保留简洁分隔线。","Refined secondary right sidebar tabs and layout: moved `Metadata` first as the default tab, moved details to the right with a clock-history icon and visible `History` label, removed the duplicate standalone `Session ID` row below the title, aligned the session title text flush with metadata labels below, and hid the `Tokens` / `Session` group titles leaving only a clean divider."],
        ["`Error ID:` 行由中性灰改为柔和淡玫瑰红（浅色 / 深色主题分别调色），与上方红色 API 错误归为同一视觉块，不再与下方灰色思考文本混淆。","Tinted `Error ID:` lines in a muted rose-red (tuned for light and dark themes) so they visually group with the red API error above instead of blending into gray thinking text below."],
        ["将 Agents 侧栏「目录 / 平铺」切换按钮的普通文件夹图标替换为层级树形列表 SVG（与平铺三横线配对），避免误解为「打开文件夹」。","Replaced the plain folder icon on the Agents sidebar view toggle with a hierarchical tree-list SVG paired with the flat three-line icon so it no longer looks like an open-folder action."],
        ["Agents 侧栏顶栏搜索框支持窄宽自适应：空间不足以完整显示占位词时自动收敛为右侧放大镜图标，点击后展开占满顶栏输入，`Esc` 或留空失焦后自动收起。","Made the Agents sidebar header search responsive via container query: collapses into a right-aligned magnifying-glass icon when narrow so the placeholder never truncates, expands cleanly on click, and collapses back on `Esc` or empty blur."]
      ],
      fixed: [
        ["修复右侧辅助侧栏在 `Metadata` 标签页下点击 `···` 仍弹出 `History` 任务区勾选菜单的问题：`Metadata` 下改为显示相关的「刷新元数据」「复制 Session ID」「复制工作目录」与「隐藏辅助侧栏」。","Fixed the secondary sidebar `···` menu showing `History` task-section toggles while `Metadata` is active: it now displays `Refresh metadata`, `Copy Session ID`, `Copy directory`, and `Hide secondary sidebar`."],
        ["修复 Antigravity (AGY) 会话按 `Esc` 中断偶发无响应且缺少反馈的问题：`agy_sessions.py` 改为只要存在活跃 ACP 持有者即转发 `session/cancel`（不再被 `.turn == 0` 拦住），`agy_acp.py` 在会话已加载时放行中断并 `drain` 管道，`ext.js` 与 `live.js` 新增即时的「正在中断…」（`interrupting…`）状态行反馈、失败提示与中断后短周期轮询，同时在 TUI / GUI 中兼容中文输入法下的 `code === Escape` 事件。","Fixed Antigravity (AGY) `Esc` interrupt silently doing nothing with no feedback: forwarded `session/cancel` whenever an ACP owner is active (even if `.turn` is `0`), flushed streams in `agy_acp.py`, added immediate `interrupting…` status feedback plus follow-up refresh polls and unacknowledged-cancel notices in `ext.js` / `live.js`, and matched `e.code === Escape` under Chinese IME in both TUI and GUI."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 11, items: {
      added: [
        ["Agents 侧栏漏斗右侧新增「排序」按钮（支持最近活跃、总 Token `in+out`、输入 `in`、输出 `out`、缓存读 `cache`、全部含缓存，以及「活跃会话置前」开关；宽视图下也可直接点击列头排序并显示 `↓` 指示）。","Added a `Sort` button next to the Agents sidebar filter funnel (`Recent`, `Most tokens (in+out)`, `Input`, `Output`, `Cache read`, `All incl. cache`, plus a `Keep active sessions first` toggle; wide-view column headers are also directly clickable with a `↓` indicator)."],
        ["排序按钮右侧新增「目录 / 平铺」视图切换按钮，一键在按文件夹分组与不分文件夹平铺列表之间切换（同步作用于各连接器与「已归档」分组），并移除顶栏多余的「全部折叠」减号按钮（保留在 `···` 菜单中）。","Added a `Folder / Flat` view toggle right of the sort button to switch between directory-grouped and flat ungrouped lists across connectors and archived sections, removing the top-bar collapse minus button (still accessible from `···`)."]
      ],
      improved: [
        ["锁定 Agents 侧栏顶栏始终单行显示（`Agents` + 5 个固定按钮 + 右侧弹性搜索框）：无论紧凑还是宽列表，标题与所有按钮的横纵坐标完全不变，只有搜索框随宽度伸长。","Locked the Agents sidebar top header to a single non-wrapping row (`Agents` + 5 anchored icon buttons + right-side elastic search box) so titles and buttons never shift X/Y across compact and wide states while only the search field stretches."],
        ["对齐宽版 Agents 侧栏列头：`会话` 与下方会话名称左缘精确对齐（`51px` / 运行中模式 `24px`），`in` / `out` / `cache` / `活跃` 列头与对应列数值统一左对齐。","Aligned wide Agents sidebar headers: lined up `Session` flush with session titles below and left-aligned `in` / `out` / `cache` / `Active` headers together with their column values."],
        ["区分 AGY 排队提示文案：已被 AGY 终端接收并排队的提示改为「已排队，等待 Agent…」（`Queued for agent…`），仅仍在派发途中的提示显示「正在发送给 Agent…」，避免长命令运行期间误以为发送失败。","Clarified AGY pending-prompt labels: messages already accepted into the AGY terminal queue now show `Queued for agent…` instead of `Sending to agent…`, avoiding confusion while a long command is running."],
        ["底部状态栏步骤进度恢复为统一的橙色当前步号 `X/Y steps`（保留全部完成时 `Steps Done!` 绿色高亮）。","Restored the footer steps indicator to uniform orange current-step `X/Y steps` (keeping green styling on `Steps Done!`)."]
      ],
      fixed: [
        ["修复多帧拼接 Codex `.jsonl.zst` 归档在 Python `io.BufferedReader` 处遇到帧边界提前终止的问题：改为直接分块 `reader.read(262144)` 按行切分（`SCHEMA_VERSION = 3`），恢复 253 条含完整 `in/out/cache` 拆分的 Codex 会话（+158 条；另 37 条旧归档仅含 `total_tokens` 标量未伪造拆分）。","Fixed multi-frame Codex `.jsonl.zst` archives stopping early at frame boundaries under Python `io.BufferedReader` by reading decompressed chunks directly (`SCHEMA_VERSION = 3`), recovering 253 Codex sessions with full `in/out/cache` breakdowns (+158; 37 legacy archives record only scalar `total_tokens` and are left unfabricated)."],
        ["修复排队发消息期间悬停 `running command` 仅显示空 `Running command…` 的问题：`agy_sessions.py` 的 `_query_running_commands()` 将水位线收窄为仅 `step_type = 15`（不再被 `step_type = 14` 排队用户消息盖过）并补齐近 20 步内活跃 `status = 2` 回退；`live.js` 跳过尾部 `pendingDelivery` 占位回合查找运行中命令。","Fixed hovering `running command` showing only blank `Running command…` while user messages are queued: narrowed `_query_running_commands()` watermark in `agy_sessions.py` to planner steps (`step_type = 15`) so queued user steps (`step_type = 14`) cannot hide active commands (with a recent `status = 2` fallback), and skipped trailing `pendingDelivery` turns in `live.js`."],
        ["为底部「N 条消息未送达 · 查看」提示条新增「忽略」（记忆并隐藏该提示条本身，直至出现新的未送达）与「全部移除」（一键清理所有本地未送达记录）操作，不再常驻底部挡眼。","Added `ignore` (persists hiding the banner itself until a new failure arrives) and `dismiss all` (clears all local unsent records in one click) actions to the bottom `N messages not sent · show` reminder bar."],
        ["修复终端 `Esc` 重发或 AGY 自动合并多条排队消息后，已送达消息全部被误报为「投递未确认」的问题：`ext.js` 的 `matchOutboxTurns()` 新增第二遍合并回合匹配，剥离前导重编号图片引用（`[Image #N]` / `@path`）并按行消费匹配，重载后自动清理历史误报记录。","Fixed coalesced/merged AGY queued prompts (on dequeue or after pressing `Esc` and resending in Terminal) triggering false `unconfirmed delivery` errors: added a second-pass multi-line turn matcher in `matchOutboxTurns()` (`ext.js`) that normalizes hoisted/renumbered image chips and consumes matched lines so already-delivered items clear automatically on reload."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 10, items: {
      added: [
        ["右侧辅助侧栏 `(i)` 图标右侧新增 `Metadata` 标签页（支持右键隐藏/恢复）：集中展示当前会话的精确 Token 统计（评级、输入不含缓存读、缓存写入、输出、缓存读取、缓存命中率、合计、Teyvat 履历，附 3 位大写缩写）与会话元数据（连接器、Session ID、模型与推理强度、工作目录、状态、轮次、最近活跃时间、日志路径，支持一键复制），并移除宽列表 Token 列上干扰阅读的原生悬停提示框。","Added a `Metadata` tab next to the `(i)` button in the secondary right sidebar (hideable from its context menu) displaying exact per-session token breakdowns (rank tier, uncached input, cache write, output, cache read, cache hit ratio, total, Teyvat exp, alongside 3-digit uppercase summaries) and session details (connector, Session ID, model/effort, directory, status, turns, last active time, log path, with one-click copy), removing the intrusive native hover tooltip from wide-sidebar token columns."],
        ["新增「会话评级染色」外观选项（默认开启，可在「设置 › 外观 › Agent 显示」切换）：未展开宽列表时，基于 SQLite 履历库的一次性零轮询缓存读取，按 Codeforces 段位配色为侧栏会话名称染色（低段位/无记录保持默认前景色）。","Added a `Session rank tinting` toggle under `Settings › Appearance › Agent Display` (enabled by default): when the wide token list is collapsed, tints sidebar session titles with their Codeforces-style rank color via a single zero-polling SQLite cache read (leaving base/unranked rows in the default foreground color)."]
      ],
      improved: [
        ["优化流式 Markdown 内联链接排版，消除长文件名/URL 闭合时的「行退」抖动（TUI 与 GUI 双视图同步）：新增仅在流式输出阶段启用的未闭合 `[label](url_prefix` 预补全器（`stabilizeStreamingLinks`），跳过围栏代码块与未闭合行内反引号、提前隐藏尚未写完的长路径并预留对应文件类型图标占位，链接闭合瞬间宽度变化为 0 格且不闪图标。","Eliminated backward line-jump reflow jitter when streaming long Markdown file or web links in both TUI and GUI views: added a streaming-only incomplete-link preprocessor (`stabilizeStreamingLinks`) that respects code fences and inline code spans, hides unfinished `(url_prefix` tails while pre-reserving the matching file-type icon slot, and marks pending anchors non-clickable so closing `)` causes zero width change or icon flicker."],
        ["为 Agents 侧栏所有支持目录的连接器补齐「已归档」按目录分组（Google Antigravity、Codex、Claude Code、pi、DeepSeek Harness 及含文件夹的 Paimon）：保留各自目录树/平铺风格、显示目录计数、按最近活跃排序，多目录且超过 12 条时默认收起子目录，搜索时自动展开。","Grouped archived sessions by directory across all folder-based connectors in the Agents sidebar (`Google Antigravity`, `Codex`, `Claude Code`, `pi`, `DeepSeek Harness`, and Paimon folders), keeping each connector's tree or flat style with folder counts, recency sorting, auto-collapse above 12 sessions across multiple folders, and auto-expand while searching."],
        ["重构 Agents 侧栏顶栏与分组按钮定锚，并重绘宽列表切换图标：将 4 个顶栏操作按钮移至 `Agents` 标题紧右侧，搜索框置于按钮右侧自适应伸长（窄栏自动折到下一行左对齐），切换宽/窄视图时按钮位置零偏移；宽视图下各连接器标题行按钮锁定在原紧凑宽度位置不漂移到 Token 列上方；将原 3×3 表格图标替换为简洁的侧栏展开/收起图标（`›` / `‹`）。","Anchored Agents sidebar header buttons directly beside `Agents` with the search field stretching to their right (wrapping flush-left when narrow) so toggling compact/wide keeps button positions fixed; pinned connector group header action buttons at their compact X offset in wide mode so they stay clear of token columns; replaced the dense 3x3 table icon with a clean sidebar expand/collapse icon (`›` / `‹`)."],
        ["底部状态栏步骤进度由当前步号改为「已完成数/总数」（`x/y steps`），已完成数 `x` 与全部完成提示 `Steps Done!` 使用应用内置绿色（深色 `--st-green`，浅色 `#2d8a4e`）高亮，一眼分辨已完成进度。","Changed the footer steps indicator from current step index to completed count (`done/total steps`), highlighting the completed count `done` (and `Steps Done!`) in the app's native green (`--st-green` in dark mode, `#2d8a4e` in light mode) for instant progress clarity."],
        ["宽版 Agents 侧栏「活跃」列中正在活跃/已打开且隐藏相对时间的会话行统一显示柔和的「活跃中」/ `Active`，补齐右侧列视觉对齐。","Displayed muted `Active` (`活跃中`) in the wide Agents sidebar activity column for open/active rows whose relative timestamps are hidden."],
        ["统一全应用紧凑 Token 数字格式（`TSU_FMT_TOK`）：一律采用 3 位有效数字与大写单位（`K`/`M`/`B`/`T`），满 `100K` 起自动进位为 `0.XXM`（如 `194K` → `0.19M`、`563K` → `0.56M`、`217M` → `0.22B`），保持等宽 5 字符列对齐与直观量级对比。","Standardized compact token formatting (`TSU_FMT_TOK`) across the UI to uniform 3-digit numbers with uppercase `K`/`M`/`B`/`T` suffixes, promoting `>= 100` of a unit to `0.XX` of the next (`194K` -> `0.19M`, `563K` -> `0.56M`, `217M` -> `0.22B`) for consistent 5-character column width and magnitude scanning."]
      ],
      fixed: [
        ["修复大量 Codex 会话 Token 履历漏统计（显示 `–`）的问题：`session_ledger.py` 补齐 `.jsonl.zst` 压缩日志解压（支持 Python `compression.zstd`、`zstandard` 并开启 `read_across_frames=True` 完整读取多帧拼接归档，以及 `zstd` CLI 回退），修正分段日志 `rollout-...-<threadUuid>_<segUuid>` 的线程 ID 提取并支持最新分段无 `token_count` 时自动回溯旧分段，同时将 `schema_version` 升级判断改为 `< SCHEMA_VERSION` 防止旧版进程误清库。","Fixed missing token stats (`–`) on most Codex sessions: updated `session_ledger.py` to scan `.jsonl.zst` compressed rollouts (supporting stdlib `compression.zstd`, `zstandard` with `read_across_frames=True` for multi-frame archives, and `zstd` CLI fallback), extract the true thread UUID from segmented `rollout-...-<threadUuid>_<segUuid>` filenames with fallback across older segments when the newest segment has no `token_count` yet, and only rebuild tables when `schema_version < SCHEMA_VERSION`."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 9, items: {
      improved: [
        ["优化后台任务悬浮窗排版（零多余装饰）：启动时间移至第一行右侧、已运行时长对齐第二行右侧（等宽数字）；当任务没有独立标题、摘要仅为命令截断前缀时不再重复显示，直接单次呈现 `$ cmd` 并在右侧上下堆叠时间与耗时。","Refined the background-task popover layout with zero extra chrome: placed the start clock flush right on row 1 and elapsed duration directly beneath on row 2 using tabular numerals; when a task has no distinct title and its summary is only a truncated prefix of the command, collapsed the duplicate header to show `$ cmd` once with stacked clock and duration on the right."],
        ["重构宽版 Agents 侧栏 Token 履历视图：新增紧凑单行列头（`会话` / `in` / `out` / `cache` / `活跃`，仅同步时显示 `同步中…`）与固定列宽变量，消除 `13小时前` 等不等宽时间与活跃行空位造成的列偏移并释放更多标题空间；兼容 Teyvat `exp` 新词履历与缓存读取段位缩放；窄窗或半屏下自动以浮层展开避免挤压编辑区，支持点击主区或按 `Esc` 收起。","Reworked the wide Agents sidebar token ledger view: added a compact single-line column header (`Session` / `in` / `out` / `cache` / `Active`, with `Syncing…` only while active) and shared fixed column-width variables so variable timestamps and running rows never shift columns while freeing more room for titles; added Teyvat `exp` ledger support and scaled cache-read rank tiers; automatically floats over narrow or half-screen windows without crushing the main pane, dismissing on outside click or `Esc`."],
        ["调整文件标签栏右上角图标顺序为「外部打开」「在 Finder 中显示」，并重绘外部打开图标（`ICO.open`）为严格对角对称的圆角几何路径，统一与编辑、聚焦、分屏图标的视觉重心与圆角风格。","Swapped the file tab toolbar buttons to `Open Externally` followed by `Reveal in Finder`, and redrew `ICO.open` with diagonally symmetric rounded geometry matching the optical balance and corner radii of the sibling edit, focus, and split icons."],
        ["优化图片预览最小缩小下限：按视口长边的 `18%`（钳制在 `96–180px` 且不超过适配宽度）设底，避免继续缩小成极难看清的微小邮票。","Raised the image viewer minimum zoom-out floor to `18%` of the viewport's longer edge (clamped to `96–180px` and never above fit width) so images stop shrinking into tiny unreadable thumbnails."]
      ],
      fixed: [
        ["修复宽版 Agents 侧栏所有会话 Token 履历显示为空白点（`· · ·`）的问题：`TSU_LOCAL.studioHelper` 白名单补齐 `session_ledger.py`，并在非中止错误时输出单次告警与退避重试，同时扩展优先回填队列覆盖已打开、置顶及近期会话。","Fixed every row in the wide Agents sidebar showing empty dots (`· · ·`) by adding `session_ledger.py` to the `TSU_LOCAL.studioHelper` allowlist, logging non-abort failures once with backoff, and expanding the priority queue across open, pinned, and recent sessions."],
        ["修复 AGY 思考期间漏显 `thinking` 以及状态行同时出现 `stuck for xxs · deep in thought` 矛盾提示的问题：`ext.js` 将 `--watch-planner` 活跃规划帧（未完成且尚未输出正文）纳入 `thinkSince()` 并及时通知状态刷新；`workingStuckInfo()` 在思考进行中重置并抑制 `stuck` 计时。","Fixed missing `thinking` status during AGY reasoning and the contradictory `stuck for xxs · deep in thought` combination: wired active pre-answer `--watch-planner` frames into `thinkSince()` in `ext.js` with status updates, and suppressed/reset `stuck` timers in `workingStuckInfo()` whenever thinking is active."],
        ["修复仍在执行的命令被误渲染为绿色 `● Ran` 的问题：多步骤回合中中间助手文本写入的 `turn.stats` 在新 `tool`/`thinking` 事件到达时及时清除，且 `settleIdleTools()` 在回合未完全闲置时不再提前结算最后一条运行中工具。","Fixed still-running commands erroneously turning into green `● Ran`: cleared intermediate `turn.stats` written by mid-turn assistant commentary whenever new `tool` or `thinking` events arrive, and stopped `settleIdleTools()` from settling the active last turn while work is still running."],
        ["修复 Markdown 文件预览未开启「自动换行」时仍在异常位置提前折行的问题：将 `cellW()` 由硬编码 `12px Monaco` 改为实测 `.st-doc` 真实字宽，`TTU.markdownLines` 补齐 `wrapCode` 选项（关闭自动换行时代码块不折行、可横向滚动），并在 `lineNumbers: false` 模式下回收被剥离的 `  1 │ ` 虚拟行号列宽。","Fixed Markdown file previews wrapping prematurely even with `Word Wrap` disabled: replaced hardcoded `12px Monaco` in `cellW()` with live `.st-doc` glyph measurement, added `wrapCode` support to `TTU.markdownLines` so fenced code blocks stay unwrapped and horizontally scrollable when word wrap is off, and reclaimed the 8–9 stripped phantom line-number columns when `lineNumbers: false`."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 8, items: {
      added: [
        ["Agents 侧栏漏斗按钮右侧新增宽列表视图切换按钮（再点一次恢复原紧凑宽度，两档宽度独立记忆）：开启后为每条会话展示对齐的 `in` / `out` / `cache` Token 履历列（按 Codeforces 段位配色染色、悬停显示精确明细与缓存写入），底层由增量 SQLite WAL 履历库（`session_ledger.py`）驱动，未改动文件仅一次 `stat()`、追加日志按字节偏移增量去重、分片回填且关闭宽视图或后台时零轮询零 CPU。","Added a wide-list toggle button next to the Agents sidebar filter funnel (click again to restore compact width; both widths are saved separately) displaying aligned `in` / `out` / `cache` token ledger columns colored by Codeforces-style rank tiers with exact breakdown tooltips, backed by an incremental SQLite WAL ledger (`session_ledger.py`) with single-`stat()` unchanged skips, byte-offset incremental deduplication, time-sliced backfill, and zero polling when collapsed or hidden."],
        ["运行状态行 `Working` 耗时后新增卡顿诊断计时 `stuck for xxs`（TUI 与 GUI 双视图支持）：非前台命令执行期间若内容、步骤与状态连续 20 秒无任何变化则按秒提示停滞时长，超过 60 秒以柔和提示色高亮，便于快速识别流式空闲或挂起。","Added a live `stuck for xxs` stall timer after the `Working` elapsed duration in both TUI and GUI views when non-command transcript content, steps, and status remain unchanged for 20s+ (tinted once 60s+) to make idle or stalled streams easy to diagnose."],
        ["Mac 分屏分隔线拖动新增触感反馈（对齐原生窗口逐格微调手感：首格、停顿 180ms 以上微调与跨过 50% 中线时触发 `NSHapticFeedbackManager` `.alignment`，跟随系统触控板触感设置；需重启以更新原生应用生效）。","Added macOS Taptic feedback when dragging split-pane dividers (matching native window grid snapping: triggers `NSHapticFeedbackManager` `.alignment` on initial detent, deliberate 180ms+ steps, and crossing the 50% center split, honoring macOS Trackpad haptic settings; applies after restarting to update the native app)."],
        ["代码文件标签栏 `···` 菜单顶部新增独立分组「自动换行」（带 SVG 图标，默认关闭并记忆设置，实时切换所有已打开代码编辑器）。","Added a dedicated top group containing `Word Wrap` (with SVG icon, default off, persisted in settings, applied live to open code editors) to the code-file `···` menu."]
      ],
      improved: [
        ["优化代码编辑器触控板滚动体验：仅为代码视图锁定单轴滚动（垂直/水平自动锁轴，无横向溢出时抑制横向抖动），避免阅读代码时斜向误滑。","Locked trackpad wheel scrolling to a single dominant axis inside code editors only (and suppressed horizontal jitter when lines fit) to prevent accidental diagonal drift while reading code."],
        ["优化 Markdown 表格列宽分配（含文件链接图标列）：CJK 字符允许按字折行不再被视作超长不可拆单词，窄表收缩改为优先释放可拆标识符（如 `snake_case` 表头）与最宽列的水位收缩，保留 5–8 列短数字不被拦腰折断并优先让图标文件名列完整单行显示。","Improved Markdown table column sizing (including columns with file-link icons): treated CJK runs as breakable per character, replaced uniform proportional shrinking with soft-identifier and widest-first water-filling so short numeric columns stay intact, reclaimed wrapped header slack, and prioritized keeping file-link icon columns on a single line."],
        ["修正 Agents 侧栏顶栏漏斗图标尺寸（由 `12×12` 补齐至与右侧折叠按钮一致的 `16×16` 视觉比例）。","Corrected the Agents sidebar header filter funnel icon size from `12×12` to `16×16` to match the adjacent collapse button."],
        ["优化排队用户消息右下角时间戳排版：正文改按整行可用宽度折行，仅当末行确实会与时间重叠时才补新行，并将时间戳右缘对齐 `10px` 内边距与末行基线。","Improved queued user-message timestamp placement so message lines wrap across the full available width, an extra line is only added when the final line would actually collide with the timestamp, and the timestamp aligns flush with the `10px` right padding and baseline."]
      ],
      fixed: [
        ["修复重载或重启过程中闪现早已关闭的旧标签页、旧对话画面或未打开窗口的问题：将启动封面快照升级为 `v2` 一次性消费快照（校验精确布局哈希、深浅色、尺寸与有效期，显示后立即清除），按 Retina 缩放请求合理宽度避免超 550KB 上限时永久滞留旧图，取消标签点击与失焦的后台频繁截屏以消除 SQLite WAL 膨胀；`⌘R` 与菜单重载前等待 `TSU_FLUSH` 完成；消除多窗口更新重载重复触发；原生端仅在重启恢复可见或最小化的额外窗口；同步修复重载时遗漏清理 AGY `--watch-planner` 后台监听进程的泄漏。","Fixed stale closed tabs, outdated transcript frames, or unopened windows flashing during reload and restart: upgraded boot preview snapshots to one-shot `v2` records validated by exact layout hash, theme, size, and TTL (removed immediately on reveal), scaled snapshot capture width by `devicePixelRatio` and cleared stale previews before capturing so oversized images can never freeze an old frame, removed idle tab-click/blur snapshot writes, awaited `TSU_FLUSH` before `⌘R` and native menu reloads, removed duplicate update-reload broadcasts across windows, excluded hidden closed extra windows from `reopen.extraWindows`, and cleaned up AGY `--watch-planner` watchers on `pagehide`."],
        ["修复 TUI 视图中较长连续粗体中文末尾与紧随其后的普通中文粘连重叠的问题：在 `P.measure()` 中新增普通与粗体汉字实测探针，分别通过 `--ttu-han-ls` 与 `--ttu-bold-han-ls` 精确补偿 WebKit 合成粗体带来的每字加宽偏移。","Fixed long consecutive bold CJK runs overlapping the following regular CJK character in TUI views by measuring both regular and bold Han glyph advances in `P.measure()` and compensating WebKit synthetic-bold widening via `--ttu-han-ls` and `--ttu-bold-han-ls`."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 7, items: {
      fixed: [
        ["修复 Markdown 表格与正文中的 `<br>` / `<br/>` / `<br />`（含连续 `<br><br>`）被原样打印而未换行的问题（TUI 与 GUI 双视图同步修复，行内反引号代码与代码块中的 `<br>` 保持原样不转义），并修正 TUI 表格含换行单元格的自然列宽计算以按最长单行计宽。","Fixed `<br>`, `<br/>`, and `<br />` (including consecutive `<br><br>`) inside Markdown tables and prose rendering literally instead of as line breaks in both TUI and GUI views while preserving literal `<br>` inside inline code spans and fenced code blocks, and fixed TUI table column width estimation to use the widest single line of multiline cells."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 6, items: {
      improved: [
        ["Google Antigravity 的「正在发送给 Agent…」排队提示后新增实时计时（如 `12s`、`1m 35s`，支持 TUI 与 GUI 双视图，中英文同步）：Studio 发送与终端原生排队消息均按秒刷新耗时，即便会话处于非 `working` 状态也会持续走表，一眼看出是否卡住及卡了多久。","Added a live elapsed timer (e.g., `12s`, `1m 35s`) after Google Antigravity's `Sending to agent…` status line in both TUI and GUI views: ticks every second for both Studio-dispatched and terminal-observed queued prompts, even when the session is not reported as `working`, making stalled sends easy to spot."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 5, items: {
      fixed: [
        ["修复 Quick Look 顶部精简标签条的连接器图标不可见与状态点始终显示浅灰 `fresh` 的问题：因 `.ts-ql` 挂载在 `.termwin` 之外被 `panes.css` 的 `.tab i { visibility: hidden }` 隐藏，现显式设为 `visibility: visible; width: auto; background: none` 并固定 `14×14px` 尺寸；同时只读镜像对应真实标签页的已读/已交互状态（不清除真实未读点），未打开会话显示深灰未激活点。","Fixed missing connector icon and stale light-grey `fresh` status dot inside the Quick Look top tab strip: `.ts-ql` mounts outside `.termwin` so `.tab i { visibility: hidden }` hid `.st-ico`; explicitly restored visibility, auto width, transparent hover background, and `14×14px` sizing, and mirrored real tab interaction/unread state read-only (falling back to the inactive dot for unopened sessions)."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 4, items: {
      added: [
        ["Agents 侧栏 Force Touch Quick Look 预览顶部加入与主标签栏风格一致的精简单行标签条：左侧展示连接器图标、会话标题与实时状态灯（不含 `×`，双击可打开），右侧仅保留 `dense` 内容密度切换按钮（完整视图 / 正文 / 最终回复，去掉漏斗、聚焦、分屏与 `···`）。","Added a minimal native-style tab strip to the top of Agents sidebar Force Touch Quick Look previews showing the connector icon, title, and live status dot on the left (no close `×`, double-click to open) and only the `dense` content-density toggle on the right (no funnel, focus, split, or `···`)."]
      ],
      improved: [
        ["Quick Look 预览的 `dense` 内容密度记忆改为按连接器维度独立保存（`vs-preview-density:<uid>:<connector>`），同一连接器下所有预览共享该选项且不干扰普通标签页的单会话密度记忆；同时保持减去标签条高度后的 `rowH` 整行吸附，并加固 `.ts-qlbg.on` 亮度压暗遮罩（显式刷新遮罩布局并微调深浅色透明度 `0.34`/`0.16`）确保所有预览背景一致生效。","Scoped Quick Look `dense` content-density memory per connector (`vs-preview-density:<uid>:<connector>`) so all previews for a connector share one setting without overwriting per-session normal tab density; preserved whole-row `rowH` height snapping accounting for the strip height, and hardened the `.ts-qlbg.on` dim backdrop (explicit reflow and `0.34`/`0.16` dark/light tint) across all previews."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 3, items: {
      improved: [
        ["精简并校准 Agents 侧栏 Force Touch Quick Look 预览外观：移除顶部标题条（`.ts-qlh`），改为全直角方角边框（`border-radius: 0`）；预览打开时在左侧边栏持续高亮当前预览行（`.ql-cur`，列表重绘后保持）并将弹窗居中于侧栏右侧工作区以避免遮挡侧栏；按 `Enter` 可直接打开，点击外部/`Esc`/`Space` 关闭。","Streamlined Agents sidebar Force Touch Quick Look appearance: removed the top header bar (`.ts-qlh`), switched to crisp square corners (`border-radius: 0`), kept the previewed row highlighted in the left sidebar (`.ql-cur`, preserved across list rerenders), and centered the preview inside the main area beside the sidebar so rows stay visible; press `Enter` to open or click outside / `Esc` / `Space` to close."]
      ],
      fixed: [
        ["修复 Force Touch Quick Look 顶部/底部半行文字截断与 `Jump to bottom ↓` 下方露字问题：恢复原生整行 `.botgap` 实色遮挡与 `rowH` 整行窗高吸附（含键盘整行滚动），移除多余底部偏移；运行态状态行改用零高度 `inset` 顶边分隔线并同步 `--ql-stat-h` 将 `.botgap` 抬到状态行正上方，使 `Jump to bottom ↓` 与主标签页保持完全一致的贴底无露字样式。","Fixed half-cut top/bottom text lines and text peeking below `Jump to bottom ↓` inside Force Touch Quick Look: restored native full-row `.botgap` masking, snapped TUI preview height and keyboard scrolling to whole `rowH` multiples, removed extra bottom jump offset, and used a zero-height `inset` top hairline on `.blk.status.live` with `--ql-stat-h` offsetting `.botgap` directly above it so `Jump to bottom ↓` matches main panes cleanly."],
        ["修复 Google Antigravity 批量 `edit_file`（使用 `Edits` 数组）在对话里只显示空 `Done` 而不渲染红绿 diff 的问题：完整解析多段 `{Target, Replacement}` 并以原生 `…` 块分隔符合并展示 diff（历史缓存升级至 `planner-steps-v11`）。","Fixed Google Antigravity multi-hunk `edit_file` calls (using the `Edits` array) rendering as an empty `Done` instead of a colored diff: parsed all `{Target, Replacement}` pairs separated by native `…` hunk gaps and bumped the history cache key to `planner-steps-v11`."],
        ["加固 Google Antigravity 历史步骤排序：将 `step_times()` SQLite 超时从 `0.2s` 提高至 `0.6s`，即使数据库短暂忙锁（`current is None`）也按 `step_index` 去重并排序输出且不缓存无分支校验的 `source`，避免 `transcript.jsonl` 非单调写入导致步骤乱序或混入 `/rewind` 旧分支。","Hardened Google Antigravity history step ordering: increased `step_times()` SQLite timeout from `0.2s` to `0.6s`, deduplicated and sorted JSONL rows by `step_index` even when SQLite is temporarily locked (`current is None`), and skipped caching `source` when branch validation is unavailable so out-of-order writes or pre-rewind rows cannot scramble turns."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 2, items: {
      improved: [
        ["移除 Agents 侧栏原连接器分组已置顶行彩色图钉的灰色描边：有状态色的图钉改为纯色实心图钉（只读会话仍保持空心线框），`tmux` 空闲态改用整体透明度以避免重叠接缝。","Removed the grey outline stroke from colored pushpins on pinned rows inside original Agents sidebar sections so status-colored pins render as clean solid glyphs (keeping read-only pins hollow), using uniform SVG opacity for idle `tmux` pins to avoid overlap seams."]
      ],
      fixed: [
        ["修复 Google Antigravity 终端托管会话发消息偶发未提交且被静默吞掉的问题：iTerm2 改为先发 bracketed paste 延迟 120ms 再发回车，`Terminal.app` 在发送后 250ms 检测粘贴文本是否仍滞留在输入框（如 `[Pasted text #...]`）并自动补发一次回车；将 `terminalOutbox` 持久化到 `localStorage` 且不再在消息离开终端队列但尚未写入历史时静默删除，超时或重载未获确认时转为原生「投递未确认 · 取回草稿 · 移除记录」提示（TUI/GUI 双视图可用，历史稍后落库时自动清除）。","Fixed messages sent to terminal-hosted Google Antigravity sessions occasionally failing to submit and being silently swallowed: separated bracketed paste from Return by 120ms in iTerm2, added a 250ms post-paste composer check in `Terminal.app` that sends one bare Return when text stays unsubmitted (e.g. `[Pasted text #...]`), persisted `terminalOutbox` to `localStorage`, stopped dropping unaccepted entries when they leave the terminal queue, and surfaced unconfirmed sends in both TUI and GUI with native `Delivery unconfirmed · Return to draft · Dismiss` actions (auto-clearing if history confirms later)."],
        ["修复 Force Touch Quick Look 预览（及带吸底 `.blk.status.live` 状态行的侧栏 `Pane`）中 `Working` 状态行悬空且 `Jump to bottom ↓` 错位落到状态行下方的问题：移除 Quick Look 内多余 `.botgap` 与状态行首尾空行，将状态行贴底显示并加顶部分隔线，同时在 `placeJump()` 中避让 `.blk.status.live` 使 `Jump to bottom ↓` 居中悬停在状态行上方。","Fixed `Working` floating above the bottom edge and `Jump to bottom ↓` landing beneath it inside Force Touch Quick Look (and panes with a sticky `.blk.status.live` row): hid `.botgap` and trimmed empty padding rows in Quick Look so the status bar docks flush to the bottom with a top divider, and updated `placeJump()` to sit centered above `.blk.status.live`."]
      ]
    } },
    { date: "2026-12-07", ver: "0.3.2", devBuild: 1, items: {
      added: [
        ["Agents 侧栏新增触控板 Force Touch（重按）居中 Quick Look 实时预览：重按任意会话行后以行位缩放动画在窗口中央弹出可滚动、可交互的完整实时 `Pane` 预览（支持打开会话、点击遮罩或按 `Esc`/`Space` 关闭、`Enter` 打开以及方向键/翻页键滚动），并自动拦截重按引发的误点选、系统查词与行拖拽。","Added trackpad Force Touch centered Quick Look live preview in the Agents sidebar: deep-pressing any session row opens a centered, scrollable, interactive live `Pane` with a zoom transition from the pressed row, Open/Close actions, backdrop/`Esc`/`Space` dismiss, `Enter` to open, and keyboard scrolling while suppressing accidental clicks, macOS Look Up popups, and row dragging."]
      ],
      improved: [
        ["停用并隐藏 Agents 侧栏原有不可滚动的小号悬停预览（通过 `ENABLE_SIDEBAR_HOVER_PREVIEW = false` 保留实现代码且不挂载监听与定时器、零运行时开销），同时保留完整标题防重复悬停提示逻辑。","Disabled and hidden the small non-scrollable Agents sidebar hover preview (`ENABLE_SIDEBAR_HOVER_PREVIEW = false`), keeping the code intact with zero runtime listeners, timers, or DOM overhead while retaining anti-duplicate title tooltips."],
        ["优化思考块（Thinking）在尚未生成译文时的交互：无可用译文或译文与原文一致时，悬停不再显示高亮与手型光标、点击也不再响应；译文就绪后恢复正常的原文/译文点击切换，手动折叠展开行为不变。","Improved untranslated thinking blocks: when no differing translation is ready yet, hovering no longer highlights or shows a pointer cursor and clicking does nothing; normal original/translation toggle resumes once translated, leaving manual collapse/expand unchanged."],
        ["Agents 侧栏原连接器分组中已置顶会话行的竖向图钉现在会使用对应状态灯颜色填充图钉帽（只读会话保持空心），并保留原有状态无障碍标签，无需回到顶部「置顶」分组即可一眼区分运行/等待/完成状态。","Filled the upright pushpin heads on pinned rows inside original connector sections with their corresponding status-dot color (keeping read-only pins hollow) and preserved status `aria-label` descriptions so session state stays visible at a glance."],
        ["将聚焦模式（Focus）窗口顶部工具栏的置顶图钉按钮移入右上角 `···` 菜单最上方作为独立的「置顶 / 取消置顶」分组，减少工具栏常驻按钮拥挤。","Moved the Focus-mode top-right toolbar pin button into the top group of the `···` menu (`Pin` / `Unpin`) separated by a divider to keep the toolbar uncluttered."]
      ],
      fixed: [
        ["修复 Google Antigravity 后台服务重启后实时思考与流式回复变空白（仅底部状态栏显示 `generating`）的同步问题：`watch_planner` 改为追踪 `.db` / `-wal` / `-shm` 三文件 inode 并在变更、`DELETE`/`RENAME` 或 SQLite 报错时重开只读连接，避免句柄继续绑定到已解链的旧 WAL；兼容尾部非边界步骤并过滤崩溃遗留的孤立活动规划行；在 `history()` 响应中附带 O(1) 的 `plannerFrame` 兜底快照且不纳入 `source` 哈希，同步清理过期帧、在追加新 turn 时重绘上一 turn，并修复存在排队输入时 `rowCache` 的 `hasFrame` 判定。","Fixed Google Antigravity live thinking and streaming replies turning blank (while the footer still reported `generating`) after an `agy` background server restart: `watch_planner` now tracks `.db`, `-wal`, and `-shm` inodes and reopens its read-only SQLite connection on inode changes, `DELETE`/`RENAME`, or SQLite errors so it cannot stay pinned to an unlinked WAL; tolerates trailing non-boundary steps while filtering orphaned pre-crash planner rows; piggybacks an O(1) `plannerFrame` snapshot on `history()` without hashing it into `source`; clears stale frames, redraws the prior turn on append, and fixes `rowCache` `hasFrame` checks when queued user prompts follow the active turn."]
      ]
    } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 43, items: {
      improved: [
        ["微调所有竖向置顶图钉图标（侧栏「置顶」分组标题、原位已置顶会话行及聚焦模式顶部按钮）：收窄外框与线宽（`8.8×9.8`、`stroke-width: 1.2`）并整体下移光学重心以对齐左右图标与文字中线，同时将侧栏标题与会话行的图钉统一为完全一致的 `14×14px` 尺寸与中心列对齐。","Refined all upright pin icons (sidebar Pinned header, original-section pinned rows, and Focus toolbar button) to a slimmer `8.8×9.8` silhouette (`stroke-width: 1.2`) shifted down for optical midline alignment, and unified sidebar header and row pins to the same `14×14px` size aligned to the status-dot column."],
        ["重做 Agents 侧栏会话悬停预览样式，与顶部标签页悬停预览（`.tov-hover`）保持完全一致：移除多余标题栏、圆角大弹窗阴影与误继承的 `.terminal-style-ui` 透明外框内边距，改为紧贴侧栏右缘的直角细边纯色等比微缩真实 `Pane` 预览，已载入会话零延迟即时显示、移出立即收起。","Redesigned Agents sidebar session hover preview to match the native top tab-bar hover preview (`.tov-hover`): removed the extra header bar, oversized rounded chrome, and unintended `.terminal-style-ui` transparent outer padding halo in favor of a flush, sharp-edged solid scaled live `Pane` thumbnail anchored to the sidebar divider, with instant display for loaded sessions and immediate dismiss on leave."]
      ],
      fixed: [
        ["修复 Agents 侧栏中已经完整显示的会话标题悬停时仍弹出重复原生文字提示气泡的问题：仅当标题被截断省略或提示包含额外信息（如完整路径/ID）时显示提示。","Fixed redundant native tooltip popups when hovering Agents sidebar items whose titles are already fully visible; tooltips now appear only when text is truncated or carries extra metadata such as a full path or ID."],
        ["修复 Google Antigravity 通过 ACP 以普通文本块发送 `⚠` API 错误（如 `FAILED_PRECONDITION (code 400)`）时被误渲染为灰色普通回复并触发回复翻译的问题：统一识别为原生红色错误条目，并与 SQLite `step_type=17`（含 `Error ID`）自动去重及在当前标签页重载间保留未落库错误。","Fixed Google Antigravity ACP `⚠` API errors (such as `FAILED_PRECONDITION (code 400)`) arriving as plain message chunks being rendered as grey translated replies: they are now parsed into native red error entries, deduplicated against SQLite `step_type=17` rows (preserving `Error ID`), and retained across reloads via `sessionStorage` when unpersisted."]
      ]
    } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 42, items: { fixed: [
      ["修复 macOS 上点击「在访达中显示」时访达窗口偶发打开在 Vibing Studio 后方的问题，并优先复用已打开的访达窗口：同一目录已打开时直接切到该标签页并选中文件；其他目录且已有未最小化的访达窗口时优先在该窗口新建标签页（或直接导航，保留返回历史），仅在没有访达窗口时才新建窗口。需点「重启以更新」生效。","Fixed 'Show in Finder' on macOS sometimes opening Finder behind Vibing Studio by yielding macOS 14+ cooperative activation to Finder, and updated reveal logic to prefer already-open Finder windows (selecting in place when the folder is already open, opening a tab or navigating in the front existing window otherwise, and spawning a new window only when none is open). Restart to update to apply the native fix."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 41, items: {
      added: [
        ["左侧 Agents 侧栏新增会话悬停完整预览：悬停非当前可见会话行后在侧栏右侧展开浮层，直接复用真实 `Pane` 与当前 TUI/GUI 外壳完整渲染对话内容，支持鼠标平推进入滚动查看与点击顶部「打开会话」切入标签页，移出后自动卸载释放连接器监听。","Added full rendered hover previews for the Agents sidebar: hovering an inactive session opens a right-side floating panel backed by a real read-only `Pane` using the active TUI/GUI wrapper, allowing full scrolling and one-click opening while cleanly releasing connector watchers on dismiss."]
      ],
      improved: [
        ["将 Agents 侧栏「置顶」分组标题与原位图钉统一为与聚焦模式顶部按钮一致的竖向对称图钉图标；已置顶会话在原连接器分组中不再重复显示状态灯，改为将图钉直接放入状态灯槽位（顶部「置顶」分组保留状态灯）。","Unified the Agents sidebar Pinned header and origin pin glyphs to match the symmetrical upright Focus-mode pushpin icon, and replaced the duplicate status dot on pinned rows in their original connector sections with the pin icon (keeping status dots in the top Pinned section)."]
      ],
      fixed: [
        ["修复 Google Antigravity 前台进程列表偶发残留已结束命令或计时异常偏长（如短命令 `ls` 显示数分钟运行中）的问题：过滤早于最新规划/用户步骤的残留 `step_type=132` 记录与空闲会话，在后续 `PLANNER_RESPONSE` / `USER_INPUT` / `STUDIO_API_ERROR` 或服务重启通知到达时关闭未配对的前台工具调用，改用规划完成时间戳作为工具启动时间以剔除前序思考耗时，并收敛 `keepLive` 缓存窗口与 `fgRun` 步骤校验。","Fixed stale or inflated-duration foreground commands in Google Antigravity (e.g., short `ls` calls showing minutes elapsed): filtered superseded `step_type=132` rows and idle conversations, closed orphaned tool entries on subsequent `PLANNER_RESPONSE`/`USER_INPUT`/`STUDIO_API_ERROR` or server-restart notices, anchored tool `t0` to planner completion time instead of thinking start, bounded `keepLive` staleness, and added step checks in `fgRun`."]
      ]
    } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 40, items: { improved: [
      ["同步暂时隐藏连接器停用状态菜单中的「只这次启用（重新打开 App 后停用）」选项，与「暂时停用」保持对称，保留底层 `tmpOff` 逻辑便于后续恢复。","Also temporarily hid the symmetric 'Enable Until Restart' item from the disabled connector menu, matching 'Disable Until Restart' while keeping underlying `tmpOff` support intact."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 39, items: { improved: [
      ["暂时隐藏扩展/连接器启用状态菜单中的「暂时停用（重新打开 App 后恢复）」选项，保留底层 `tmpOff` 逻辑便于后续恢复。","Temporarily hid the 'Disable Until Restart' item from the enabled connector menu while keeping the underlying `tmpOff` support for future restoration."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 38, items: { improved: [
      ["微调聚焦模式竖向置顶图钉图标比例：略微上提底座裙边并拉长下方针尖，使针体与图钉帽的上下视觉比例更匀称舒展。","Refined the upright Focus pin icon proportions by slightly raising the flange and lengthening the needle so the top body and lower pin feel evenly balanced."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 37, items: {
      improved: [
        ["将聚焦模式顶部「置顶」按钮图标调整为竖向饱满对称图钉（10.4×11px 轮廓），与相邻漏斗过滤、聚焦图标保持一致的视觉体量与重心。","Updated the Focus mode pin-on-top toolbar icon to a full, symmetrical upright pushpin matching the visual weight and bounding box of the neighboring filter and focus icons."]
      ],
      fixed: [
        ["修复 Google Antigravity 后台进程统计偶发残留已结束/已停止常驻进程（如已关闭的守护进程仍显示在 `N shells still running`）的问题：`agy_sessions.py` 现同步解析 `manage_task(Action=\"list\")` 快照、`Task: <id>` + `Status:` 状态行以及多消息合并的 `SYSTEM_MESSAGE`，并递增历史缓存版本号自动刷新。","Fixed stale completed or killed background shells/daemons lingering in Google Antigravity's `N shells still running` count by reconciling `manage_task(Action=\"list\")` snapshots, `Task: <id>` status lines, and multi-message `SYSTEM_MESSAGE` payloads in `agy_sessions.py`."]
      ]
    } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 36, items: { fixed: [
      ["修复侧栏连接器分组标题与平铺运行列表中 `pi` 图标被 `.ts-cxl:not(.busy)` 强制变灰（以及 `Claude Code` / `Codex` 图标继承淡灰色）的问题，所有连接器在侧栏统一以各自品牌原色显示。","Fixed the `pi` connector icon being forced monochrome grey by `.ts-cxl:not(.busy)` (and `Claude Code` / `Codex` inheriting muted grey) in sidebar group headers and the flat running list; all sidebar connector icons now render in their brand colors."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 35, items: { improved: [
      ["移除底部「运行中命令」浮层弹窗（`.agent-footer-cmd`）条目左侧的灰色圆点，并取消下方 `$ cmd` 行的多余左侧缩进，使命令标题与命令正文左对齐更清爽。","Removed the grey leading dot from items in the footer running-command popover (`.agent-footer-cmd`) and aligned the `$ cmd` line flush left with the title."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 34, items: { improved: [
      ["重设计辅助侧栏分区标题与统计布局：标题行去掉冗长的 `· 0 运行中 · N 已结束` / `· N 完成 · 0 进行中 · 0 待办` 数字串，仅保留清爽分组标题（仅在有运行中项时在右侧显示轻量实时徽章）；非零统计指标统一收敛进展开后的紧凑胶囊条（`.st-fstats`），并优化分组字体与元数据区分隔线。","Redesigned secondary sidebar section headers and stats: removed noisy inline `· 0 running · N finished` counts from section titles (keeping only a subtle right-aligned live badge when items are actively running), moved non-zero breakdown pills inside each expanded section (`.st-fstats`), and refined typography and metadata divider."],
      ["调整对话区收藏与标记消息框（`.message-reply` / `.blk.vs-flag`）的水平外延，使左右边框与用户消息块一致直接贴齐面板边缘，与左侧 `●` 圆点留出完整 10px 呼吸间距，不再贴着圆点挤压。","Aligned favorited and flagged assistant message outlines (`.message-reply` / `.blk.vs-flag`) flush with the pane edges (matching prompt blocks), giving the left `●` marker clean 10px breathing room instead of colliding with the outline."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 33, items: { improved: [
      ["为发版脚本 `tools/version.py` 增加强制更新日志校验：若 `ui/studio/changelog.js` 缺少非空的 `pending` 更新日志条目，安装 UI 或打包暂存将直接报错中止，杜绝再出现空版本号记录；同时补齐近期 `Dev 22–32` 全部更新内容。","Enforced release-note validation in `tools/version.py`: `install-ui.sh` and `stage-app.sh` now fail with an error if `ui/studio/changelog.js` lacks a non-empty `pending` entry, preventing empty version stubs; backfilled all `Dev 22–32` notes."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 32, items: { fixed: [
      ["修复 macOS 桌面窗口缩窄到 600px 以下时误切手机模式隐藏顶栏、导致系统红黄绿灯盖住左侧活动栏与标签页的问题：原生桌面窗口不再随窄窗触发 `st-phone` 与隐藏顶栏。","Fixed narrow macOS desktop windows (<600px) switching into phone layout and hiding the top titlebar, which caused macOS traffic lights to overlap the activity bar and tabs."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 31, items: { improved: [
      ["重绘聚焦模式顶部「置顶」按钮图标为 45° 斜向 SF Symbols 风格图钉，与相邻过滤、文本、聚焦图标保持统一的光学尺寸与线条粗细，激活态改为柔和蓝色描边与轻填充。","Redesigned the Focus mode pin-on-top toolbar icon to a balanced 45-degree SF Symbols style pin matching neighboring icon proportions and stroke weight, with a refined blue active tint."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 30, items: { fixed: [
      ["修复收起主侧栏或退出聚焦模式后非聚焦窗口最小宽度未即时刷新、仍停留在含侧栏宽度的旧值的问题：改为通过 `MutationObserver`、`ResizeObserver` 与 `.st-ecol` 实测差值实时同步 `window.minSize`。","Fixed non-Focus minimum window width staying stuck at the sidebar-open width after collapsing the sidebar or exiting Focus mode by tracking visible chrome reactively via `MutationObserver`, `ResizeObserver`, and live `.st-ecol` deltas."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 29, items: { fixed: [
      ["修复底部 `N shells still running` 按钮被强制覆盖成灰色导致黄色高亮未生效的问题，统一采用柔和主题适配的 `waitingColor()` 琥珀黄。","Fixed `N shells still running` in the footer staying grey due to an explicit `!bgSummary` override, now consistently using the theme-adapted `waitingColor()` amber."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 28, items: { improved: [
      ["将全局「运行中/已打开」平铺列表的状态圆点移至会话行右侧（左侧图标 + 中间名称 + 右侧状态点），并将侧栏搜索框占位文字改为「搜索会话名称」。","Moved status dots to the right edge of rows in the flat running/open sidebar list and updated the sidebar search placeholder to 'Search session names'."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 26, items: { fixed: [
      ["修复 `pi` 连接器启动顺序回归导致左侧栏 `pi` 分组消失的问题，将 `models.json` 预读移至初始化完成之后。","Fixed a startup ordering regression in `pi.js` that caused the `pi` section to disappear from the sidebar by deferring `models.json` preloading until initialization completes."],
      ["修复后台 shell 弹窗名称每次点开才重新翻译的问题：统一对话正文、底部预热、后台弹窗与辅助侧栏剥离 `[HH:MM:SS]` 前缀后共用同一翻译缓存 key，并通过 `BroadcastChannel` 跨窗口实时共享内存缓存。","Fixed background shell popovers re-translating titles on every open by stripping `[HH:MM:SS]` prefixes uniformly across chat, pre-warm, popover, and secondary sidebar, and added cross-window translation cache sync via `BroadcastChannel`."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 25, items: { added: [
      ["聚焦模式激活时在聚焦按钮右侧新增逐窗独立的「窗口置顶」按钮（原生 `window.alwaysOnTop` 切换浮动层级，退出聚焦自动恢复普通层级）；标签组切换按钮在仅单组置灰时自动隐藏。","Added a per-window Always-on-Top toggle button right next to the Focus button when Focus mode is active (native `window.alwaysOnTop`, automatically resets on exit), and hid the disabled tab-group switcher when only one group exists."]
    ], improved: [
      ["统一聚焦与非聚焦模式的内容区最小尺寸（`380×300`）：非聚焦窗口最小尺寸动态等于内容区最小尺寸加当前可见外围区空间，消除两模式缩放行为差异。","Unified minimum content dimensions (`380×300`) across Focus and non-Focus modes by syncing non-Focus `window.minSize` dynamically to content floor plus visible chrome."],
      ["精简底部 `···` 菜单：固化默认启用运行状态行、禁用旧「状态信息」行并移除两项手动开关；将「任务清单」更名为「步骤清单」。","Streamlined the footer `···` menu by always enabling the work line, disabling the legacy status-info line, removing both manual toggles, and renaming '任务清单' to '步骤清单'."]
    ], fixed: [
      ["修复复杂长路径工具调用显示为 `Update(8;;https://...#vs-file:...)` 的解析截断问题：`clipLine()` 取消 OSC-8 序列 256 字符上限，完整保留任意长度编码路径链接。","Fixed long or complex file paths rendering broken `Update(8;;https://...#vs-file:...)` text by removing the 256-character cap on OSC-8 sequences in `clipLine()`."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 23, items: { added: [
      ["在辅助侧栏会话名称与 `Session ID` 右侧分别增加独立复制图标按钮（点击后原地切换绿色对勾反馈），文字本身支持完整折行展示与正常划选。","Added dedicated copy icon buttons beside both the session name and `Session ID` in the secondary sidebar (with inline green checkmark feedback) while keeping the full text cleanly selectable."]
    ], improved: [
      ["重做全局浮动提示（`.st-toast`）为顶栏下方居中的毛玻璃圆角胶囊，配备细边框、轻量阴影与成功操作绿色对勾图标。","Redesigned floating `.st-toast` notifications as a centered frosted-glass pill beneath the titlebar with hairline border, refined shadow, and green checkmark icon."]
    ], fixed: [
      ["修复 `pi` 上下文百分比错算（如 `deepseek-v4-pro` 显示 `377%`）：直接读取 `~/.pi/agent/models.json` 的真实 `contextWindow`（如 `1M`）并结合模型目录计算，同时在 `compaction` 后重置计数。","Fixed `pi` context percentage miscalculation (e.g. `377%` on `deepseek-v4-pro`) by reading real `contextWindow` values from `~/.pi/agent/models.json` and the model catalog, and resetting context after compaction."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 22, items: { fixed: [
      ["修复 `pi` 运行中会话同时出现 `* Worked for ...` 与 `* Working...` 的问题：在仍处于运行或工具间隙思考态时跳过提前结算并自动清理误写入的完成统计。","Fixed running `pi` sessions showing both `* Worked for ...` and `* Working...` simultaneously by skipping premature `finishTurn()` while active/mid-turn and clearing stale auto stats."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 21, items: { added: [
      ["在辅助侧栏会话名称下方新增可扩展的元数据（metadata）区域，首批展示当前会话的 `Session ID`（等宽字体展示并支持点击一键复制）。","Added an extensible session metadata section directly under the session name in the secondary sidebar, starting with `Session ID` (monospace display with click-to-copy)."]
    ], improved: [
      ["优化拖出独立窗口时的浮动胶囊提示：自动夹紧在窗口边缘内不再被裁切显示不全，跨过窗外 24px 判定线后即时切换为高亮蓝色「新窗口打开」状态胶囊，拖回窗内自动还原。","Improved tear-off drag pill: clamped inside viewport edges so titles are never clipped, and switches cleanly to a highlighted blue 'New window' pill once dragged past the 24px tear-off threshold."]
    ], fixed: [
      ["修复拖出独立窗口后顶栏第一个布局按钮自动出现蓝色焦点框的问题：为标题栏 `.st-lay` 工具按钮设置 `tabindex=\"-1\"` 并去除默认焦点环，同时在备用窗激活后将焦点延迟落回会话输入框。","Fixed newly torn-off windows automatically focusing the first titlebar layout button with a blue focus ring by setting `tabindex=\"-1\"` on `.st-lay` chrome buttons and refocusing the active pane after window activation."],
      ["修复 `pi` 大会话侧栏标题与标签页名称不一致的问题：当 `/name` 写入的 `session_info` 落在文件中间（超过开头 96KB 又早于末尾 64KB）时，现通过 `grep` 定位最后一条 `session_info` 并保留已缓存名称，同时在 `Runtime` 解析到 `session_info` 时实时回写侧栏列表与缓存。","Fixed `pi` sidebar session titles mismatching the tab name on large sessions where `session_info` sits between the 96KB head and 64KB tail windows by scanning for the latest `session_info`, preserving cached names across file growth, and syncing live renames back to the sidebar."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 19, items: { added: [
      ["支持直接从左侧边栏将任意会话拖出窗口外（超出窗口边界 24px 松开）打开独立窗口或拖入其他窗口，无需先在当前窗口点开标签页。","Added direct tear-off from the sidebar: drag any session row outside the window (>24px past the edge) to open it in an independent window or drop it into another Studio window without opening a tab first."]
    ], fixed: [
      ["修复连续拖入第 2 张截图时失效的问题：`WebView` 接管的外部文件拖放在 `draggingEnded` 中不再误调 `super.draggingEnded`（避免破坏 `WKWebView` 内部拖放状态机），同时按 `draggingSequenceNumber` 跟踪拖放会话、解析 `standardizedFileURL`、支持 `pageZoom` 坐标换算及原始 PNG/TIFF 图像数据兜底保存。","Fixed dragging a 2nd consecutive screenshot into Vibing Studio failing: `WebView` now tracks externally-handled drag sessions by `draggingSequenceNumber` and no longer forwards unmatched `super.draggingEnded` calls to `WKWebView`, while also resolving `standardizedFileURL`, scaling drop coordinates by `pageZoom`, and falling back to saving raw PNG/TIFF drag payloads."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 17, items: { fixed: [
      ["修复多窗口下点更新只刷新当前一个窗口、导致不同窗口停留在不同版本号的问题：点击更新现通过 `window.reloadAll` 与跨窗口广播一次性同步刷新所有窗口并重建预热备用窗，且复用备用窗前会校验 `LocalUI.stamp()` 杜绝拖出旧版窗口。","Fixed UI update reload only refreshing the clicked window and leaving sibling windows on stale versions: updating now reloads all open windows simultaneously via `window.reloadAll` and cross-window broadcast while invalidating stale prewarmed standby windows."],
      ["修复点「重启以更新」或退出重开后只剩主窗口、其余独立窗口全部丢失的问题：`AppDelegate` 现持久化所有已打开的独立窗口（`winId`、位置尺寸与远程连接），重启后自动全部恢复并还原各自标签页布局。","Fixed restarting to update or relaunching dropping all secondary windows and leaving only the main window: `AppDelegate` now persists and restores all open extra windows with their exact `winId`, frames, and tab layouts."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 16, items: { added: [
      ["为 `pi` 连接器补齐底部栏上下文用量（`Context XX% used`）与按当前模型服务商自动适配的共享额度/余额显示（DeepSeek `/user/balance` 与 OpenRouter 额度 120s 共享节流缓存 + 出错 5 分钟退避，Codex / Claude / Antigravity 直接复用已有连接器缓存避免重复查询触发风控；点击额度弹出余额明细）。","Added context usage (`Context XX% used`) and provider-aware shared quota/balance display to the `pi` connector footer (throttled 120s shared cache with 5m error backoff for DeepSeek `/user/balance` and OpenRouter; reuses existing Codex/Claude/AGY connector caches with zero duplicate requests; clicking opens a balance details popover)."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 15, items: { improved: [
      ["统一底部完成行（`Worked for … · 12:02 · N shells still running`）分隔符为轻巧中点 `·`，并将 `still running` 文字高亮为黄色便于辨识。","Unified footer completion line separators to middle dots (`·`) and highlighted the `still running` summary in yellow."],
      ["补齐 `pi` 连接器底部栏思考强度（thinking/reasoning effort）显示与切换：从会话开头 `thinking_level_change` 与 `settings.json` 的 `defaultThinkingLevel` 读取，大文件尾部截断也不再丢失。","Added thinking/reasoning effort display and selector to the `pi` connector footer by reading `thinking_level_change` from session metadata and `defaultThinkingLevel` from `settings.json`, even for large truncated sessions."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 13, items: { improved: [
      ["拖出标签页成为独立窗口提速至 10ms 内：原生壳在后台静默预热隐藏备用 `WebController`（`?standby=1`），拖出标签页或新建窗口时直接复用已启动好的运行时并通过 `standby.open` 瞬时打开目标页，免去冷启动 300–500ms 延迟。","Accelerated tearing off a tab into an independent window from ~300–500ms down to <10ms by prewarming a hidden standby `WebController` (`?standby=1`) in the background and activating it instantly via `standby.open`."]
    ], fixed: [
      ["全面加固窗口“僵死”防护：在 `desk.js` / `desk.css` 中补齐显示桌面、台前调度、捏合滚轮对单窗模式的屏蔽及 `pointer-events` 兜底；在 `studio.js` 中为模态层增加 `MutationObserver` 自愈守卫（防止异常移除弹窗后 `#desktop.inert` 残留）；为 Focus 过渡 `WorkspaceShield` 增加 2 秒超时保护，并在 `WebView.draggingEnded` 中清理取消拖放状态。","Hardened all remaining full-window interaction freeze vectors: guarded Show Desktop, Stage Manager, and wheel pinch in `desk.js` / `desk.css`, added a self-healing `MutationObserver` in `studio.js` to clear orphaned `inert` locks if a modal detaches unexpectedly, added a 2s safety timeout on `WorkspaceShield`, and reset drag state in `WebView.draggingEnded`."],
      ["修复外部终端关闭 AGY 后对话中未完成的 `Update N steps` 仍持续闪烁计时的问题：会话进入空闲态时自动收敛挂起的 `running` 工具状态并停止动画。","Fixed stale `Update N steps` tool rows continuing to flash and tick after an external AGY terminal exits by settling dangling `running` tools once the session is idle."],
      ["修复终端中运行中或空闲驻留的 `pi` 交互式会话在侧栏「运行中/已打开」筛选下不显示的问题（按本机 `pi` 进程的工作目录自动识别对应活跃会话），并去重 `Running N shell commands` 无描述命令的重复显示与对齐换行缩进。","Fixed interactive `pi` sessions running in Terminal not appearing in the sidebar running/open filter (now matched by active `pi` process CWDs), and removed duplicate command lines while aligning wrapped lines under `Running N shell commands`."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 10, items: { fixed: [
      ["修复窗口偶发完全「僵死」（画面与会话仍正常更新但所有点击与交互全部无响应）的致命问题：阻止旧桌面版 `desk.js` 的热角与调度中心（`#desktop.mc`）在 Vibing Studio 单窗模式下被误触发并给 `#win > *` 套上 `pointer-events: none`。","Fixed intermittent full-window interaction freeze (live sessions kept updating while all clicks and inputs stopped responding): prevented legacy virtual-desktop Mission Control (`#desktop.mc` hot-corner / Launchpad / Spaces) in `desk.js` from activating in Vibing Studio and applying `pointer-events: none` to `#win > *`."],
      ["修复 `pi` 连接器在长耗时命令或 DeepSeek 长思考超过 20–60 秒后丢失运行状态、底部不显示 `Working` 且侧栏「运行中」筛选显示空的问题。","Fixed `pi` connector dropping running state (`Working` footer and sidebar running filter) when shell commands or long model thinking exceed 20–60 seconds by checking active `pi` processes and mid-turn session state."],
      ["修复 Focus 模式最小窗口宽度随进入时窗格宽度漂移（过宽卡在 720px 或过窄挤坏顶栏）的问题，统一为稳健的 `380×300`（窄分屏下保底 `320×240`）。","Fixed Focus mode minimum window size drifting with the source pane width (stuck at 720px or crushing the header on narrow splits) by enforcing a consistent `380×300` floor (`320×240` minimum on narrow splits)."],
      ["修复侧栏只读会话空心圆点被误隐藏（仅应在顶部标签栏隐藏）以及全局筛选平铺列表丢失连接器图标的问题。","Restored hollow read-only status dots in the sidebar (keeping them hidden only in the top tab bar) and added connector icons before status dots in the global running-only flat list."]
    ], improved: [
      ["底部步骤计数 `X/X steps` 在全部完成后于原位绿色闪烁提示 `X Steps Done!` 2 秒再自动收起。","Footer step counter (`X/X steps`) now flashes `X Steps Done!` in green for 2 seconds in place upon completion before clearing."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 9, items: { fixed: [
      ["修复 AGY 排队中的待发消息（`🕒`）错位挂接上一轮实时思考与回复的问题：`rt.plannerFrame` 现按 `userStep` 精确绑定对应轮次，不再把上一轮的流式输出渲染到末尾排队消息下方。","Fixed queued pending AGY messages (`🕒`) erroneously displaying the previous turn's live thinking and reply underneath them: `rt.plannerFrame` now binds strictly to the matching `userStep` turn (and skips `pendingDelivery` turns) in both TUI and GUI views."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 8, items: { fixed: [
      ["修复 AGY 发生 API/安全过滤错误后自动重试时，错误提示被推到后续思考块下方、导致前后两段思考看起来合并在一起的问题：在流式思考或正文接入前先将挂起的 `turn.error` 原位落盘为 `agyError` 并在 GUI/TUI 中按发生顺序独立渲染。","Fixed AGY retry error ordering where an API/safety error appeared below the post-retry thinking block instead of between the pre-error and post-error thinking blocks: pending `turn.error` is now flushed in place as an inline `agyError` part before appending subsequent live thinking/text in both TUI and GUI views."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 7, items: { fixed: [
      ["修复 AGY 流式回答期间思考块（thinking）在正文下方重复渲染第二遍的问题：当 ACP 思考结束转入正文流式时，`plannerFrame` 合并逻辑现会比对已有思考块与正文内容去重，不再因 `streaming` 变为 `false` 且无 `step` 编号而重复追加。","Fixed AGY streaming rendering a duplicate thinking block below the live answer: `plannerFrame` merging now deduplicates against existing thinking and text parts by content prefix/equality once ACP streaming transitions from thinking to answer."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 6, items: { fixed: [
      ["修复 TUI 终端视图中含大量粗体英文/符号的行在右侧边缘溢出并截断字符的问题：在 `P.measure()` 中实测 WebKit 合成粗体（如 Monaco）导致的单格加宽差值并自动以 `--ttu-bold-ls` 精确补偿，同时在计算 `P.cols` 时保留安全右缘余量。","Fixed bold-heavy lines in TUI transcripts overflowing and clipping characters at the right edge by measuring WebKit synthetic-bold advance widening (e.g. Monaco) in `P.measure()`, compensating it via `--ttu-bold-ls`, and reserving a safe right-edge margin when computing `P.cols`."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 5, items: { fixed: [
      ["重构消息「引用」行为：改为在输入框与已发送消息中以 `[Citing #1]` 蓝色虚线原子引用块呈现（与 `[Image #1]` 一致，支持光标整块跳过、单次退格/删除、悬停预览引用正文、点击弹窗查看与复制），不再将整段原文以 `> ` 逐行复制到输入框里。","Reworked message quoting to insert compact atomic `[Citing #1]` reference chips (styled identically to `[Image #1]` with blue dashed underline, atomic cursor/Backspace/Delete handling, hover preview, and click-to-inspect/copy modal) in both the composer and sent messages instead of pasting raw `> ` lines into the input box."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 4, items: { improved: [
      ["去掉底部后台进程详情气泡中运行中命令左侧多余的 `▶` 符号，并让标题与下方命令行左对齐。","Removed the redundant leading `▶` symbol from running shell items in the footer background-process popover and aligned the command line flush with the summary."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 3, items: { fixed: [
      ["修复底部状态栏 `1 shell still running` 点击无法向上展开详情气泡的问题：改为统一调用底部详情浮层展示正在运行的后台/常驻进程摘要、完整命令与运行时长。","Fixed clicking `1 shell still running` in the footer not opening an upward details popover by routing it through the shared footer details popover with process summaries, full commands, and elapsed time."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 2, items: { fixed: [
      ["修复 AGY 问答结果渲染与流式输出不生效的问题：将 `ask_question` 统一为 Claude Code 的 `AskUserQuestion` 样式（提问中不重复画原始工具行、答完后渲染为 `User answered Antigravity's questions: · 问题 → 回答` 且不再伪造独立用户消息）；修复带图片消息与多步工具调用后的 ACP 流式丢包、以及 `watch_planner` 帧匹配与 `load()` 覆盖流式文本的问题。","Fixed AGY answered-question rendering and broken live streaming: unified `ask_question` into Claude Code’s `AskUserQuestion` layout (`User answered Antigravity's questions: · Question → Answer` without redundant tool rows or synthetic user bubbles), and fixed ACP streaming drops on image prompts / multi-step turns as well as `watch_planner` frame matching and live text preservation across reloads."]
    ], improved: [
      ["优化「更新内容」终端视图中的行内代码样式：改为清晰正文色搭配浅色圆角胶囊底色与细边框，替换原先过淡的灰色文字。","Improved inline code styling in Release Notes (TUI view) with crisp foreground text inside a subtle bordered pill instead of low-contrast dim gray."]
    ] } },
    { date: "2026-12-06", ver: "0.3.1", devBuild: 1, items: { fixed: [
      ["修复长对话中 AGY `ask_question` 问答无法提交的问题（`GetCascadeTrajectory` 会截断早期步骤导致找不到最新提问步，现改用 `GetCascadeTrajectorySteps` 按 `stepOffset` 精准读取），同时支持直接鼠标点击问答顶部 `Q1 / Q2 / ✓ Submit` 标签页切换与提交。","Fixed AGY `ask_question` answers failing to submit in long conversations (where `GetCascadeTrajectory` truncates `steps`, now fetched directly via `GetCascadeTrajectorySteps` with `stepOffset`), and made the top `Q1 / Q2 / ✓ Submit` tab row clickable."],
      ["统一阻塞性用户输入提示色：标签圆点与底部 `Waiting for your answer` 状态均改为与 `awaiting input` 一致的蓝色（`#6eaaff`），与后台等待的黄色明确区分。","Unified blocking user-input indicators across tab dots and footer `Waiting for your answer` states to use the same blue (`#6eaaff`) as `awaiting input`, distinct from yellow background-wait dots."]
    ], improved: [
      ["补齐按自然日自动推进补丁版本号（`x.y.z` 的 `z + 1`）的构建管线，并在未跨天递增版本号时于构建与发布阶段自动报错拦截。","Added automatic daily patch-version (`z + 1`) advancement to the build pipeline along with a hard build-time error check whenever a build runs on a stale day’s version."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 66, items: { fixed: [
      ["修复 AGY / Codex 多行错误块折行后左对齐错位（段落换行回到第 0 列、续行多出空格）以及侧栏搜索（打开的 Agent / 全部 Agent）搜不到错误块内容的问题。","Fixed multi-line error block alignment drift after line wrapping (newlines snapping to column 0 and stray leading spaces on wrapped continuations) and included error blocks in both Open Agents and All Agents search."],
      ["优化后台/常驻进程展开面板：没有输出时不再渲染「还没有输出」占位框，避免浪费空间。","Omitted the empty “No output yet” placeholder box in expanded background/daemon process details when there is no output."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 65, items: { fixed: [
      ["修复 AGY 后台命令与常驻守护进程（`IsDaemon: true`）被误判为前台 `Working · running command` 并在侧栏重复显示的问题：从会话 SQLite 精确区分前台阻塞进程、后台进程与常驻进程，常驻进程不再触发 `Working` 或等待态。","Fixed AGY background commands and daemon processes (`IsDaemon: true`) being misclassified as foreground `Working · running command` and duplicated in the sidebar by distinguishing foreground, background, and daemon processes directly from SQLite; daemons no longer trigger `Working` or waiting states."]
    ], improved: [
      ["调整辅助侧栏分区顺序与命名，按「步骤 → 前台进程 → 后台进程 → 常驻进程」清晰分层（不再混用「任务」一词）。","Reordered and renamed secondary sidebar sections to “Steps → Foreground Processes → Background Processes → Daemon Processes” for clear separation."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 64, items: {} },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 63, items: { fixed: [
      ["修复 AGY 报错后自动重试或继续思考时，底部状态栏与标签圆点长时间卡在红色 `● Error`、延迟切回 `Working` 的问题：运行中不再显示上一条报错状态，并用实时 SQLite 流式帧/命令信号立即同步运行态。","Fixed the footer status and tab dot lingering on red `● Error` after AGY recovers and resumes thinking/working by clearing `errorLabel` while working and immediately reflecting live SQLite planner/command activity in session state."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 62, items: { fixed: [
      ["修复开启 AGY 终端时 Vibing Studio 不同步流式显示回复的问题：改用非阻塞可恢复的 SQLite WAL 监听（解决 WAL checkpoint/无 `-wal` 文件时中断与子进程泄漏）、修复 `rowCache` 缓存遮挡流式帧，并在图形视图中同步支持流式渲染。","Fixed live reply streaming not syncing to Vibing Studio while an AGY terminal is open by making the SQLite WAL watcher resilient to checkpoints and missing WAL files (and eliminating leaked watcher processes), bypassing stale `rowCache` entries during streaming, and rendering live frames in GUI view as well."],
      ["修复 AGY 底部「running command」气泡和辅助侧栏「正在运行」区块只显示 `Running command…` 看不到实际命令内容的问题：通过 SQLite 状态索引实时推送正在执行的命令、摘要与耗时，并在辅助侧栏直接展示可展开的完整命令。","Fixed AGY’s “running command” footer popover and secondary sidebar “Running” section showing only `Running command…` without command details by pushing live commands, summaries, and elapsed times via the SQLite status index and rendering expandable live commands in the sidebar."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 61, items: { fixed: [
      ["修复底部「Waiting for background terminal」气泡中后台命令被截断、显示不全的问题：从 AGY 会话数据库补全被终端托盘省略号截断的完整命令与摘要，并将气泡正文改为自动换行完整展示（超长脚本支持滚动）。","Fixed background terminal commands being truncated inside the “Waiting for background terminal” footer popover by resolving full commands and summaries from the AGY session database and wrapping popover text cleanly instead of single-line ellipsis clipping."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 60, items: { improved: [
      ["优化带图标的文件链接与长文件名折行：图标始终与后面的文件名/首字绑定，不再独自占一行或留在行尾；超长文件名、路径和 URL 换行时优先在 `_`、`/`、`-`、`.` 等分隔符处断行，避免把后缀和单词拦腰截断。","Improved wrapping for icon-prefixed file links and long filenames: link icons stay attached to the following filename/character instead of wrapping onto an orphan line, and overlong filenames, paths, and URLs now prefer breaking at natural separators (`_`, `/`, `-`, `.`) rather than splitting extensions mid-word."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 59, items: { fixed: [
      ["在内置访达的文件与文件夹右键菜单顶层恢复「在系统访达中打开 / 显示」（Windows 上为「在文件资源管理器中打开 / 显示」），无需再在「快速操作」子菜单中查找。","Restored top-level “Open / Show in System Finder” (“Open / Show in File Explorer” on Windows) in the built-in Finder item context menu instead of hiding it only inside Quick Actions."],
      ["修复 Markdown 表格中的文件链接图标在逐格渲染模式下多留出一个占位空单元、导致列边框右移和图标后出现多余下划线空隙的问题。","Fixed Markdown table alignment shifts and stray leading underline gaps caused by link icons leaving behind the second placeholder cell in per-cell table rendering."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 58, items: { fixed: [
      ["修复 VS Code 工作台样式下主侧栏 Agents 列表因外层卡片 `overflow: hidden` 导致无法垂直滚动的问题，并让列表在重绘时保持当前滚动位置。","Fixed the primary sidebar Agents list being unable to scroll vertically under the VS Code workspace card’s `overflow: hidden`, and preserved scroll position across sidebar re-renders."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 57, items: { improved: [
      ["底栏步骤计数在存在进行中的步骤时显示当前步骤序号（如已完成 2 步、正在执行第 3 步时显示 `3/5 steps`）。","Footer step counter now reflects the current in-progress step index (e.g., showing `3/5 steps` when 2 are completed and step 3 is in progress)."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 56, items: { fixed: [
      ["修复 AGY 会话按 `Esc` 无法中断当前运行的问题：空闲 ACP 进程不再误拦终端会话的中断请求，失败/取消后的 ACP 进程会自动退出，修复 Terminal.app 激活竞态并支持 tmux 直接中断，且焦点不在输入框时按 `Esc` 也能中断并显示中断错误提示。","Fixed pressing `Esc` failing to interrupt running AGY sessions: idle ACP owners no longer intercept terminal interrupts and exit cleanly after cancelled/failed turns, fixed the Terminal.app activation race, added tmux interrupt support, allowed `Esc` to interrupt even when focus is outside the composer, and surfaced interrupt error notices."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 55, items: { added: [
      ["记录所有连接器（AGY、Codex、Claude Code、DeepSeek Harness、Paimon）的额度与余额历史到本地 `quota-history.jsonl`，包含账号和机器信息。","Record quota and balance history for all connectors (AGY, Codex, Claude Code, DeepSeek Harness, Paimon) to `quota-history.jsonl`, including account and machine info."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 54, items: { improved: [
      ["其他账号的只读会话不再在标签栏和侧栏列表中显示圆点。","Read-only sessions from other accounts no longer show status dots in the tab bar or sidebar."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 53, items: { improved: [
      ["AGY 底部「running command」展开后显示正在运行的实际命令、摘要和耗时，气泡字体与额度展开保持一致。","Expanding AGY’s “running command” footer item shows the live command, summary, and elapsed time with the same popover font as the quota popup."]
    ], fixed: [
      ["修复非当前账号 Codex 会话中回复图片无法预览的问题，原文件缺失时回退显示会话中记录的图片快照。","Fixed reply image previews in other-account Codex sessions by falling back to embedded `view_image` snapshots when the file is missing."],
      ["修复查看其他账号的只读 Codex 会话时，底栏不显示当前登录账号额度的问题。","Fixed Codex quota missing from the footer when viewing read-only sessions from another account."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 52, items: { improved: [
      ["AGY 底部状态栏的「running command」支持点击向上展开查看详情。","AGY’s “running command” status in the footer can now be clicked to open a details popover."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 51, items: { improved: [
      ["底部后台终端与后台 Agent 等待状态支持点击向上展开查看列表。","Footer wait statuses for background terminals and agents can now be clicked to open a details popover."],
      ["AGY 底部右侧显示「x/y Steps」，并移除左侧重复的步数显示。","AGY displays “x/y Steps” on the right side of the footer and removes the duplicate step count on the left."],
      ["所有「xxx for 0s」状态在 0 秒时隐藏「for 0s」。","Status timers omit “for 0s” when the elapsed duration is zero."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 50, items: { improved: [
      ["底部任务清单改名为「Steps」，已完成步骤展示在顶部，与右侧边栏共用翻译缓存，并支持点击切换原文与译文。","Renamed the footer task list to “Steps”, placed completed steps at the top, shared translation cache with the sidebar, and added click-to-toggle between original and translated text."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 49, items: { improved: [
      ["AGY 底部状态栏菜单中的「运行模式」标注为「运行模式 (agy)」。","Labeled AGY’s footer menu toggle as “Run Mode (agy)”."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 48, items: { fixed: [
      ["修复对话正文中的状态圆点在小数像素下渲染为圆角方块的问题。","Fixed transcript status dots rendering as rounded squares at subpixel cell widths."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 47, items: { added: [
      ["支持以只读方式浏览其他 Codex 账号的本地历史会话，并拦截写入操作。","Added read-only browsing for local Codex conversations belonging to other accounts while blocking write actions."]
    ] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 46, items: { improved: [["用量上限归入「提示」，可单独筛选和忽略。","Usage limits appear under Warning and can be filtered or dismissed."]] } },
    { date: "2026-12-06", ver: "0.3.0", devBuild: 45, items: { fixed: [["用量上限错误以红点显示。点击「忽略错误」后，按钮立即消失并保留错误原文。","Usage-limit errors use a red dot. Ignoring an error removes the button immediately and keeps the original message."]] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 44, items: { fixed: [["Codex 达到用量上限时，会话保留原始错误和重试时间。","Codex conversations retain the usage-limit error and retry time."]] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 43, items: { improved: [
      ["Mac 程序坞角标显示需要回答、授权或处理最近一轮错误的会话数。同一会话打开多次只计一次。","The Mac Dock badge counts sessions awaiting input or approval and open sessions with an unread error in their latest turn. Each session counts once."],
      ["搜索范围菜单在当前项右侧显示蓝色勾号。Agents 和连接器的搜索框与搜索侧栏使用相同的文字样式。","The search scope menu marks the selected scope with a blue check on the right. Agents and Connectors search fields match the Search sidebar typography."]
    ], fixed: [
      ["在长会话中忽略错误时保留阅读位置。AGY 中内容相同的多次错误可分别忽略。","Ignoring an error preserves your place in long conversations. Identical AGY errors can be dismissed individually."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 42, items: { improved: [
      ["从窗口左右边缘调整宽度时，可见对话按列换行。左右分屏时，窗口的吸附步长按当前分组的宽度比例计算。","Resizing from either window edge rewraps the visible conversation by column. In a horizontal split, window resize increments account for the active group’s share of the width."],
      ["标签组概览在正在使用的组名下显示「当前分组」。","The tab group overview labels the active group “Current group”."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 41, items: { improved: [
      ["横向拖动窗口时保留已显示的终端会话正文，宽度停稳后再按新宽度换行。","Terminal conversations keep their text visible as you resize the window horizontally and rewrap when the width settles."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 40, items: { fixed: [
      ["向正在运行的 AGY 终端发送图片时，每条消息在待发送列表中只显示一次，附件编号也只显示一次。","Sending an image to a running AGY terminal now shows one queued message with a single attachment label."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 39, items: { fixed: [
      ["退出聚焦时，工作区围绕当前标签组原地展开。修复了侧栏宽度变化或窗口靠近屏幕上沿时分栏跳位的问题。","Leaving focus keeps the active tab group in place, including after sidebar changes or when the window is near the top of the screen."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 38, items: { improved: [
      ["标签组和标签页概览在当前标题下显示「当前」。鼠标移出预览后，蓝框回到当前项。","The tab and group overviews label the active item “Current”. Its blue outline returns when the pointer leaves a preview."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 37, items: { improved: [
      ["标签组概览和标签页概览的预览标题统一为常规字重，移除了标题底框。","Captions in the group and tab overviews now use regular-weight text without a background."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 36, items: { fixed: [
      ["组切换概览中，后台组的会话预览显示当前阅读位置。窗口顶部的标签栏在概览期间隐藏。","The group switcher now previews each background conversation at its reading position and hides the window’s tab bar while open."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 35, items: { improved: [
      ["组切换概览展示每组的标签栏和当前内容，预览下方只显示标题。","The group switcher previews each group’s tab bar and content, with just its title below."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 34, items: { fixed: [
      ["进入或退出标签组聚焦时，避免分栏线和旧窗口内容短暂闪现。","Fixed a flash of the previous layout or split divider when entering and leaving tab group focus."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 33, items: { fixed: [
      ["切换标签组时，概览保留标签栏，并在退出聚焦时对齐当前组。","The group overview keeps the tab bar visible. Exiting focus anchors the workspace to the selected group."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 32, items: { improved: [
      ["聚焦时，点叠放方框可在概览中预览并切换标签组。","In focus mode, click the overlapping squares to preview and switch tab groups."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 31, items: { fixed: [
      ["移动聚焦窗口或切换标签组后，退出聚焦会在当前标签组所在的屏幕位置展开工作区。","After moving the focus window or switching groups, leaving focus expands the workspace around the current group’s screen position."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 30, items: { fixed: [
      ["退出聚焦时，正文保持分栏宽度和阅读位置。","Leaving focus keeps the transcript at its pane width and reading position."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 29, items: { fixed: [
      ["聚焦保留当前标签的面包屑和正文位置。","Focus preserves the current tab’s breadcrumbs and content position."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 28, items: { improved: [
      ["聚焦时，拖动标签栏空白处可移动窗口，点击聚焦按钮右侧可切换标签组。","In focus mode, drag the empty tab bar to move the window. Use the button beside Focus to switch tab groups."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 27, items: { fixed: [
      ["退出标签组聚焦时，分栏保持原宽度，主侧栏恢复到原位。","Leaving group focus preserves the pane width and restores the sidebar in place."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 26, items: { improved: [
      ["聚焦当前标签组时可切换组内标签，Working 保持在输入框下方。","Focus a tab group and switch between its tabs. Working stays below the input."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 25, items: { improved: [
      ["消息筛选子项和上一级文字对齐，勾显示在图标列。","Message filter subitems align with their parent labels, with checkmarks in the icon column."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 24, items: { improved: [
      ["聚焦保留分栏的原位、尺寸和当前标签。再次点击同一按钮恢复窗口。","Focus keeps the pane in place at its original size with only its current tab. Click Focus again to restore the window."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 23, items: { fixed: [
      ["AGY 连续排队的消息逐条显示，包括内容相同的消息。","AGY shows each queued message separately, including repeated text."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 22, items: { fixed: [
      ["在 AGY 运行期间追加消息时，会话会在输入框上方显示待发送的消息。","Messages queued while AGY is working now appear above the input until accepted."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 21, items: {} },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 20, items: { added: [
      ["点击标签栏中的聚焦按钮可单独查看当前标签，再点右上角按钮恢复布局。","Focus a tab to view it on its own. Use the upper-right button to restore the layout."]
    ], improved: [
      ["AGY 当前活动没有附带用时时，Studio 会补上计时。","Studio times AGY activities that do not report their own duration."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 19, items: { improved: [
      ["只有两个相邻标签都未选中时，才显示短分隔线。","A short divider appears only between two inactive tabs."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 18, items: { improved: [
      ["AGY 的 Working 状态显示当前活动和命令用时，标签分隔线居中对齐两页交界。","AGY shows the current activity and command time beside Working. Tab dividers are centered on the shared edge."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 17, items: { fixed: [
      ["AGY 错误带有「忽略错误」按钮时，后面的消息也会隔开一行。","AGY errors with an Ignore error button keep a blank line before the next message."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 16, items: { improved: [
      ["文件拖入会话时，遮罩更淡，中央提示带有独立底色和投放图标。","Dragging files into a conversation shows a lighter overlay with a drop icon and a solid background behind the hint."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 15, items: { fixed: [
      ["终端会话中的错误与前后消息之间各留一行。","Terminal conversations leave a blank line between an error and the surrounding messages."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 14, items: { improved: [
      ["拖动标签页时显示细线框，相邻标签之间统一使用居中的短分隔线。","Dragged tabs have a thin outline, and adjacent tabs share a short, centered divider."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 13, items: { improved: [
      ["将文件拖入会话时，投放区域的遮罩更清晰。","The drop area is easier to see when dragging files into a conversation."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 12, items: { fixed: [
      ["AGY 图片在内嵌模式下加载后直接显示，图形视图中的同一附件只显示一次。","Inline AGY images appear as soon as they load, and the graphical view shows each attachment once."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 11, items: { fixed: [
      ["从 Antigravity CLI 发送的图片现在会显示在对应的消息里，旧会话也可查看原图。","Images sent from Antigravity CLI now appear on their messages, including in existing conversations."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 10, items: { fixed: [
      ["Antigravity 终端回到输入提示后，Studio 同步退出工作状态。","Studio clears the working indicator when the Antigravity terminal returns to its prompt."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 9, items: { fixed: [
      ["向已打开的 Antigravity 终端连续发送消息或图片时，后续输入可直接提交。","Send consecutive messages and images to an open Antigravity terminal without waiting for a previous reply."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 8, items: { fixed: [
      ["Antigravity 终端显示中断时，Studio 同步显示中断并停止后台等待计时。","Studio now shows an interruption when the Antigravity terminal reports one and clears the background wait timer."]
    ] } },
    { date: "2026-12-05", ver: "0.3.0", devBuild: 7, items: { improved: [
      ["文件、文件夹和消息链接的图标统一使用蓝色，文件类型仍可通过图形区分。","File, folder, and message link icons now share one blue. Their shapes still distinguish file types."]
    ] } },
    { date: "2026-12-04", ver: "0.3.0", devBuild: 6, items: { fixed: [
      ["修复终端会话里的授权请求被输入框遮住的问题。","Approval requests are fully accessible above the terminal composer."]
    ] } },
    { date: "2026-12-04", ver: "0.3.0", devBuild: 5, items: { fixed: [
      ["正文视图中，中断提示紧接最后一条命令的输出。","In the conversation body view, the interruption notice appears directly below the last command’s output."]
    ] } },
    { date: "2026-12-04", ver: "0.3.0", devBuild: 4, items: { fixed: [
      ["更新页的中文日期使用 YYYY-MM-DD 格式。","Release dates in Chinese use YYYY-MM-DD."],
      ["打开会话筛选菜单时直接显示已就绪的计数。首次读取历史时，数量算好后出现在分类旁。","The conversation filter shows available counts immediately. On first load, each category gains its count once history is ready."]
    ] } },
    { date: "2026-12-04", ver: "0.3.0", devBuild: 3, items: { fixed: [
      ["更新页的日期与分隔线右端对齐。","Release dates align with the right edge of the divider."]
    ] } },
    { date: "2026-12-04", ver: "0.3.0", devBuild: 2, items: { fixed: [
      ["更新内容恢复连续列表，可直接向下滚动查看以前的版本。","Scroll directly through previous versions in Release Notes."]
    ] } },
    { date: "2026-12-04", ver: "0.3.0", devBuild: 1, items: { fixed: [
      ["终端提问使用主题蓝色，题干与编号选项之间留一行。","Terminal questions use the theme’s blue, with a blank line before the numbered choices."],
      ["更新日期只在各版本标题旁显示一次。","Each release date appears once beside its version."],
      ["折叠的工具调用统一显示为 Run 1 command 或 Run N commands。","Collapsed tool groups now read Run 1 command or Run N commands."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", items: {
      added: [
        ["「文件」菜单可分别打开最近的文件和 Agent。「历史记录」把两者按访问日期排列，可从菜单栏直接打开。", "Open recent files or agents from the File menu, or browse both by visit date in History."],
        ["会话漏斗可单看提问、未读消息、收藏或标记，也能区分成功和失败的工具调用。Mac 上勾选筛选项时仍可滚动正文。", "Filter a conversation by questions, unread messages, favorites, flags, or tool outcome. On Mac you can scroll the transcript while the filter menu is open."],
        ["右键消息可引用到当前草稿、收藏、标记，或连同图片复制。「复制为纯文本」只取文字，排队中的消息也能逐条操作。", "Right-click a message to quote it in your draft, save it, flag it, or copy it with images. Copy as Plain Text omits attachments. Queued messages have their own menus."],
        ["Codex 等待授权时，选项直接出现在输入框上方，可用键盘选择。历史提问保留在会话中，点击可切换已读状态。", "Codex approval choices appear above the composer and support keyboard selection. Past questions stay in the transcript and can be marked read or unread."],
        ["Agents 侧栏顶部可只看运行中或已打开的会话。设置里可指定新会话的默认密度，并随账户同步。", "Use the filter at the top of Agents to see running or open sessions. Set a default density for new conversations and sync it across your account."]
      ],
      improved: [
        ["「全部 Agent」搜索包含未打开的会话和压缩历史。重复搜索只重查有变化的记录；遇到读不到的会话时，显示数量和原因。", "All Agents search includes closed sessions and compressed histories. Repeated searches rescan changed records and report how many conversations could not be read and why."],
        ["同一会话在多个标签或分栏中打开时，共享输入框里的文字和图片。更新后后台标签会提前加载，翻过历史的标签恢复到原阅读位置。", "Tabs and split panes showing the same conversation share text and image drafts. Background tabs preload after an update and restore your place in history."],
        ["Agent 发的图片显示为带标题的编号附件，悬停预览，点击查看。普通文件链接可在 Studio 或系统应用中打开，也可右键定位文件或复制地址。", "Agent images appear as numbered attachments with captions. Hover to preview or click to view. File links can open in Studio or a system app, reveal the file, or copy its path."],
        ["图片以鼠标指向的位置缩放，支持触控板斜向平移。能放进窗口的方向自动居中，滑到边缘时停止。", "Zoom images around the pointer and pan diagonally with a trackpad. Images center along axes where they fit and stop panning at an edge."],
        ["从访达拖文件或目录到会话标签，切换后在正文上松手即可将路径加入草稿。查看或编辑代码时，当前行号随光标高亮。", "Drag files or folders from Finder to a conversation tab and drop over the transcript to insert paths. In code views and editors the line number follows the caret."],
        ["Windows 上，Studio 和终端可向同一条活动 Codex 会话追加消息。更新包下载并校验后，可重启安装或等到正常退出时安装。", "On Windows, Studio and the terminal can send to the same active Codex conversation. Verified updates can install on restart or when you quit normally."]
      ],
      fixed: [
        ["修复长会话筛选后留下大片空白、数量随滚动变化的问题。中断结果归到对应工具调用，标签上的红色数字只统计未忽略的错误。", "Filtering long transcripts no longer leaves large gaps or changes counts as you scroll. Interruptions stay with their tool calls, and the red tab count tracks unignored errors."],
        ["修复跨标签复制后只剩图片占位符，以及恢复会话时旧排队消息重复出现或出现在错误位置的问题。", "Fixed image attachments turning into placeholders after copying across tabs, and old queued messages reappearing or moving when restoring a session."],
        ["修复标签拖动指示线和最终落点不一致、Mac 启动时菜单栏缺项，以及网页前进和后退按钮在历史尽头仍可点的问题。", "Fixed tab drop indicators disagreeing with the final position, missing Mac menu headings at launch, and browser navigation buttons staying enabled at the ends of history."]
      ]
    } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 59, items: { fixed: [
      ["带图标的链接仅在文字下方显示下划线。", "Underlines on links with icons now start at the link text."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 58, items: { fixed: [
      ["终端会话里，未读提问的红框与标记消息左右对齐，问号和选项上下各留一行。", "Unread question outlines in terminal conversations now align with flagged prompt rows, with a line of padding above and below the question."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 57, items: { improved: [
      ["Agent 回复里的图片在附件编号旁显示标题。没有标题时显示图片说明，两者都为空时显示文件名。", "Images in agent replies show their title beside the attachment number, falling back to the image description or filename."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 56, items: { improved: [
      ["Agent 回复里的图片与用户发送的图片共用附件样式。默认显示为 `[Image #1]`，悬停可预览，点击可查看原图。", "Images embedded in agent replies now use the same attachment style as images you send. By default they appear as `[Image #1]`. Hover to preview or click to open."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 55, items: { improved: [
      ["会话里的长图按正文宽度预览顶部，点击「查看完整图片」可打开原图。终端视图中的图片与回复正文左对齐。", "Tall images in replies now preview the top portion at a readable width. Click View full image to open the original. Terminal previews align with the reply text."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 54, items: { improved: [
      ["「图片」默认跟随Agent：回复中嵌入的图片直接显示，普通图片链接保留为链接。菜单也可选择仅显示链接或隐藏嵌入图片。", "Images now follow the agent by default. Embedded images appear in replies and ordinary image links stay clickable. The Images menu also lets you show links only or hide embedded images."],
      ["在「错误」下可单独筛选「未读」。点击「忽略错误」会保留原记录并减少标签上的未读错误数。", "Filter unread errors under Errors. Ignoring an error keeps the original record and reduces the unread count on the tab."]
    ], fixed: [
      ["图片链接打开后，文件图标与文字一起变为已访问的紫色。", "Opening an image link turns both its file icon and label purple."],
      ["Mac 启动时立即显示完整的菜单栏标题，页面载入后即可使用相应命令。", "On Mac, the menu bar shows all its headings at startup. Page commands become available when the interface finishes loading."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 53, items: { improved: [
      ["会话中的图片链接使用蓝色文件图标。", "Image links in conversations use a blue file icon."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 52, items: { fixed: [
      ["Codex 标签的红字只统计明确错误。尚未确认送达的消息可在「投递未确认」中查看，原文和附件可取回草稿，也可单独移除记录。", "Codex tab badges count confirmed errors. Messages awaiting delivery confirmation have their own filter. Restore the text and attachments to a draft or dismiss the local entry."],
      ["会话链接和文件标签共用 Seti 的图片和 Markdown 图标。链接图标按方形显示，与文字和下划线留出间距。", "Chat links and file tabs share the Seti icons for images and Markdown. Link icons fit a square and sit clear of the label and its underline."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 51, items: { fixed: [
      ["Codex 标签上的红色数字显示会话错误数。只看「错误」时，每条发送失败的消息都可见；取消发送后，正文、标签和已打开的筛选菜单同步更新。未读提问仍可在「未读消息」中查看。", "The red number on a Codex tab shows conversation errors. The Errors filter lists each failed send. Canceling one updates the transcript, tab, and open filter menu together. Unread questions remain available under Unread messages."],
      ["聊天链接的文件图标与文字垂直对齐。", "File icons in chat links align vertically with the link text."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 50, items: { fixed: [
      ["会话筛选菜单在点击漏斗时立即打开。历史计数可在菜单打开后补齐，加载期间也可以勾选或关闭。", "The conversation filter opens as soon as you click the funnel. You can select filters or close the menu while history counts load in place."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 49, items: { fixed: [
      ["长 Codex 会话按完整历史筛选，向上滚动后计数保持一致。工具中断随所属调用显示，整轮停止也不会另计一条错误。", "Codex filters use the complete conversation history. Counts stay consistent while scrolling. Interrupted calls retain their status, and stopping a turn adds no separate error."]
    ], improved: [
      ["提问的问号对齐消息标记，题目换行后与首行正文对齐。「成功」「失败」筛选项省去装饰图标，工具结果的行数与耗时以空格分隔。", "Question marks align with message markers, and wrapped titles align with their first line. Success and Failure filters use plain labels. Tool output separates line counts and elapsed time with a space."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 48, items: { improved: [
      ["聊天中的文件链接使用文件标签页的同款图标和配色，包括 Python、日志和图片。", "File links in chat use the same icons and colors as file tabs, including Python files, logs, and images."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 47, items: { improved: [
      ["会话筛选器可在「工具调用」下分别查看成功和失败的调用。工具失败单独计数，「错误」只列出会话错误。", "Filter tool calls by success or failure. Failed calls have their own count, and Errors shows conversation errors."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 46, items: { improved: [
      ["尚未点选确认的提问归在「未读消息」中。「提问」列出全部提问，「错误」单独筛选会话中的错误。", "Unacknowledged questions appear under Unread messages. Questions lists every question, and Errors filters conversation errors separately."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 45, items: { improved: [
      ["提问筛选结果之间留出一行空白，每道题的选项从 1 开始编号。", "Question filter results are separated by a blank line. Each question’s options are numbered starting at 1."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 44, items: { improved: [
      ["消息筛选在「回复」下方单列「提问」，包括已处理和未处理的提问。", "Questions now have their own message filter below Replies, covering both acknowledged and unacknowledged questions."],
      ["打开会话时即准备提问列表，包含继承的早期历史。「未处理错误」直接显示完整结果，滚动时不会逐页补入旧提问。", "The question list is prepared when a conversation opens, including its inherited history. Unhandled errors appear together without paging through the transcript."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 43, items: { added: [
      ["消息筛选新增「未处理错误」，可查看标签页红色数字对应的所有提问，包括较早的历史提问。点选确认后，提问会从筛选结果中移除。", "Use Unhandled errors in the message filter to see the questions counted in the tab badge, including older questions. Acknowledging one removes it from the results."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 42, items: { improved: [
      ["会话标签标题旁显示未读提问数。同一会话的各个标签在点选提问后同步更新。", "Conversation tabs show their unread question count. Marking a question read or unread updates every tab for that conversation."]
    ], fixed: [
      ["终端视图中的提问按整行排版，翻页与恢复阅读位置后，正文仍对齐行网格。", "Questions occupy whole terminal rows, keeping the transcript aligned when paging or restoring a reading position."],
      ["向前翻阅历史时，较早的回复、其他 Agent 的来信和发送失败的消息保留在各自的位置。", "Loading history keeps earlier replies, messages from other agents, and unsent messages in their original positions."],
      ["消息筛选菜单中的「已收藏」和「已标记」补上书签和旗帜图标。", "The message filter menu now shows the bookmark and flag icons beside Favorited and Flagged."],
      ["在另一个窗口打开同一会话时，草稿里的图片可随文字一起恢复。", "Opening the same conversation in another window restores draft images along with the text."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 41, items: { fixed: [
      ["同一会话拆开多个标签后，在任一边编辑或清空草稿，其他标签会同步文字和图片。", "Edit or clear a draft in any tab for the same conversation. Its text and attachments stay in sync across splits."],
      ["剪切或复制草稿中的图片和文字后，可以一起粘贴回来。", "Cut or copy draft text and images together and paste them back with their attachments."],
      ["电脑操作的完成说明显示在对应 Computer 工具的结果里。", "Computer activity completion titles now appear in the corresponding tool result."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 40, items: { fixed: [
      ["短对话在首次打开和恢复标签后都从上方开始。长对话保留阅读位置，手动跳转优先于自动跟随。", "Short conversations start at the top when opened or restored. Long chats preserve your reading position, and manual navigation takes precedence over auto-follow."]
    ], improved: [
      ["非阻塞提问沿用消息标记的红色四边框和原来的蓝色标题。点击可切换已读和未读。", "Non-blocking questions keep their blue titles and use the standard message outline in red. Click to toggle between read and unread."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 39, items: { improved: [
      ["非阻塞提问用红底标出。点击即记为已读，重新打开会话也会记住。", "Non-blocking questions are highlighted in red. Click a question to mark it as read, including the next time you open the conversation."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 38, items: { fixed: [
      ["在会话中复制图片和文字后，可一起粘贴到另一个会话。复制正在读取的草稿图片也会带上附件。", "Copy images together with their captions between conversations, including draft images that are still loading."],
      ["拖动标签页时，预览保留原图标和文字位置；原位放下时，插入线显示在标签左侧。", "Dragged tabs retain their icons and title alignment. Dropping a tab in place shows the insertion line at its left edge."],
      ["其他 Agent 发来的排队消息在送达后保留最初的位置。", "Queued messages from other agents keep their original transcript position after delivery."]
    ], improved: [
      ["消息右键菜单在指针右侧居中展开，靠近边缘时调整位置。链接的下划线只覆盖文字。", "Message context menus open centered beside the pointer and adjust at the screen edge. Link underlines cover only the label."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 37, items: { added: [
      ["右键单条消息选择「引用」，可将原话附在当前草稿末尾，再接着写回复。", "Choose Quote on a message to append it to your current draft and write a reply below it."]
    ], improved: [
      ["图片放得下的方向会自动居中。用触控板斜向滑到边缘时，两个方向同时停下。", "Images center independently on each axis that fits. A diagonal trackpad pan stops in both directions when it reaches an edge."],
      ["其他 Agent 发来的消息用蓝框标出，收藏用粉色框。重新打开会话时，排队消息保留原来的入队时间和位置。", "Messages from other agents have a blue outline, and favorites have a pink outline. Queued Codex messages retain their original time and position when you reopen a conversation."],
      ["更新内容页按终端行高排版，缩短标题、版本和分隔线之间的留白。", "Release notes use terminal line spacing with smaller gaps around headings, versions and dividers."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 36, items: { improved: [
      ["Mac 窗口逐格微调时保留触感，连续拖动时减少震动。", "On Mac, precise window resizing retains haptic feedback while continuous dragging stays quiet."],
      ["图片以鼠标指向的位置为中心缩放。图片与长行代码支持斜向滚动。", "Zooming an image keeps the point under the pointer fixed. Pan images and long lines of code diagonally."],
      ["Agents 侧栏中，未打开且空闲的会话显示灰点；目录图标与会话名称对齐。", "Closed, inactive conversations show a gray dot in the Agents sidebar. Folder icons align with conversation names."],
      ["排队消息优先利用最近一条命令预览中的空行，减少已显示内容的移动。", "Queued messages use spare space below the latest command preview to keep the conversation steady."],
      ["在访达中显示文件时，若同一目录已在标签中打开且可操作访达，会在该窗口新建标签并选中文件。", "Revealing a file opens a new tab in the matching Finder window when the folder is already open and Finder control is available."],
      ["右键链接可在 Studio 或系统应用打开、选择打开方式或复制目标地址。文件链接也可定位到所在文件夹。", "Right-click a conversation link to open it in Studio or the system app, choose another app, or copy its address. File links also offer their containing folder."],
      ["会话链接前显示目标类型图标，可区分图片、数据文件、代码和网页。换行与已访问颜色跟随链接。", "Conversation links show a type icon for images, data, code and web pages, with wrapping and visited colors preserved."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 35, items: { improved: [
      ["从访达拖文件或文件夹到会话标签，可切换会话并在对话中松手，把路径加入输入框。访达内仅突出可接收拖放的文件夹。", "Drag a file or folder onto a conversation tab, then release anywhere in the conversation to insert its path. Finder highlights only eligible destination folders."],
      ["重复搜索时复用未变化会话的匹配结果，包括零命中。", "Repeated searches reuse results from unchanged conversations, including those with no matches."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 34, items: { added: [
      ["Agents 顶部的漏斗汇总运行中或已打开的会话。运行中的排在前面，同类按最近活动排序。", "Use the filter above the Agents list to see running or open sessions across connectors. Running sessions come first, with recent activity first within each group."],
      ["会话筛选器可单独查看已收藏、已标记的消息，并可与消息类型组合筛选。排队消息也可逐条复制、标记或收藏。", "Filter conversations by favorites and flags in combination with message types. Each queued message has its own copy, flag and favorite actions."],
      ["文件标签增加「打开」，用系统默认应用查看文件。Mac 调整窗口跨过整格时提供触控板对齐反馈。", "File tabs can open the file in its default application. Resizing the Mac window across grid boundaries provides trackpad alignment feedback."]
    ], improved: [
      ["标签右键保留「向右拆分」快捷入口，其他三个方向收进子菜单。活动栏使用 Apps 名称，显示菜单中的 Goal 补上靶心图标。", "Split Right remains directly in the tab menu, with the other three directions in a submenu. The activity bar now says Apps, and Goal has its target icon in the Display menu."],
      ["「更新内容」支持连续滚动；打开的更新页复用排好的文字，切换回来更快。标记消息使用四边框。", "Release notes scroll continuously and use fewer elements when switching back to the tab. Flagged messages have an outline on all four sides."]
    ], fixed: [
      ["复制消息会带上原图，跨标签粘贴后附件仍可使用。「复制为纯文本」只复制文字。", "Copy preserves the original images when pasting between tabs. Copy as Plain Text copies the message without attachments."],
      ["拖动标签保留原来的宽度和图标。插入指示线与松手后的标签位置使用相同的边界。", "Dragged tabs keep their width and icon. The insertion indicator and the final tab position use the same boundaries."],
      ["Codex 的异步提问会随会话保留，可在原问题处回答。图形会话也在输入框上方显示待答问题。", "Codex asynchronous questions stay in the conversation and can be answered in place. Graphical conversations show pending questions above the composer."],
      ["全部 Agent 搜索可读取压缩的 Codex 历史。记录读取失败时按会话去重，显示数量与原因。", "Search across all agents now reads compressed Codex histories and reports unreadable sessions by count and reason."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 33, items: { improved: [["标题栏暂时隐藏「新建标签页」入口。点击会话中的网页链接仍会在 Studio 中打开。", "The title bar temporarily hides New Tab. Web links in conversations still open in Studio."], ["开发版更新提示直接显示版本号，正式版仍显示「新版本」。", "Development update notices show just the version number. Public release notices keep the New Version label."]] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 32, items: { improved: [
      ["网页地址框内保留刷新，后退和前进位于框左侧，外部打开位于右侧。到达浏览历史的起点或终点时，对应箭头变灰。", "Reload stays inside the address field, with Back and Forward on the left and Open Externally on the right. Navigation arrows dim at the ends of the page history."],
      ["重开主侧栏时先显示已有会话列表，再刷新状态，缩短点击后的等待。", "Reopening the primary sidebar immediately shows its existing session list and then refreshes the status."],
      ["标题栏右键菜单中的布局控件、新建标签页和标签页概览均显示对应按钮的图标。", "The title bar menu uses the toolbar icons for Layout Controls, New Tab and Tab Overview."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 31, items: { fixed: [["正文密度下，连续命令的预览在完成后保持高度，直到出现下一段消息。三行输出下方显示耗时，更多输出与耗时共用一行。", "In body density, the command preview keeps its height between calls until the next message appears. Three-line results show elapsed time below the output. Longer results share that line with the hidden line count."], ["网页标签省略状态点。同组相邻的未选中标签使用短分隔线，末尾不画右边线。", "Web tabs omit the status dot. Adjacent inactive tabs share a short divider, and the last tab has no trailing border."], ["网页的前进、后退、刷新和外部打开按钮跟随地址栏。关闭顶部地址栏后，可在网页内导航。", "Web navigation controls follow the address field. With the title-bar address field hidden, use the controls inside the web pane."]] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 30, items: { fixed: [
      ["更新后恢复会话时，较短的消息记录贴近输入框。翻到历史的会话保留原阅读位置。", "Restored conversations with short histories sit above the composer. Conversations scrolled back retain their reading position."],
      ["终端视图中的回复保留 Markdown 图片引用，悬停本地图片可预览，点击图注可打开原图。", "Markdown image references in terminal-view replies retain their links. Hover over a local image caption to preview it or click to open the original."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 29, items: { fixed: [
      ["重开 Studio 时，后台会话和文件会提前加载。会话跟随最新消息，翻过历史的标签恢复阅读位置。", "Restored conversations and files load in the background. Conversations reopen at the latest message or at the saved reading position."],
      ["更新前已交互的会话保留状态标记，仅打开查看的闲置会话仍显示浅白点。", "Session indicators retain interaction history across updates. Idle sessions opened only for viewing keep their soft white dot."],
      ["再次展开搜索侧栏时，匹配文字直接出现在对应位置。", "Search matches stay in position when reopening the sidebar."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 28, items: { improved: [["右键点击用户消息或回复时，整条消息高亮，可直接收藏、标记或复制。", "Right-click a user message or reply to highlight it and choose Favorite, Flag or Copy."], ["仅打开查看的闲置会话使用浅白色状态点，Agents 列表同时显示上次活动时间。", "Idle sessions opened for viewing show a soft white dot and retain their last activity time in the Agents list."]] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 27, items: { fixed: [["恢复 macOS 菜单栏中缺失的文件、显示、历史记录和帮助菜单。", "Restored the missing File, View, History and Help menus on macOS."]] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 26, items: { improved: [["查看 HTML 源码时，预览按钮改用带标题和内容块的页面图标。", "When viewing HTML source, the preview button shows a page with a heading and a content block."]] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 25, items: { improved: [["侧栏连接器图标的插脚改为朝左上。", "The sidebar connector plug now points to the upper left."]] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 24, items: { improved: [
      ["主活动栏试用新版代码、插头、搜索和四宫格图标。", "The main activity bar previews revised code, plug, search and app grid icons."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 23, items: { fixed: [
      ["首次同步时，新打开的会话会跟随账户的默认密度。", "New conversations pick up your account’s default density on the first sync."],
      ["授权选项显示键盘操作提示，切换会话会清理原会话的授权面板。", "Approval prompts show keyboard shortcuts and close when the pane switches to a different conversation."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 22, items: {
      improved: [
        ["「设置 › 对话」可选择新会话的默认密度，随账户同步。已单独选择密度的会话重新打开时沿用原选择。", "Choose the default density for new conversations in Settings › Conversation. It syncs with your account. Reopened conversations keep their own density."],
        ["搜索全部 Agent 时先显示匹配的标题，正文搜索会复用设备上的索引。", "All Agents search shows matching titles immediately and reuses an on-device index for message text."],
        ["Codex 授权请求自动出现在输入框上方。用方向键或数字选择，按 Enter 提交。", "Codex approval requests open above the composer. Choose an option with the arrow or number keys and submit with Enter."]
      ], fixed: [
        ["第二级密度按消息之间的工具调用分别计数。可以从 Codex 读图记录打开原图。", "Conversation density now counts tools between successive messages separately. Codex image-read results open the recorded image."],
        ["修正分屏交界处的像素对齐，隐藏标签页的消息底色不再参与绘制。", "Split panes share a pixel-aligned divider. Message backgrounds in hidden tabs are excluded from painting."]
      ]
    } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 21, items: { fixed: [
      ["macOS 会话筛选器打开时，可以边勾选类别边滚动消息。蓝底跟随当前行，移出后消失；已选择的类别保留勾选标记。", "On macOS you can scroll the conversation while its filter is open. The highlight follows the current row and clears when the pointer leaves. Checkmarks keep track of the selected categories."]
    ] } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 20, items: {
      fixed: [
        ["筛选会话后，被筛掉的轮次不再占用空行。「思考」只统计有文字可显示的记录。macOS 的筛选菜单使用系统菜单，支持连续勾选。", "Filtering a conversation removes the space taken by hidden turns. Thinking counts entries with readable text. On macOS you can select multiple categories in the system menu."],
        ["「全部 Agent」会搜索已启用连接器提供的会话记录，包括未打开的会话。搜索结果会随读取进度出现。", "All Agents searches the history available from enabled connectors, including closed conversations. Results appear as the search progresses."],
        ["历史记录可从旧版 macOS 客户端的本地存储恢复访问记录。历史菜单首项可显示所有历史记录，也可在历史页内隐藏它。", "History can recover visits from older macOS installations. The first item in the History menu opens all history or hides the focused History tab."],
        ["服务状态标签显示当前服务中最严重的状态。展开调用记录时，所选行保持高亮。", "The Service Status tab shows the worst current service condition. An expanded call stays highlighted."]
      ],
      improved: [
        ["主侧栏的工具图标在悬停时适度提亮。置顶会话和普通会话对齐，搜索框统一字号并修正光标位置。Agents 列表自动刷新。", "The main sidebar gently brightens tools on hover. Pinned and regular conversations align, search fields share a font size and caret alignment, and the Agents list refreshes automatically."],
        ["连接器的默认组可折叠。启用状态筛选将「全部」放在首项，菜单只保留选中标记。服务状态页面收紧顶部留白，会话输入区的更多按钮高度也已调小。", "The default connectors group can be collapsed. The enabled-state filter lists All first and uses a single selection mark. Service Status has less top padding, and the conversation composer has a shorter More button."],
        ["各版本的更新日期统一显示构建时分，旧记录缺失的时分标为 `--:--`。", "Release dates include the recorded build time. Older entries with no recorded time show `--:--`."]
      ]
    } },
    { date: "2026-12-04", ver: "0.2.9", devBuild: 19, items: {
      improved: [
        ["更新提示固定在窗口顶部。暂时搁置更新后，新到的可用版本会替换旧提示；点击时再次核对更新目标。", "Update notices stay at the top of the window. When a newer update becomes available, it replaces the pending offer. Studio checks the target again when you apply it."],
        ["仅自动弹出的更新说明标签显示浅色圆点。在同组切换标签后圆点消失，切到其他分屏仍然保留。", "Only automatically opened Release Notes shows a soft dot. Switching tabs in its group clears it. Focusing another split keeps it."],
        ["更新说明的标题、版本和正文左边缘对齐，日期在右侧独立列内左对齐。会话筛选使用紧凑的图标菜单，可连续勾选。历史记录中的会话地址省去了末尾的斜杠。", "Release Notes aligns its heading, version and body to one left edge. Dates align to the start of a separate right-side column. The compact message filter supports consecutive selections. History displays conversation addresses without a trailing slash."]
      ]
    } },
    { date: "2026-12-03", ver: "0.2.9", devBuild: 18, items: {
      improved: [
        ["「更新内容」和「历史记录」共用大标题样式。历史记录标签省去绿色状态点。", "Release Notes and History share the same heading style. The History tab omits its status dot."],
        ["查看或编辑文件时，点到哪一行，对应的行号就会亮起。", "Click a line while viewing or editing a file to highlight its line number."],
        ["更新内容用带日期的分割线标出本次新增与此前记录的分界。历史版本之间保留细线，同日更新标明时分。跨过多个开发版更新时，此次新增的版本归在一起。", "A dated divider separates everything added by this update from earlier notes, including when you skip several development builds. A thin rule separates individual releases, and updates on the same date show their times."]
      ]
    } },
    { date: "2026-12-03", ver: "0.2.9", devBuild: 17, items: {
      new: [
        ["应用列表中的「历史记录」汇集会话和文件。文件菜单可分别打开最近的文件或 Agent。已打开的链接使用紫色标记，重新载入后保留。", "History in the app launcher lists files and conversations together. The File menu has separate recent-file and recent-agent lists. Visited links turn purple and retain their color after reload."]
      ], improved: [
        ["开发版使用「版本号 Dev 开发序号」，例如 0.2.9 Dev 17。每个版本从 Dev 1 开始，开发版更新提示带有版本号；公开版使用三段版本号。更新后自动打开的标签标明版本号，使用浅灰色圆点；页内用分割线区分每个开发版。", "Development builds use labels such as 0.2.9 Dev 17. Numbering starts at Dev 1 for each target version, and development update notices show that version. Public releases use the three-part version. The tab opened after updating shows the version and a soft gray dot. Dividers separate individual development builds in Release Notes."],
        ["悬停标签时，预览紧贴标签边缘，置顶标签的名称贴在预览下方。", "Tab previews meet the edge of the tab. A pinned tab’s name sits directly below its preview."]
      ]
    } },
    { date: "2026-12-03", ver: "0.2.9", devBuild: 16, items: {
      new: [
        ["会话工具栏可以按用户消息、回复、思考、工具调用、错误和系统消息筛选。每类显示数量，零条时变灰；菜单可连续勾选，选择记在当前标签页。", "Filter a conversation by user messages, replies, thinking, tool calls, errors or system messages. Each category shows its count. Empty categories remain selectable, and you can change several at once. Each tab remembers its selection."],
        ["更新后首次启动或重新载入会打开「更新内容」。开发版也有自己的构建说明；在同一页向下滚动，分割线下方是此前的记录。", "Release Notes opens on the first launch or reload after an update. Development builds have their own notes. Scroll past the divider to read earlier entries on the same page."],
        ["投递失败的消息可以重试、编辑或取消发送。取消会从待发列表移除该条消息。", "Retry, edit or cancel a failed send. Cancel removes that message from the outgoing queue."]
      ], improved: [
        ["拖动侧栏会话到标签栏，可在指定位置打开或移动已有标签。拖动时显示连接器图标；文件标签沿用文件类型图标。", "Drop a sidebar conversation at the desired position on a tab bar to open or move its tab. The drag preview uses the connector icon for conversations and the file-type icon for file tabs."],
        ["相邻的非活动文件标签之间使用短分隔线，最后一个文件标签的右边缘留空。竖排活动栏与侧栏共用外框；鼠标经过图标时显示底色，打开的视图使用高亮图标。", "Adjacent inactive file tabs have a short divider, and the last file tab has a clear trailing edge. The vertical activity bar shares the sidebar frame. Hover adds a background, while the open view has a highlighted icon."],
        ["正文密度下，历史轮次的命令收起为摘要，最新一轮保留命令详情。电脑操作显示为 Computer，后接蓝色操作标题。", "In the body view, earlier turns summarize their commands while the latest turn keeps command detail. Computer actions show Computer followed by the action title in blue."],
        ["搜索范围移到搜索栏标题右侧，仍可切换全部 Agent、已打开的 Agent 和文件。「连接器」在活动栏和菜单中使用同一名称。", "The search scope now sits in the search header. Switch between all agents, open agents and files there. The activity bar and menus use the same Connectors label."],
        ["从 Agents 的更多菜单可新建独立终端或浏览器标签页。应用列表省去这两个重复入口，空白标签和带名称的应用图标也省去重复提示。图片仍可直接拖入输入框。", "Create a standalone terminal or browser tab from the Agents menu. The launcher omits those duplicate entries, and blank tabs and labeled app tiles omit redundant tooltips. Drag images straight into the composer."],
        ["大文件快速跳转时优先显示目标位置的代码和行号，再补齐附近高亮和缩略图。", "When jumping through a large file, the editor prioritizes code and line numbers at the destination before updating nearby highlighting and the minimap."]
      ], fixed: [
        ["Goal 时长按 Codex 记录的实际工作时间显示。在底栏显示 Goal 时，辅助侧栏默认省去重复项目，也可单独开启。", "Goals use the working time recorded by Codex. Showing a goal in the footer hides the duplicate sidebar entry by default. You can still enable it separately."],
        ["修复账户菜单中的「设备」入口，并对齐「服务状态」调用记录的表头与数据，以及活动监视器中的 Agent 列标题。", "Fixed Devices in the account menu. Service Status column headings align with their values, and the Activity Monitor’s Agent heading aligns with connector groups."],
        ["修正发送失败操作的下划线和间距。Mac 工作台验证窗口的设置现在与日常使用的菜单偏好隔离。", "Corrected the underlines and spacing of failed-send actions. Mac verification windows now keep their menu preference changes out of the everyday workspace."]
      ]
    } },
    { date: "2026-12-03", ver: "0.2.9", devBuild: 15, items: {
      new: [
        ["Codex 审批和 Codex、AGY 的提问可在当前会话处理。使用方向键或数字选择，按回车提交；审批范围随请求显示，支持多题及多选。", "Review Codex approvals and answer Codex or AGY questions inside the conversation. Navigate by arrow keys or number and submit with Enter. Approvals show the scopes offered by the request, and questions can have multiple pages or choices."],
        ["会话分组的右键菜单可全部归档，折叠的组也能操作。单条或整组归档会关闭对应的已打开标签。", "Archive an entire conversation group from its context menu, even when collapsed. Archiving one conversation or a group also closes the corresponding open tabs."]
      ], improved: [
        ["打开的会话在侧栏显示与标签一致的状态点。连接器图标移到组标题，已置顶的会话仍可在原位置找到。展开 Codex 列表后可用「显示更少」收回。", "Open sidebar conversations show the same status dots as their tabs. Connector icons appear on group headers, and pinned conversations remain available in their original groups. Use Show less to collapse an expanded Codex list."],
        ["辅助侧栏的会话名单行显示。详情累计已加载的已结束工具调用；活动和已结束项目分开查看。", "The secondary sidebar keeps conversation titles on one line. Details counts completed calls in the loaded history and separates them from running calls."],
        ["Codex 在两段输出之间显示思考状态，重连时显示等待时长。AGY 大会话先打开标签，再载入历史。", "Codex indicates thinking between outputs and shows elapsed time while reconnecting. Large AGY conversations open their tab before loading the full history."],
        ["代码行号沿用面包屑的字体和颜色。聚焦文件时滚动条常驻，横向轨道从正文开始；拖动大文件滚动条时减少停顿。", "Line numbers use the breadcrumb font and color. Scrollbars stay visible in a focused file; the horizontal track starts after the gutter. Dragging through large files has fewer stalls."]
      ], fixed: [
        ["输入框复制、剪切再粘贴时保留图片和文字顺序。排队显示发送时间；投递中断或未获确认时显示原因，并可重试。", "Copy, cut and paste preserve images and text order in the composer. Queued messages keep their timestamps. Interrupted or unconfirmed sends now show a reason and a retry action."],
        ["Mac 上调整窗口宽度时减少输入区和底栏闪烁。「回到底部」随分屏可见宽度居中，正文和表格按完整行显示。手动中断的命令在下一行显示 Interrupted By User。", "Reduced composer and footer flicker during Mac window resizing. Jump to bottom stays centered in the visible pane, and transcript text and tables align to whole rows. Interrupted commands show Interrupted By User on the next line."],
        ["修复 AGY 提问提交后仍在等待的问题。Windows 状态栏移除了反复闪烁的悬停提示，侧栏会话也不再弹出 Inactive。", "Fixed AGY questions remaining pending after submission. Removed flickering status-bar hints on Windows and the redundant Inactive tooltip on sidebar conversations."]
      ]
    } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 13, items: { fixed: [
      ["修正 Codex 重连和 Windows 自动压缩期间的工作状态。", "Recognize Codex retries and Windows context compaction in session status."]
    ] } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 12, items: { fixed: [
      ["Windows 调整窗口大小时沿按下的边缘拖动，松手后再按终端整格对齐。", "Windows keeps the initial resize edge throughout the drag and snaps to terminal cells after release."]
    ] } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 11, items: { fixed: [
      ["Windows 工作台支持 Ctrl+R 和 F5 重新载入当前窗口。终端输入时 Ctrl+R 保留给命令历史搜索。", "Reload the Windows workspace with Ctrl+R or F5. In a terminal, Ctrl+R still searches command history."]
    ] } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 10, items: { fixed: [
      ["修复 Windows 点击“重启以更新”时的命令解析错误。更新失败时显示一行可读的原因。", "Fixed a Windows command parsing error when restarting to update. Update failures now show a readable reason."]
    ] } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 9, items: { fixed: [
      ["Windows 下载并校验后才提示更新。点一次即可重启安装，忽略提示则在正常退出时安装。", "Windows offers the update after download and verification. Restart with one click, or let it install on normal quit."],
      ["正在执行的命令可展开查看。拖入会话的文件路径插入输入框，文件页可以在 Windows 文件资源管理器中定位文件。", "Expand an active command, drop paths into the conversation composer, and reveal files in Windows File Explorer."],
      ["Windows 内置文件浏览器识别盘符路径，侧栏使用系统桌面、文档与下载目录。","The Windows file browser recognizes drive paths and uses the system Desktop, Documents and Downloads folders."],
      ["引用悬停和控件提示沿用对应的正文与界面字体。", "File hints and control tooltips follow their respective content and interface fonts."]
    ] } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 8, items: { improved: [
      ["Windows 在后台准备更新，可在工作台查看进度并选择退出时安装。", "Windows prepares updates in the background. View progress in the workbench and choose to install on quit."],
      ["Windows 盘符路径和 Markdown 文档中的相对引用支持悬停查看与点击打开。","Windows drive paths and relative Markdown references support hover previews and opening the target."],
      ["回到底部按钮独占会话底部一行，正文显示在它上方。","Jump to bottom occupies a dedicated row beneath the transcript."],
      ["Windows 拖动窗口边缘时跟随指针，松开后沿拖动方向对齐终端字符网格。", "Windows follows the pointer during resizing and aligns the dragged edges to terminal cells on release."]
    ] } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 7, items: { fixed: [
      ["Windows 终端表格的各列边线对齐，Working 动画跳过 Windows 字体回退易变形的一帧。悬停说明跟随工作台字体和配色。", "Windows terminal tables align at every column. The Working animation skips a glyph affected by Windows font fallback, and tooltips follow the workbench font and theme."],
      ["复制成功提示保留两秒。收起的命令输出略去末尾空行，Windows 回到底部按钮贴在可见内容底边。", "Copy feedback lasts two seconds. Collapsed command previews trim trailing blank lines. Jump to bottom aligns with the visible Windows transcript."],
      ["Windows 工作台接收同一 Codex 会话的流式回复。前台工具计数包含当前轮次跨组并行的调用。", "The Windows workbench receives streamed replies from the shared Codex session. Foreground tool counts include calls still running across groups in the current turn."]
    ] } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 6, items: { improved: [
      ["Windows 窗口按终端字符的宽和高调整尺寸，左上角提供关闭、最小化和最大化按钮。展开边栏后，回到底部按钮跟随会话区域居中。", "Windows resizes the workbench in terminal columns and rows. Close, minimize and maximize are at the top left. Jump to bottom stays centered in the conversation."],
      ["收藏显示来源设备，设备详情随窗口宽度排列。Codex 会话隐藏无输出的已完成轮询，并简化命令标题。", "Favorites show their source device. Device details adapt to the window width. Codex hides completed polls with no output and uses shorter command headings."],
      ["远程查看 Windows Codex 会话时，从对应主机读取活动状态。", "Remote Windows Codex sessions read activity from their host."]
    ] } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 5, items: { fixed: [
      ["Windows Studio 与终端共用 Codex 服务，可以向同一活动会话追加消息。", "Windows Studio and the terminal share the Codex daemon so either can send to an active session."],
      ["独立终端支持右键复制、粘贴和全选，Windows 支持 Ctrl+V。底栏标明已用内存、总内存和剩余磁盘空间。", "Standalone terminals have a clipboard menu and support Ctrl+V on Windows. The status bar labels used and total memory and free disk space."]
    ] } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 4, items: { fixed: [
      ["Windows 底栏显示 GPU 使用率。旧版 Windows 客户端加载新界面后也可以读取 CPU、GPU、内存和磁盘。", "The Windows status bar shows GPU utilization. Older Windows clients can also display CPU, GPU, memory and disk readings after loading the new workbench."]
    ] } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 3, items: { fixed: [
      ["会话正文省去单独的中断提示。Mac 上的 Codex 工具授权可直接在工作台处理。Windows 的检查更新会等到应用版本清单返回，支持在正常退出后自动安装。", "Removed the extra interruption line. Review Codex tool permissions directly in the Mac workbench. Windows checks the app manifest before reporting the result and can apply a verified update after exit."]
    ] } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 2, items: { fixed: [
      ["Codex 等待授权或回答时，会话显示等待原因。点「打开 Codex 确认页」可在 Studio 终端处理同一会话的请求。", "Codex sessions show when approval or input is required. Open the Codex prompt in Studio’s terminal to respond in the same session."]
    ] } },
    { date: "2026-12-02", ver: "0.2.9", devBuild: 1, items: { improved: [
      ["Windows 的布局按钮和系统窗口按钮共用顶栏。底部显示 CPU、内存和磁盘余量，中文界面与终端按 Windows 字体显示。", "On Windows, layout and window controls share a title bar. The status bar shows CPU, memory and free disk space. Interface and terminal text use Windows font families."]
    ] } },
    { date: "2026-12-02", ver: "0.2.8", items: { added: [
      ["Windows x64 桌面版可从发行页下载安装。安装后可以在 Studio 中打开本机文件和 PowerShell 终端。", "Vibing Studio is available for Windows x64. Download the installer from Releases to open local files and PowerShell terminals in the workbench."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.13", items: { fixed: [
      ["在 Codex 工具运行期间停止回复时，工具行显示中断状态和耗时。点击仍可查看命令和已有输出。", "Stopping a Codex turn during a tool call shows the interruption and elapsed time on the tool row. Expand it to inspect the command and any output."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.12", items: { fixed: [
      ["Goal 弹层中，active 与 Working 使用同一橙色，时长以空格分隔。", "The Goal popover shows active in the same orange as Working, followed by the elapsed time with a space."],
      ["展开 JavaScript 调用时只显示一次源码，行号和执行结果分开排列。", "Expanded JavaScript calls show the source once, with line numbers and separate output."],
      ["手动中断后，会话正文显示一行灰色提示。", "Manually interrupted turns display a single muted status line in the transcript."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.11", items: { fixed: [
      ["JavaScript 工具调用的命令摘要和展开的代码都按语法着色。", "JavaScript tool calls retain syntax highlighting in both the command summary and the expanded source."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.10", items: { fixed: [
      ["活动栏的 Agents 按钮使用代码图标。", "The Agents button in the activity bar uses the code icon."],
      ["播放视频时，标签预览和置顶标签的名称一起显示在画面上方。", "Tab previews and their pinned captions stay visible over a playing video."],
      ["点击子 Agent 会在父会话右侧打开。再次打开同一个子会话会回到原分屏。", "Open a subagent beside its parent. Opening it again returns to the same split."],
      ["移除项目文件和桌面分发包中的构建者个人标识。", "Removed personal build and author identifiers from project files and desktop packages."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.9", items: { fixed: [
      ["Markdown 文件里的引用现在和会话正文一样可以直接点击。相对路径从当前文档所在目录打开，指向文件夹的链接会进入文件浏览器。", "Click file references in Markdown tabs just as you would in a conversation. Relative links open from the document’s folder, and directory links open in the file browser."],
      ["在视频标签页悬停文件名时，可以看清路径导航下方的完整提示。", "Hover over a video’s filename to read the path tooltip below the breadcrumb without the player covering it."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.8", items: { improved: [
      ["Codex 正文将连续创建的子 Agent 合成一组，每个名字都可以直接打开。连续等待和查看 Agent 的操作也会合并，收起时可读到各次结果，展开可看参数和原始输出。", "Consecutive Codex spawns share one group with a direct link to each child. Consecutive waits and agent listings show their results together. Expand the group for arguments and original output."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.7", items: { fixed: [
      ["Codex 的 Spawn 和子 Agent 列表沿用 Claude Code 的图标，分叉用分支图标，独立启动用空心圆。分叉会话从子 Agent 自己的记录开始，顶部标出分叉位置和时间。点击父会话名可回到对应的 Spawn。", "Codex uses Claude Code’s branch icon for forked agents and its hollow circle for independent agents. A fork opens at the child’s own history. Its fork marker shows the time and links back to the exact Spawn in the parent conversation."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.6", items: { fixed: [
      ["Codex 会话右侧的「子 Agent」列出该会话创建的子任务。点击列表中的名字或正文 Spawn 后面的名字，会打开对应的子会话。点击 Spawn 可以单独查看创建详情。", "Codex conversations list their child agents in the sidebar. Select a name there or beside Spawn in the transcript to open that conversation. Select Spawn itself to inspect the creation details."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.5", items: { improved: [
      ["启用本机 Codex 连接器会为当前用户安装会话消息技能。Studio 新建或接管的 Google Antigravity 会话也会自动获得消息工具。可以按标题联系另一个会话。", "Enabling the local Codex connector installs the messaging skill for your account. Antigravity conversations started or resumed by Studio also receive the messaging tools automatically. Ask either agent to contact another conversation by title."]
    ], fixed: [
      ["Codex 创建子 Agent 时显示任务名，展开可查看记录中可用的提示词。", "Codex subagent calls show the task name. Expand a call to see the prompt when the transcript includes readable text."],
      ["Codex 服务重连后，标签灯和底栏跟随当前回合。目标自动续跑时继续显示 Working，服务确认中断时显示 Interrupted。", "After Codex reconnects, the tab indicator and footer follow the current turn. A goal continuation stays Working, and a confirmed interruption shows Interrupted."],
      ["从 Codex 的文件修改记录点击路径，可打开脚本变量实际指向的文件。", "Click a file in a Codex edit to open its recorded path, including paths built from script variables."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.4", items: { fixed: [
      ["查看 HTML 网页时，工具栏显示代码图标。查看源码时，同一位置显示预览图标。", "HTML tabs show the code icon on the rendered page and the preview icon when viewing source."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.3", items: { improved: [
      ["HTML 标签页使用带放大镜的文档预览图标，可在网页和源码之间切换。", "HTML tabs use a document-and-magnifier icon to switch between the rendered page and its source."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.2", items: { improved: [
      ["有目标时，状态栏右侧显示 Goal。点开可查看完整目标、状态和时长，再点一次收起。", "When a conversation has a goal, select Goal on the right of the status line to see its objective, status, and elapsed time. Select it again to close."]
    ] } },
    { date: "2026-12-02", ver: "0.2.7.1", items: { added: [
      ["本机 HTML 文件默认打开网页预览。用编辑按钮旁的预览图标切换网页和源码。", "Local HTML files open as web pages. Use the Preview icon beside Edit to switch between the page and its source."],
      ["Codex 可以通过 Studio 查找本机 Codex 和 AGY 会话并发送消息。收件方可在原会话查看。", "Codex can find and message local Codex and AGY conversations through Studio. Messages arrive in the recipient’s existing conversation."]
    ], fixed: [
      ["修复拖选多行文字时高亮和文字错位的问题。", "Multi-line selections stay aligned with the selected text as the conversation layout changes."],
      ["子 Agent 的后续任务和消息显示接收方，点击可展开记录中可用的正文和调用信息。", "Follow-up tasks and messages show the receiving agent. Expand a call to see its available message text and details."]
    ] } },
    { date: "2026-12-01", ver: "0.2.6.5", items: { improved: [["移出终端时原内容保留到小窗就绪。置顶只高亮图钉本身。", "The original terminal stays visible until its detached window is ready. Pinning highlights only the pin itself."], ["每个 tmux 会话可在分屏或小窗单独切换状态栏。运行中的会话标签使用 Working 的橙色。", "Toggle the status bar for each tmux session from its pane or detached window. Working session indicators now match the orange Working label."]] } },
    { date: "2026-12-01", ver: "0.2.6.4", items: { improved: [
      ["终端小窗首次在屏幕右上角打开，之后记住上次的位置和大小。最右侧的图钉在置顶时持续高亮。", "Terminal windows first open in the upper-right corner, then remember their position and size. The rightmost pin stays highlighted while the window is pinned."]
    ] } },
    { date: "2026-12-01", ver: "0.2.6.3", items: { fixed: [
      ["终端小窗沿用分屏标签及工具栏样式，右侧常驻置顶和放回按钮。移出后原位置收起标签，小窗支持滚动并隐藏粗滚动条。", "Detached terminals use Studio’s tab and toolbar with visible pin and return buttons. The source tab stays hidden until you return it. Scroll without a bulky scrollbar."]
    ] } },
    { date: "2026-12-01", ver: "0.2.6.2", items: { improved: [
      ["终端小窗默认以方形打开，标签栏可拖动，右侧可置顶或放回分屏。小窗随 Studio 切换配色。", "Detached terminals open in a square window with a draggable tab, pin and return controls, and follow Studio’s color theme."],
      ["Studio 中的 tmux 会话在顶部显示状态栏。", "Studio puts the tmux status bar at the top of connected sessions."]
    ] } },
    { date: "2026-12-01", ver: "0.2.6.1", items: { added: [
      ["本地终端可以从分屏移到小窗，置顶查看进度，再放回原处。", "Pop a local terminal out of a split, keep it on top, and return it to its original pane."]
    ], fixed: [
      ["置顶会话仍保留在原分组，左侧用大头针标记。", "Pinned sessions also appear in their original group with a pin beside them."],
      ["压缩上下文时，标签灯跟随状态文字变色。", "During context compaction, the tab indicator matches the status text."],
      ["已识别的 tmux 终端在 Studio 重开后会重新连接原会话，并保留只读模式。", "Recognized tmux terminals reconnect to their session when Studio reopens, preserving read-only access."]
    ] } },
    { date: "2026-11-29", ver: "0.2.5.7", items: { fixed: [
      ["路径导航随标签页一起切换。没有导航的页面从顶部开始，切换后内容不会再因导航刷新而上下挪动。", "Breadcrumbs now belong to each tab. Tabs without a path start directly below the tab bar, and delayed updates no longer shift their content."]
    ] } },
    { date: "2026-11-29", ver: "0.2.5.6", items: { fixed: [
      ["悬停视频标签可预览当前播放位置。竖屏画面完整居中，画面外沿用工作区底色。", "Hover over a video tab to see its current frame. Portrait videos stay centered and fit in full against the workspace background."],
      ["PDF 和 Office 标签使用文档视图预览；悬停标签时，预览框以外的原生页面保持可见。", "PDF and Office tab previews use the document view. Native content outside a hover card stays visible."],
      ["同组文件页和其他页面切换时内容不再上下跳动。文件的完整路径提示优先显示在导航下方。", "Switching between files and other tabs in a group keeps the content aligned. Full path hints appear below the breadcrumb when space permits."],
      ["工具调用详情显示具体操作标题。加载较早的消息后，展开按钮仍对应原来的调用。", "Grouped tool calls show their action titles. Loading older messages keeps disclosure controls attached to the original calls."]
    ] } },
    { date: "2026-11-29", ver: "0.2.5.5", items: { fixed: [
      ["对话中粘贴网页或文稿选区时优先插入纯文字。右键可选择带格式粘贴，保留粗体、链接和列表。单独复制的图片仍作为附件。", "Chat inputs now paste copied selections as plain text by default. Choose Paste with Formatting to keep emphasis, links, and lists. Copied images still paste as attachments."]
    ] } },
    { date: "2026-11-29", ver: "0.2.5.4", items: { fixed: [
      ["AGY 对话现在支持用 `/rename 新名称` 改名，标签页和会话列表会一起更新。", "Rename an AGY conversation with `/rename New name`. Its tab and session list update together."]
    ] } },
    { date: "2026-11-29", ver: "0.2.5.3", items: { fixed: [
      ["修复 Mac 点更新并退出时窗口可能一直无法点击的问题。", "Fixed a Mac window becoming unresponsive while quitting for an update."],
      ["Codex 服务重启时会等待恢复。未送达的消息在原处保留重试操作。", "Codex waits for its service to recover during a restart. Undelivered messages keep a retry action in place."]
    ] } },
    { date: "2026-11-29", ver: "0.2.5.2", items: { fixed: [
      ["修复连续打开命令面板或切换选择器后，关闭面板可能导致整个窗口点不动的问题。", "Fixed clicks being blocked across the window after reopening the command palette or switching pickers and dismissing them."]
    ] } },
    { date: "2026-11-29", ver: "0.2.5.1", items: { fixed: [
      ["修复对话末行的文件链接有时看不到虚线下划线的问题。", "File links on the last line of a conversation now keep their dashed underline."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.27", items: { fixed: [
      ["生成回复时，选中的文字和高亮留在原处，可以继续阅读和复制。", "Selected text stays in place while the conversation streams, so you can keep reading or copy it."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.26", items: { improved: [
      ["更新 Mac App 后，本地 MP4 和 MOV 使用系统播放器直接读取文件，缩短打开和连续拖动进度后的等待。", "The updated Mac app plays local MP4 and MOV files directly with the system player, reducing startup time and delays after scrubbing."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.25", items: { fixed: [
      ["视频文件可直接在标签页中播放、暂停和拖动进度。Mac 本地视频按需读取，大文件也能跳转播放。", "Play, pause, and seek videos in file tabs. Local videos on Mac stream on demand, including when seeking in large files."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.24", items: { fixed: [
      ["本地文件改名后，已打开的标签会跟随新路径。撤销改名时，标签也会恢复原名。", "Open file tabs follow local renames and return to the original path when you undo a rename in Studio."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.23", items: { improved: [
      ["文件标签不再显示空闲绿点。", "File tabs no longer show a green idle indicator."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.22", items: { improved: [
      ["图片标签页现在连续缩放，放大后可以双向平移并使用滚动条。", "Zoom smoothly in image tabs and pan enlarged images on either axis using the trackpad or scrollbars."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.21", items: { improved: [
      ["活动监视器按连接器分组。采样刷新时会话保持原位，已打开的空会话也会保留在列表和时间线中。", "Activity Monitor groups sessions by connector. Sessions stay in place across samples, and open empty sessions remain visible in both views."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.20", items: { improved: [
      ["活动监视器的时间线和底部资源图可以分别选择时间范围，切换视图时各自保留选择。", "Choose separate time ranges for the activity timeline and resource charts. Both selections persist when switching views."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.19", items: { improved: [
      ["活动监视器的会话名称对齐显示。展开会话或共享服务，可在独立明细表查看进程名称、PID、用时、CPU 和内存；悬停进程名称可查看命令。", "Session names align in Activity Monitor. Expand a session or shared service to view its process names, PIDs, elapsed times, CPU and memory in a separate table. Hover over a process name to see its command."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.18", items: { improved: [
      ["活动监视器可展开 Antigravity 会话的进程。多个 Codex 会话共用的服务单列显示一次，可查看 CPU、内存及子进程。", "Expand Antigravity sessions to inspect their processes. Each shared Codex service appears once, with CPU, memory and child processes."],
      ["监视器各列左对齐，用时补齐分秒，Codex 使用无框图标。工作台页面标签显示绿色状态灯。", "Monitor columns are left-aligned, elapsed times include padded minutes and seconds, and Codex uses its unframed icon. Workspace page tabs show a green indicator."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.17", items: { improved: [
      ["活动监视器的列表和时间线均可在底部切换 1 分钟至 24 小时的资源曲线。", "Choose a resource history range from one minute to 24 hours at the bottom of either Activity Monitor view."],
      ["会话列表使用连接器自己的图标，按内容排列各列。仅有进程数据的会话可以展开，移除了合计行。", "Session rows use their connector icons and size columns to their contents. Rows expand when process data is available. The totals row has been removed."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.16", items: { improved: [
      ["底栏四项读数依次标为 CPU、GPU、Mem 和 Disk，容量单位紧贴数值。", "The four status bar readings are labeled CPU, GPU, Mem and Disk, with compact capacity units."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.15", items: { improved: [
      ["窗口底栏以紧凑的英文读数显示系统资源，与对话状态行右对齐。", "The status bar shows compact, read-only system metrics aligned with the conversation footer."],
      ["Mac 上的活动监视器在打开前就开始记录资源曲线。资源分类位于图表下方，在列表和时间线之间切换时都可使用。", "On Mac, Activity Monitor records resource history before you open it. The resource selector sits below the charts in both list and timeline views."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.14", items: { improved: [
      ["底栏的 CPU、GPU、内存和磁盘读数对齐显示。展开时立即刷新，点击读数打开活动监视器时会先显示最近的采样。", "CPU, GPU, memory and free disk space now align in the status bar. Opening the bar refreshes its readings immediately, and Activity Monitor shows recent readings while sampling."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.13", items: { fixed: [
      ["Google Antigravity 的 `/rewind` 直接在当前对话里选择历史消息，可仅回退对话，或同时恢复文件。选中的文字回到输入框。", "Use Antigravity’s `/rewind` in the current chat to restore a conversation, optionally including file changes. The selected message returns to the composer."],
      ["文件引用的悬停提示保持单行，长目录自动省略，文件名和行号优先显示。", "File reference tooltips stay on one line and shorten long directories to keep the filename and line number visible."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.12", items: { added: [
      ["在 Google Antigravity 对话中输入 `/rewind` 可打开原生回退列表。用方向键选择历史消息，回车回退，Esc 取消。", "Type `/rewind` in a Google Antigravity conversation to open its native rewind picker. Choose a message with the arrow keys, press Enter to rewind, or Esc to cancel."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.11", items: { fixed: [
      ["TUI 表格中的代码和链接换行后，边框保持统一颜色。", "TUI table borders keep a consistent color when inline code or links wrap."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.10", items: { fixed: [
      ["拖动后台标签后立即显示新顺序。拖动分隔线时，即使工作区重新排版，也能继续拖到松手的位置。", "Dragging a background tab updates its position immediately. Split dividers keep tracking the pointer through workspace layout updates."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.9", items: { fixed: [
      ["重新打开工作区时，对话标签沿用上次的状态灯。连接器确认当前状态后，标签、概览和侧栏一起更新。", "Conversation tabs restore their last status light when the workspace reopens. Tabs, the overview and the sidebar update when the connector confirms the current state."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.8", items: { improved: [
      ["向上翻长对话时，包含大量工具调用的旧消息按段排版，从正在阅读的位置向前补齐。", "Scrolling back through tool-heavy conversations now lays out older turns in batches, starting at the reading position."],
      ["等待回复、后台任务或定时唤醒时，后台标签保留连接器颜色，等待提示使用状态色。", "Background tabs retain their connector colors while awaiting a reply, background task, or scheduled wakeup. Waiting indicators use status colors."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.7", items: { fixed: [
      ["重载工作区或切换快速预览时，关闭上一页的原生网页视图，修复 TensorBoard 等网页盖住对话的问题。", "Reloading the workspace or switching Quick Look items closes the previous native web view so it cannot cover a conversation."],
      ["图片查看器支持双指平移、捏合缩放和鼠标滚轮缩放。放大后可使用横向和纵向滚动条。", "Pan images with two fingers and zoom with a pinch or a mouse wheel. Scrollbars stay available on both axes when the image overflows."],
      ["长对话优先绘制当前视口，AGY 历史记录分批解码并读取缓存。", "Long conversations render the viewport first. AGY history decoding and cache reads run in batches."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.6", items: { fixed: [
      ["长对话滚动时提前绘制即将露出的正文，回到底部时保留最近几轮。输入期间减少历史补绘、后台标签预热和截图对前台的干扰。", "Long conversations prepare text before it scrolls into view and keep recent turns ready at the bottom. Typing takes priority over background rendering and snapshots."],
      ["工具计时只刷新相应工具或工具组。额度与 Context 弹框的下边缘对齐输入框底线。", "Tool timers update in place. Credit and Context popovers align with the lower edge of the composer."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.5", items: { fixed: [
      ["悬停对话中的图片引用时直接显示预览，读取期间不再闪现路径。", "Hovering over an image reference shows the preview without flashing its path while it loads."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.4", items: { improved: [
      ["Context 和额度使用同款弹框。", "Context and credits share the same popover styling."],
      ["本机重载时可先显示上次画面。长对话先显示最近消息，再向前补读历史。", "Local reloads can show the previous view immediately. Long conversations open at recent messages and load earlier history incrementally."],
      ["网页更新后可复用内容未变的脚本和样式。", "Web updates reuse cached scripts and styles when their contents are unchanged."],
      ["大 JSONL 文件支持分页查看，可跳到开头或末尾。", "Browse large JSONL files by page and jump to either end."],
      ["Mac 上的演示文稿预览随分屏宽度缩放。", "Presentation previews on Mac fit the width of their pane."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.3", items: { improved: [
      ["Context 用单色横条显示总占用和分类占比，保留按用量排序的百分比。", "Context uses monochrome bars for total usage and category shares, with percentages sorted by usage."],
      ["重按对话中的文件或网页链接可在当前标签内预览。标签悬停预览按窗口空间放大。", "Force-click a file or web link for an in-place preview. Tab previews now use more of the available window."],
      ["侧栏将有来源标记的验证会话单独折叠，可展开查看原始记录。", "The sidebar groups identified verification sessions in a collapsible section."],
      ["同步合并重复的设备报到请求。网络中断或服务暂时不可用时自动重试。", "Sync coalesces duplicate device registrations and retries transient connection and server errors."],
      ["AGY 使用原生运行状态和后台任务记录判断会话进度，在等待子代理时显示等待状态。", "AGY uses native run state and background task records to track progress and shows when it is waiting for subagents."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.2", items: { improved: [
      ["访达搜索在目录刷新时保留输入内容和光标。空目录直接留白。", "Finder preserves your search and caret during refreshes. Empty folders open with a blank content area."],
      ["长对话按阅读位置补绘历史，输入期间推迟后台补绘。运行中工具的计时可以单独更新。", "Long conversations render earlier history near your reading position and defer background work while typing. Running tool timers can update independently."],
      ["AGY 收到思考开始事件时即显示提示。展开思考时为待译正文预留行高，减少译文出现时的跳动。", "AGY shows a thinking indicator on the first thinking event. Expanded thoughts reserve space while translations arrive to reduce scroll jumps."]
    ] } },
    { date: "2026-11-28", ver: "0.2.4.1", items: { improved: [
      ["在分屏中切换长对话时优先显示已打开的正文。悬停预览后点击标签也能更快切换，输入焦点和阅读位置随标签恢复。", "Long conversations switch faster in split view, including after a tab preview. Each tab retains its reading position and receives keyboard focus when selected."],
      ["对话滚动时立即响应第一下滚轮。拖动分屏时复用已按当前宽度排好的历史内容。", "Conversations respond to the first wheel event immediately. Resizing a split reuses history already laid out at the current width."],
      ["收藏来源名称在窄边栏内可以换行。", "Long source names wrap in the Favorites sidebar."]
    ] } },
    { date: "2026-11-27", ver: "0.2.3.9", items: { improved: [
      ["收藏卡片边框更清晰，悬停时进一步提亮。搜索时复用仍然匹配的卡片，加快连续输入。", "Favorites cards have clearer borders and a stronger hover outline. Search reuses matching cards as you type."]
    ] } },
    { date: "2026-11-27", ver: "0.2.3.8", items: { improved: [
      ["鼠标悬停在固定标签页上时，预览上方显示标签名称。", "Hover over a pinned tab to see its name above the preview."]
    ] } },
    { date: "2026-11-27", ver: "0.2.3.7", items: { fixed: [
      ["收藏搜索在刷新后保留已输入的文字，中文选词期间不会重写输入框。搜索框边界更清晰，折叠按钮与分类路径居中对齐。", "Favorites keeps your search after a reload and preserves ongoing Chinese input. The search field is easier to see, and the sidebar toggle aligns with the category path."],
      ["收藏来源显示全部连接器及其原色图标，数量为零也可筛选。未选中收藏时详情留空。", "All connectors appear in Favorites with their original icon colors, including sources with zero items. The detail pane stays blank when nothing is selected."]
    ] } },
    { date: "2026-11-27", ver: "0.2.3.6", items: { improved: [
      ["收起收藏边栏后，搜索移到列表顶部，并显示当前分类路径。再次展开时，搜索框带着原来的搜索词回到边栏。", "Collapse the Favorites sidebar to move search above the list and see the current category path. Expand it to return search to the sidebar with your query intact."],
      ["收藏备注改为无边框的行内编辑，点击即可输入。", "Favorite notes now use a borderless inline editor."]
    ] } },
    { date: "2026-11-27", ver: "0.2.3.5", items: { improved: [
      ["收藏边栏支持折叠，按钮在展开和收起时保持原位，收起后图标居中。", "Collapse the Favorites sidebar with a button that stays in place and centers in the collapsed rail."],
      ["收藏卡片和全文按各自的栏宽排版。卡片字号比正文小一级，移除了重复的来源副标题。", "Favorite previews and full messages wrap to their own column widths. Preview text is one size smaller, and cards omit the duplicate source line."],
      ["收藏详情的操作与标题同排，移除了「插入到输入框」。长回复滚动时按需显示，切换收藏时复用已有列表。", "Favorite actions now share the title row. The Insert action was removed. Long replies render as you scroll, and switching favorites reuses the card list."]
    ] } },
    { date: "2026-11-27", ver: "0.2.3.4", items: { improved: [
      ["访达暂时隐藏底部的「文件 / Agent」切换器。打开访达会回到已有的文件标签，新标签从主目录开始。", "Finder now opens in Files with the Files / Agent switcher hidden. Reopening Finder returns to an existing file tab, and new tabs start in your home folder."]
    ] } },
    { date: "2026-11-27", ver: "0.2.3.3", items: { new: [
      ["固定的会话收到完成回复后，图标右上角会出现蓝点。点击该标签即可清除。", "A blue dot appears on a pinned conversation tab when a reply finishes. Click the tab to clear it."]
    ] } },
    { date: "2026-11-27", ver: "0.2.3.2", items: { fixed: [
      ["当前标签始终显示连接器原色，包括已结束的会话和固定标签。切到其他标签后，空闲会话的图标变灰。", "The selected tab keeps its connector’s original colors, including for idle sessions and pinned tabs. Idle tabs dim when you switch away."],
      ["补全 0.2.3.1 的中英文更新记录。", "Restore the missing changes in the Chinese and English notes for 0.2.3.1."]
    ] } },
    { date: "2026-11-27", ver: "0.2.3.1", items: { new: [
      ["右键选择「固定标签页」，标签缩为 32 像素，只显示图标，移到当前组最左侧。固定和取消固定有各自的图钉图标；重新打开布局后保留固定状态。", "Pin a tab from its context menu to show just its icon in 32 pixels at the left of its group. Pin and Unpin have distinct icons. The layout remembers pinned tabs."],
      ["AGY 会话右键菜单支持归档。归档后会话移入「已归档」，从该组取消归档即可回到原目录。", "Archive an AGY session from its context menu. Find it under Archived and choose Unarchive to return it to its original folder."],
      ["AGY 根据工作流日志里的会话 ID 识别子会话，收进父会话右栏。手动打开或来源未确认的会话仍在公共列表可见。", "AGY identifies workflow-created sessions by their logged IDs and lists them in the parent session’s sidebar. Manually opened sessions and sessions of unknown origin stay in the main list."]
    ], improved: [
      ["右栏按「工作流 → task → 子会话」排列。工作流标题统计任务数，每个 task 分别统计运行中和已结束的子会话。", "The sidebar nests sessions under their workflow and task. The workflow header counts tasks, and each task counts running and finished sessions."],
      ["task 默认展开，运行中的子会话直接可见。已结束的子会话折叠为一行，点击数量可展开或收起。每个子会话的名称与角色在同一行左右对齐。", "Tasks open expanded with running sessions visible. Click the finished count to show or hide completed sessions. Each session’s name and role share a single row."],
      ["固定和普通标签都用图标区分连接器的运行与空闲状态。", "Connector icons indicate running and idle sessions on both regular and pinned tabs."],
      ["默认深色主题的主背景改为取样得到的炭灰色 `#1E1E1E`。", "The default dark theme uses the sampled charcoal background `#1E1E1E`."],
      ["Markdown 预览暂时隐藏代码块行号并收回左侧空栏，正文中的步骤编号照常显示。", "Markdown previews hide code-block line numbers and reclaim the gutter. Numbered steps in the text retain their numbering."],
      ["GUI 会话隐藏缩略图后释放画布、移除监听并停止轮询。重新开启后，缩略图随滚动恢复绘制。", "Hiding the GUI conversation minimap releases its canvas, removes its listeners and stops polling. Showing it again restores rendering as you scroll."],
      ["启动时用于恢复终端面板的定时器在恢复完成后停止，减少空闲时的唤醒。", "The terminal panel’s startup timer stops after restoration, reducing idle wake-ups."],
      ["从设置点击「查看更新内容」会关闭设置，并切到发行说明。", "Opening release notes from Settings closes Settings and brings the notes to the front."],
      ["日常版跨日时递增第三段，第四段从 .1 开始；同一天继续递增第四段。", "The first daily release on a new date increments the third component and starts at .1. Further releases that day increment the fourth component."]
    ], fixed: [
      ["文件分栏中可右键重命名前面任一栏的文件夹。重命名上级目录后，当前打开的子目录随新路径更新。", "Rename folders in preceding columns from their context menu. When a parent folder is renamed, the open subfolder follows its new path."],
      ["从 Studio 给 macOS「终端」或 iTerm2 中的 AGY 发消息时，按 TTY 定位标签或分屏，并确认 AGY 仍在前台。系统阻止代按 Esc 时，提示在对应终端手动中断。", "When sending to AGY in Terminal or iTerm2, Studio locates its tab or split by TTY and checks the foreground process. If macOS blocks the Escape keystroke, Studio prompts you to interrupt in the target terminal."],
      ["AGY 前台命令运行期间，底栏持续显示 Working 并计时，右栏同步运行中的命令数。命令明细尚未到达时先显示 Running command…。", "While an AGY foreground command runs, the footer keeps timing the turn and the sidebar shows the running count. It displays Running command… until the command details arrive."],
      ["执行 `/rewind` 后只读取当前分支的消息，重新打开时也会跳过旧分支缓存。回退后复用步骤编号不会让已撤回消息重新出现。", "After `/rewind`, AGY reads only the current branch and skips stale history caches on reopen, including when a new step reuses an earlier number."],
      ["AGY 收到首个正文片段时即可展开完整思考，并开始整段翻译。刷新历史时保留已经显示的思考，后续正文持续流入。", "As soon as AGY receives the first answer chunk, the complete reasoning is available to expand and translate. History refreshes preserve it while the answer continues streaming."]
    ] } },
    { date: "2026-11-25", ver: "0.2.2.3", items: { new: [
      ["悬停会话里的本地图片引用可预览图片，点击文件名可打开原图。", "Hover over a local image reference in a conversation to preview it, or click its filename to open the image."]
    ] } },
    { date: "2026-11-25", ver: "0.2.2.2", items: { fixed: [
      ["修复 macOS 状态行菜单缺少上下文和额度图标的问题。AGY 等待后台命令时显示已等待时间和已知的通知超时。", "Show context and quota icons in the native status menu. AGY background waits show elapsed time and the command’s notification timeout when available."]
    ] } },
    { date: "2026-11-25", ver: "0.2.2.1", items: { fixed: [
      ["修复终端会话中中文网页链接的下划线逐字断开的问题。", "Draw a continuous underline across wide characters in web links in terminal conversations."]
    ] } },
    { date: "2026-11-25", ver: "0.2.2", items: { improved: [
      ["公开版本使用三段版本号，日常更新增加第四段。", "Public releases use three version components. Routine updates add a fourth."],
      ["访达使用系统字体和图标，支持应用替身、窄窗口路径导航和居中的图片缩放。", "Finder uses system fonts and icons, resolves app aliases, adapts breadcrumbs to narrow windows and opens zoomable images centered."],
      ["悬停标签即时预览；文件引用可跳转到行。会话区分排队和追发消息，加载历史时保留当前记录。", "Preview tabs on hover and follow file references to a line. Conversations distinguish queued messages from follow-ups and preserve existing history while loading."]
    ], fixed: [
      ["补全状态栏菜单中上下文、额度、余额、运行模式与定时任务的图标。", "Show icons for context, quota, balance, run mode and scheduled tasks in the status menu."],
      ["快速查看与设置浮窗打开时，拖到输入框的图片正确进入草稿。", "Attach images dropped on the composer while Quick Look or Settings is open."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.19", items: { improved: [
      ["访达分栏使用系统字体与文件夹图标，应用替身显示目标图标。移除分栏类型标题，窄窗口的路径栏优先显示当前目录。", "Use system typography and folder icons in Finder columns, show target icons for app aliases, remove column type headers, and prioritize the current folder in narrow breadcrumbs."],
      ["快速查看切换文件时直接调整大小，移除文件信息副行。图片居中打开，支持滚轮与触控板缩放。", "Switch Quick Look items without resizing animations or a metadata subtitle. Open images centered and zoom with the wheel or trackpad."]
    ], fixed: [
      ["浮窗打开时，拖至会话输入框的图片仍作为草稿附件。", "Attach images dropped on the composer while a floating panel is open."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.18", items: { improved: [
      ["会话状态黄灯常亮，读取历史记录时移除顶部加载条。", "Keep yellow session indicators steady and remove the top progress bar when loading conversation history."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.17", items: { improved: [
      ["文件路径栏支持打开上级目录，代码第 1 行紧接路径栏显示。", "Open parent folders from the breadcrumb trail and remove the extra space above line one."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.16", items: { improved: [
      ["待发消息的排队图标移至消息行左侧。", "Show the queue indicator at the left edge of pending messages."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.15", items: { fixed: [
      ["修复切走会话后悬停标签预览空白的问题；历史消息到达时同步更新预览。", "Render pending conversation updates in tab previews, including history that arrives while hovering."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.14", items: { fixed: [
      ["正文视图中，工具下方出现回复时，折叠预览只占内容实际所需的行数。", "Size collapsed tool previews to their content when a reply follows."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.13", items: { improved: [
      ["打开工作台时按需加载代码编辑器和流程图。", "Load the code editor and diagram renderer on demand."],
      ["悬停后台标签可立即查看原面板，保留代码、终端内容和滚动位置。", "Preview a background tab in place, preserving its editor, terminal and scroll position."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.12", items: { added: [
      ["悬停标签可预览会话内容。", "Hover over a tab to preview its contents."]
    ], fixed: [
      ["文件引用支持跳转到指定行，再次打开时复用已有标签。", "Open file references at the cited line and reuse the existing tab."],
      ["Codex 连续发送的消息分别显示等待发送或等待当前回合接收的状态。", "Distinguish messages waiting to send from follow-ups being delivered to the current Codex turn."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.11", items: { fixed: [
      ["移动标签后只显示当前会话的输入框和状态行。展开窗口底栏时，新版本入口只显示在底栏。", "Show only the active tab’s composer and status after reordering tabs. Show the update notice only in the bottom bar when it is visible."],
      ["正文视图将上下文压缩前的工具收进可展开的历史记录。", "Group pre-compaction tools in expandable history in the body view."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.10", items: { fixed: [
      ["Codex 的 TUI 和 GUI 都可连续按 Tab 逐条排队，切换回合时也能提交。终端在完成状态与随后排队的消息之间保留一行间距。", "Queue multiple Codex messages with Tab in both TUI and GUI, including between turns. Leave one terminal row between a completed turn and the following pending messages."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.9", items: { fixed: [
      ["Codex 排队消息确认送达或重新读取历史后，仍按原提交顺序显示。", "Preserve local prompt order after Codex delivers queued messages and when reopening the conversation."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.8", items: { fixed: [
      ["Codex 区分当前回合追加与 Tab 排队，保留带图消息的提交顺序。输入历史翻到末尾时恢复原草稿。", "Distinguish Codex steering from Tab-queued messages, preserve submission order for attachments, and restore the draft at the end of input history."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.7", items: { fixed: [
      ["AGY 显示思考正文时保留 Working 状态行。连续回合分别计时，同一回合追加消息时保留原计时。", "Keep Working visible during AGY reasoning. Start a new timer for each turn and preserve it when queuing follow-ups."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.6", items: { fixed: [
      ["修复终端输入加号和数字时的漏字、重字。后台终端等待状态显示本次等待的时长。", "Fix missing or doubled terminal input for plus signs and digits. Show the elapsed time of the current background terminal wait."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.5", items: { fixed: [
      ["AGY 会话追加排队消息时保留当前回合的运行计时。", "Keep the active AGY turn timer when queuing a follow-up."],
      ["修复 macOS 终端退格删除汉字时的 UTF-8 输入损坏与光标错位。", "Preserve UTF-8 input and cursor alignment when erasing Chinese characters in the macOS terminal."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.4", items: { fixed: [
      ["修复折叠视图的译文刷新，以及图形界面将分段思考重复显示在回合开头的问题。", "Refresh translations in collapsed views and keep individually recorded reasoning in its original position in the GUI."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.3", items: { fixed: [
      ["修复命令输出预览中下载进度刷新的续行缩进。", "Keep download progress aligned in command output previews when the terminal rewrites a line."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.2", items: { improved: [
      ["待发消息使用细线时钟图标，与首行文字居中对齐。", "Queued messages show a small clock aligned with the first line."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489.1", items: { improved: [
      ["日常更新使用第五段版本号，每次更新递增。", "Routine updates increment the fifth version number."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.489", items: { fixed: [
      ["待发送的消息右侧显示排队图标。AGY 网页搜索按搜索类别展示，可展开查看结果。", "Queued messages show a queue icon. AGY web searches are identified separately and expand to show their results."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.488", items: { fixed: [
      ["会话筛选同时保留运行中和已打开的对话，切换标签页后仍能在侧栏找到空闲对话。", "The session filter includes running conversations and open tabs, including idle tabs in the background."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.487", items: { fixed: [
      ["打开 AGY 和 Codex 会话时显示加载进度，复用本机的历史记录缓存并读取变化的内容。", "Show loading progress when opening AGY and Codex sessions and reuse cached history for incremental reads."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.485", items: { fixed: [
      ["AGY 长会话分块读取历史记录。修复 Codex 运行中筛选遗漏会话，以及到顶后无法继续翻阅历史的问题。", "Read large AGY transcripts in chunks, include active Codex sessions in the sidebar, and continue loading earlier messages at the top."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.484", items: { fixed: [
      ["显示思考状态时隐藏中断快捷键提示。", "Hide the interrupt hint while showing thinking status."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.483", items: { fixed: [
      ["正文视图保留每条回复的最后一次工具调用。之前的调用可以展开查看。", "Keep the last tool call visible in each reply in body view and group earlier calls in expandable history."],
      ["Codex 服务拒绝发送时保留消息和图片，可逐条重试。", "Keep rejected Codex messages and attachments available for individual retry."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.482", items: { fixed: [
      ["分屏输入框和工作状态行底部对齐。设置蓝点和顶栏新版本提示同步显示和收起。", "Align split-pane composers and status lines. Show and dismiss the settings badge and title bar update notice together."],
      ["运行中的标签共享闪烁节奏，切换标签或会话刷新后仍保持一致。浏览器在加载工作区时同步建立主机连接。", "Working tabs keep the same blink phase when switching or updating tabs. Browsers start the host connection alongside workbench loading."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.481", items: { fixed: [
      ["顶栏恢复「新版本」入口。浏览器提前查找在线设备，再次选择已连接的设备时保留当前连接。", "Restore the title bar update button. The browser starts device discovery earlier and keeps its connection when the current device is selected again."],
      ["Codex 浏览器操作显示结果标题。运行中的会话使用最新的活动状态更新标签指示灯。", "Show browser action titles in Codex transcripts and use current thread activity for tab indicators."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.480", items: { fixed: [
      ["查看更新后，设置蓝点不再为同一项更新重复出现。", "After you view an update, the settings badge stays dismissed for that update."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.479", items: { fixed: [
      ["工作标签共用黄灯闪烁时钟，切换标签和分屏后保持同步，等待中的黄灯保持常亮。", "Working tab indicators stay in phase across tab changes and split panes. Waiting indicators remain steadily lit."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.478", items: { fixed: [
      ["恢复未发送草稿中的图片，修复 macOS 原地更新后反复提示重启的问题。", "Restore unsent image attachments and fix repeated restart prompts after an in-place macOS update."],
      ["打开当前 Mac 时直接回到工作区，远程连接会提前建立并准备设备认证。", "Opening the current Mac returns to its workspace. Remote connections and device authentication now start earlier."]
    ] } },
    { date: "2026-11-25", ver: "0.2.1.477", items: {
      fixed: [["修复网页 Agents 侧栏漏列 Codex、AGY 和 DSH 会话的问题，按连接设备读取会话列表。", "The Agents sidebar now reads Codex, AGY and DSH sessions from the connected computer."]]
    } },
    { date: "2026-11-24", ver: "0.2.1.476", items: {
      new: [
        ["点击状态行的 Context 可查看已用比例和可用空间。明细按占用从高到低排列，列出消息、工具使用、工具结果等分类，可用空间固定在最后。Codex 压缩记录可展开查看摘要和保留的消息。","Click Context to inspect the used and available window. Messages, tool use and tool results are sorted by size, with free space last. Expand a Codex compaction to read its summary and retained messages when recorded."],
        ["Gemini 和 DeepSeek Harness 会话显示上下文用量。使用 DeepSeek 账户的会话还会显示该账户的钱包余额，并按币种汇总。","Gemini and DeepSeek Harness show context usage. Sessions using a DeepSeek account also show its wallet balance, grouped by currency."],
        ["点击底栏额度可查看剩余比例和重置倒计时。Antigravity 分列 Gemini 和第三方模型的 5 小时与每周额度，在「设置 → 用量」也能查看这四项。","Click a footer quota to see the remaining percentage and time until reset. Antigravity lists five-hour and weekly quotas separately for Gemini and third-party models, both in the footer and in Usage settings."],
        ["状态行菜单支持按连接器选择要显示的项目，包括上下文、额度、余额、运行模式和定时任务。","Choose which status fields to show for each connector, including context, quota, balance, run mode and scheduled tasks where supported."],
        ["Antigravity 支持新建会话。父会话右栏可打开子代理，查看其任务和运行状态。创建、列出和管理子代理的工具记录显示具体动作和对象。","Create Antigravity sessions and open subagents from the parent conversation’s sidebar. Subagent tool entries identify the action and show the affected agents and their status."],
        ["Antigravity 的模型与思考强度可以独立选择。模型列表有本地缓存，headless 会话在 ACP 确认切换后更新当前选择。","Select the Antigravity model and reasoning effort independently. The model list is cached locally, and headless sessions update the current selection after ACP confirms the change."],
        ["在终端界面打开「更新内容」会使用 TUI 排版，先显示版本号再显示日期，滚轮和触控板均按整行滚动。","Release notes now use the TUI renderer in terminal mode, with the version before the date and whole-row scrolling on wheels and trackpads."],
      ],
      improved: [
        ["打开设置时后台预加载各页，切页、搜索和刷新复用已加载的内容。查看「用量」时暂停后台对话重排，减少打开设置后输入和整个窗口一起卡住的情况。","Settings preloads its pages and reuses them when switching, searching or refreshing. Background transcript layout pauses while settings is open to reduce stalls when viewing Usage."],
        ["调整设置下拉菜单、选中标记和快捷键名称。「关于」将版本、设备和路径详情放在右侧；Claude Code 无订阅时显示「无订阅」。macOS 的设置窗口控制按钮移到左侧。","Updated settings menus, selection indicators and shortcut labels. About groups version, device and path details on the right. Claude Code accounts without a subscription are identified, and macOS settings window controls appear on the left."],
        ["分屏拖动时实时重排可见内容并对齐字符网格。标签可跨组移动，拖到内容区按中线左右分屏。长会话切换标签时保留滚动位置，减少快速滚动时的空白。","Split panes reflow while dragging and snap to the character grid. Move tabs between groups or drop on either half of a pane to split it. Long transcripts retain their scroll position across tab switches and show fewer blank areas during fast scrolling."],
        ["改进 AGY 历史记录的增量读取。会话内容没有变化时跳过解析，后台任务继续运行时也能区分主会话的状态。","Antigravity skips transcript parsing when the underlying conversation has not changed and tracks the foreground conversation separately from its continuing background tasks."],
        ["运行中的标签按原节奏闪黄灯，等待时显示常亮黄灯。等待后台终端时显示原因和已等待时间，后台任务和定时任务分别列出。","Running tabs keep their blinking yellow indicator across updates. Waiting tabs use steady yellow. The footer shows elapsed time while waiting for a background terminal, and scheduled tasks are listed separately from background jobs."],
        ["Codex 的 JavaScript 工具显示执行内容、源码和输出；终端读取和 wait 显示实际输出、运行结果或剩余行数。Web Search 可点击展开查询详情。","Codex JavaScript calls show the operation, source and output. Terminal reads and waits show their output, result or additional line count. Click Web Search to inspect the queries."],
        ["模型等选择器将确认与退出快捷键放到标题旁。状态行的上下文和额度明细可再次点击收起，展开时直接显示明细。","Pickers show confirmation and dismissal shortcuts beside their titles. Context and quota popovers open directly to their details and close on a second click."],
        ["macOS 将本地文件读写、目录扫描和界面更新检查移出主线程，并改进子进程管道读写，减少大量输出或输入造成的窗口停顿。","On macOS, local file operations, directory scans and UI update checks run off the main thread. Subprocess pipe handling reduces stalls from large inputs and outputs."],
        ["设置侧栏精简了入口。帮助、命令面板与设置统一使用「快捷键」；顶栏的「新版本」提示加上边框。","Simplified settings navigation and standardized the Keyboard Shortcuts label across settings, Help and the command palette. The title bar’s update indicator now has an outline."],
      ],
      fixed: [
        ["修复只发图片时附件丢失、图片重复留在对话底部，以及 TUI 和 GUI 切换后图片引用位置错误。发送失败时恢复原草稿和附件，并保留发送期间新输入的文字。","Fixed missing image-only messages, duplicate pending images and misplaced attachment references when switching views. Failed sends restore the draft and attachments while preserving text typed in the meantime."],
        ["修复上一回合已完成的工具在下一条消息下重复出现。正在执行的工具仍可在精简视图里跟踪。","Completed tools no longer reappear under the next message. Active tool calls remain visible in filtered views."],
        ["修复 AGY 将绝对路径开头的消息误判成斜杠命令。交互终端可执行原生命令，headless 会话按其支持的命令处理。","Antigravity now treats messages starting with an absolute path as ordinary input. Interactive terminals dispatch native slash commands, while headless sessions handle the commands available to them."],
        ["修复 AGY 子代理在工作时被标为已结束、关联任务完成后定时任务仍显示运行，以及旧 ACP 进程干扰后续发送的问题。","Fixed active subagents being marked finished, conditional schedules lingering after the watched task ends, and stale ACP processes interfering with later messages."],
        ["修复拖动标签时预览卡住和跨组放置失效。修复状态行下划线悬停闪烁、复制正文时选中输入区装饰，以及 Codex 本地文件引用被画成实线。","Fixed stuck tab drag previews and missed cross-group drops. Footer hover underlines stay steady, transcript selection skips composer controls, and Codex file references use a single dashed underline."],
        ["修复 Claude Code 会话搜索遗漏混合大小写或正则匹配，以及以路径开头的会话标题被过滤。DeepSeek Harness 短暂读取失败时保留已经显示的会话。","Fixed missing case-insensitive and regex matches in Claude Code search and sessions being hidden when their titles start with paths. DeepSeek Harness retains the displayed conversation through transient read failures."],
        ["macOS 安装包中的 AGY 助手读取会话时，避免 Python 字节码缓存写入已签名的应用资源。","The bundled Antigravity session reader no longer writes Python bytecode into the signed macOS application."],
        ["修复终端多行选区从第二行起超出右侧文字边界，以及长会话恢复时分隔线与整行滚动错位。","Corrected the right edge of multi-line terminal selections and restored whole-row positioning as long conversations are resized or resumed."],
        ["修复启动时分屏模块缺少恢复函数的问题，重新打开会话时能恢复每格的布局和视图筛选，也能再次编辑筛选预设。","Fixed the split-view module failing to initialize at startup. Reopening a conversation can now restore pane layouts and filters, and view presets can be edited again."],
      ],
    } },
    {
      "date": "2026-11-23",
      "ver": "0.2.1.475",
      "items": {
        "new": [
          [
            "支持预览 Mermaid 流程图和缩放查看，保留正文中的图表源码。",
            "Preview and zoom Mermaid diagrams directly from the transcript while keeping their source visible."
          ],
          [
            "支持打开 Jupyter Notebook 并运行代码单元。",
            "Open Jupyter notebooks and run individual code cells."
          ]
        ],
        "improved": [
          [
            "Antigravity 会话支持 ACP 流式回复、思考显示和任务状态；定时任务显示计时，工具标题显示动作和任务编号。",
            "Antigravity sessions stream replies and thinking over ACP, display schedule timers and identify tasks in tool headings."
          ],
          [
            "改进长会话滚动、标签切换和文件导航，可从工具记录打开文件或预览图片。",
            "Improved scrolling, tab switching and file navigation. Open files and preview images from tool history."
          ]
        ],
        "fixed": [
          [
            "改进刷新时的草稿恢复、消息发送和运行状态同步；代码文件横向滚动到边缘时停止回弹。",
            "Improved draft restoration, message delivery and running status on refresh. Code views stop bouncing at horizontal scroll boundaries."
          ]
        ]
      }
    },
    { date: "2026-11-22", ver: "0.2.1.474", items: {
      new: [
        ["接入 DeepSeek Harness 本机会话，支持读取存档、发送消息、查看工具调用和文件修改。", "Browse local DeepSeek Harness sessions, send messages and inspect tool calls and file changes."],
        ["分屏按钮旁新增三档会话筛选。点击切换完整视图、正文和最终回复；运行中的回合保留最新工具调用。", "Cycle between the full transcript, conversation text and final replies beside the split button. Filtered views keep the current turn’s latest tool call."],
      ],
      improved: [
        ["DSH 的读取和命令共用折叠分组，编辑显示增删差异。回复中的本地文件链接可直接打开，路径显示在文件上方。", "DSH groups file reads and commands, shows edit diffs and opens local file links with breadcrumbs above the document."],
        ["会话标签用黄、蓝、绿三色区分运行中、未读和空闲。", "Conversation tabs distinguish running, unread and idle states with yellow, blue and green indicators."],
      ],
      fixed: [
        ["修复刷新时的分屏恢复，以及隐藏思考时连续工具调用被拆成多组的问题。", "Fixed split restoration on refresh and unnecessary breaks between tool groups when thinking is hidden."],
      ],
    } },
    { date: "2026-11-21", ver: "0.2.1.473", items: {
      new: [
        ["macOS 新增 Google Antigravity 连接器。打开本机会话即可查看消息、思考和工具输出，终端中的会话可用侧栏漏斗筛选。", "Open local Google Antigravity conversations on macOS to read messages, thinking and tool output. Use the sidebar filter to show sessions open in a terminal."],
      ],
      improved: [
        ["对话底栏在同一行显示用时和模型。Codex 还会显示上下文使用率、周额度剩余比例和推理强度。", "Conversation footers show duration and model on one line. Codex also shows context usage, remaining weekly quota and reasoning effort."],
        ["agy 会话会跟随本地记录更新。支持的终端可在模型栏显示生成状态。", "Antigravity conversations follow changes to the local transcript. The model bar shows generation status from supported terminals."],
        ["macOS 终端视图按当前行高调整窗口高度，减少底部空白。", "On macOS, terminal windows resize vertically in whole rows to reduce the gap at the bottom."],
      ],
      fixed: [
        ["重开 Codex 会话时，只有确实完成的回合才显示 Worked for，已结束的工具停止闪烁。", "Reopening a Codex conversation now shows Worked for only on completed turns and stops animating finished tools."],
        ["输入箭头和输入文字与上方对话的对应列对齐。", "The input prompt and typed text now align with the corresponding columns in the conversation."],
        ["agy 使用完整日志恢复长回复，并按实际完成时间计算 Worked for 用时。", "Antigravity reads long replies from the full transcript and uses the recorded completion time for Worked for durations."],
      ],
    } },
    { date: "2026-10-30", ver: "0.2.1.472", items: {
      new: [],
      improved: [
        ["Codex 在跑时，新的话一行行地出来（读得勤），不再是 700ms 一整块地冒出来。", "While a Codex session is running, new output now streams in line by line (it polls more often) instead of appearing as a 700 ms block."],
        ["模型列表跟着 Claude Code 的默认模型自动更新（读 settings.json 的 ANTHROPIC_DEFAULT_*_MODEL）：出了新模型不用改代码就出现在「更多模型」里。", "The model list now follows Claude Code’s default models (the ANTHROPIC_DEFAULT_*_MODEL values in settings.json), so new models appear under More Models without a code change."],
      ],
      fixed: [],
    } },
    { date: "2026-10-30", ver: "0.2.1.471", items: {
      new: [
        ["Claude App 风格的新会话：Claude Code、Codex 也能先选模型和推理强度（第一句话起就用）；「其他文件夹…」用系统的选文件夹面板，不用打路径（需要 App 309）。", "New sessions in the Claude App style: Claude Code and Codex can now pick the model and reasoning effort up front (used from the first message), and Other Folder… opens the system folder picker instead of asking for a path (needs App 309)."],
        ["Claude App 风格的会话列表最后一行「已归档」：点进去看归档了的会话，顶上「返回全部会话」回来。", "The Claude App style session list now ends with Archived: open it to see archived sessions, and use Back to All Sessions at the top to return."],
      ],
      improved: [
        ["代码块的样子同 Claude Code：没写语言的代码块用它那种淡蓝紫色，不缩进、不带行号（以前是绿色）；行内代码也是同一种颜色。", "Code blocks now look like Claude Code’s: blocks without a language use its periwinkle color, with no indent or line numbers (they used to be green); inline code uses the same color."],
        ["到了用量上限：同 Claude Code，状态行上面一行「⚠ Usage limit reached · continuing automatically at 7:20pm」；它写进记录的那句提示画成上一步下面一行淡字（不再像它说的话），一遍遍重试的同一句并成一行写「×3」。", "When the usage limit is reached, a line above the status line reads “⚠ Usage limit reached · continuing automatically at 7:20pm”, as in Claude Code; the notice it records appears as a dim note under the previous step instead of looking like a reply, and repeated retries collapse into one line with “×3”."],
        ["「Thought for 5s」那一行能点开：想的全文就在它下面，再点收起。", "The “Thought for 5s” line can be clicked to show the full thinking below it; click again to hide it."],
        ["展开、收起时点的那一行留在原处，内容往下展开（贴着底时以前会整块往上跑）；任务清单、后台任务那几块快速连点也跟手（以前每点一下整块重建，动画从头来）。", "Expanding or collapsing keeps the row you clicked in place and opens downward (at the bottom it used to jump up), and the task and background-task sections now keep up with quick repeated clicks (each click used to rebuild the section and restart the animation)."],
        ["Claude App 风格：运行状态行左边是这个会话的连接器图标（不再是转着的字，和字对齐），闲着时写「Worked for 43s · done 2:45 PM」；输入框更圆、两边有空地时比对话稍宽；会话列表、后台任务、文件、设置目录滚动时边上淡出，同对话区；边栏收起后指着不再自己弹出来；后台任务卡片去掉了没用的全屏按钮；新会话「接下来做什么」左边的图标跟着选的连接器；Paimon 不再在连接器里写「未开启」。", "Claude App style: the status line shows the session’s connector icon (no more spinning character, and it lines up with the text) and, when idle, “Worked for 43s · done 2:45 PM”; the input box is rounder and slightly wider than the conversation when there’s room; the session list, background tasks, files and settings fade at the edges while scrolling, like the conversation; the collapsed sidebar no longer pops out on hover; the background tasks card no longer has a useless full-screen button; the icon next to “What’s up next?” follows the chosen connector; and Paimon is no longer listed as “Off”."],
        ["Teyvat 右侧栏的「意图」照样子排：粗体、行内代码不再露出星号、反引号，标题、编号的待办、接在下面的说明分得清。", "Teyvat’s Intentions in the side bar now render properly: bold and inline code no longer show raw asterisks and backticks, and headings, numbered to-dos and their notes are clearly separated."],
        ["说法：「另外 26 个」，不再是「还有 26 个」。", "Wording: counts now read “另外 26 个” instead of “还有 26 个”."],
        ["内嵌浏览器滚到最上、最下不再回弹（需要 App 309）。", "The built-in browser no longer bounces at the top and bottom of a page (needs App 309)."],
        ["收藏页重做：中间卡片的回答、右边全文都用对话的渲染组件（代码块上色、对齐、中文每字一格，不再自己糊一套 HTML），说法从「你说的 / 回答」改成「你的消息 / 回复」，出处排成「来源 · 时间」，备注照旧；来源里不认识的新连接器归到「其他」。", "The Favorites page was rebuilt: the reply previews and full text now use the conversation renderer (colored code blocks, aligned text, per-cell CJK width, instead of ad-hoc HTML), the wording changed from colloquial “you said / reply” to “Your messages / Replies”, the source reads “kind · time”, and connectors not yet known are grouped under Other."],
        ["收藏的「标记」在对话里是一条细橙线、贴着那一问（以前挂到整个对话区上，画成一道通天的大条）。", "A flag on a message is now a thin orange line hugging that turn (it used to anchor to the whole transcript and draw a full-height bar)."],
        ["工具那一行按命令分：`grep`、`find`、`rg` 这类算「searched for N patterns」，`cat`、`head`、`ls` 这类算读、列目录，剩下的才是「ran N shell commands」；标签页缩略图里也这样分（以前只有对话里分）。", "Tool summaries now classify commands the way Claude Code does: `grep` / `find` / `rg` count as “searched for N patterns”, `cat` / `head` / `ls` count as reads and listings, and only the rest are “ran N shell commands”; the tab thumbnails now match the conversation."],
        ["到了用量上限时，状态行上面那一行覆盖所有情况：等它重置（continuing automatically at …）、重置好了（press enter to continue）、继续后又到、正在重置、这个登录重置不了（run /login）。", "The line above the status bar now covers every usage-limit state: waiting to reset (continuing automatically at …), reset and ready (press enter to continue), hit again after continuing, already resetting, and unable to reset with this login (run /login)."],
        ["新开的窗口、标签页（没指定开什么）默认是一张新会话，不再是「历史记录」页（设置 › 通用 › 空白标签页 可以选回来）。", "New windows and tabs now open a new session by default instead of the History page (Settings › General › Blank Tab can bring History back)."],
      ],
      fixed: [
        ["用中文输入法打字，回车选词时把消息直接发了出去（Claude App 风格、图形界面的输入框）。", "Pressing Return to pick a candidate in a Chinese input method sent the message (Claude App style and graphical input boxes)."],
        ["在别的终端里跑的会话问你问题时，下面写着「press ↑ to answer」，按了又说答不了：在这里答不了的不再提示。", "When a session running in another terminal asked a question, the footer said “press ↑ to answer”, which then failed; it no longer offers to answer where it can’t."],
        ["「显示」菜单里有两个「状态栏」。", "The View menu listed Status Bar twice."],
        ["「代码块行号」默认关掉后，`Write`、`Edit` 预览里的代码整块不再上色（以前靠行号认出每一行，关了就一行都不上）；现在照旧上色。", "After Code Block Line Numbers defaulted to off, code in Write and Edit previews lost all of its color (it used line numbers to find each line); it is colored again."],
        ["选中 diff 里删掉、加上的那几行时，红、绿底还盖着选区、只有字变黑；现在选中的格子变成选区的颜色（同 iTerm），只选到一半的那行在选中的字后面自己画选区。", "Selecting across added or removed lines in a diff kept the red and green background over the selection (only the text turned black); selected cells now show the selection color (as in iTerm), and a partially selected line draws the selection behind the chosen characters."],
        ["输入框 ··· 里的「添加图片…」在 App 里点了没反应：菜单是系统的菜单，选完已经不算点按的那一下，页面自己的文件选择器开不出来；现在用系统的「打开」面板选（需要 App 309），旧版退回页面的选择器。", "The “Add Image…” item in the input box’s ··· menu did nothing in the app: with a native menu, choosing an item no longer counts as the activating click, so the page’s file picker wouldn’t open. It now uses the system Open panel (needs App 309), falling back to the page picker on older builds."],
      ],
    } },
    { date: "2026-10-28", ver: "0.2.1.470", items: {
      new: [
        ["Linux 服务器版（不需要桌面）：「设备」右上角「添加服务器」给一条命令，在服务器上运行（curl … | sh，不用 root、不用装别的）——自己下载、配对到你的账号（不输密码、不输代码）、装成开机自己起来的服务、以后自己更新。之后它出现在「设备」里，连按两下在新窗口中打开：终端、文件、上面的 Teyvat agent 都在那台上。支持 x86_64、arm64（glibc 2.28 以上的发行版）。", "Linux server edition (no desktop needed): Devices › Add Server gives you one command to run on the server (curl … | sh, no root, nothing else to install). It downloads, pairs with your account (no password, no code), installs itself as a service that starts at boot and updates itself. It then appears in Devices; double-click to open it in a new window with its terminals, files and Teyvat agents. Supports x86_64 and arm64 (distributions with glibc 2.28 or later)."],
        ["状态栏左边显示当前 agent 的 5 小时、7 天用量和上下文（写法同右边的系统状态）：把输入框下面的「状态信息」关掉后，它们挪到这里（跟着这个窗口正在用的 agent）；右键状态栏选显示哪几样。", "The status bar now shows the current agent’s 5-hour and 7-day usage and context on the left, styled like the system stats on the right: when Status Info under the input box is turned off, they move here (following the agent this window is using); right-click the status bar to choose which ones to show."],
        ["从访达拖文件进来：落在对话上照旧插进输入框、落在终端上照旧贴路径；落在别处（文件、设置、访达页、边栏、标签页栏）就打开它——文件在编辑区打开，文件夹在访达页里打开。", "Dragging files in from Finder: dropped on a conversation they still go into the input box, and on a terminal the path is still pasted; dropped anywhere else (a file, Settings, the Finder page, the sidebar, the tab bar) they open — files in the editor, folders in the Finder page."],
        ["访达页里的替身、符号链接带上访达那样的小箭头，种类写「替身」；指着文件夹的替身点进去就是它指着的那个文件夹（访达的替身要新版 App）。", "Aliases and symbolic links in the Finder page now show Finder’s small arrow badge and the kind Alias; opening an alias to a folder goes to the folder it points to (Finder aliases need the next app version)."],
      ],
      improved: [
        ["耗电少得多：闲着、或 agent 在长会话里干活时，页面不再一直重排、重画——设置文件一被写、账号信息一刷新就把每个对话整段重画（大会话一次几秒）、缩略图每 0.7 秒把整段对话读一遍、分段控件一有节点加进来就扫整个页面、任务清单每秒整份重拼（没东西在跑也拼）、藏在别的标签页后面的活动监视器每秒重画，这些都去掉了；同一段 Markdown 排过就记住，在跑的那一问重画时不再每段重排。", "Much lower energy use: while idle or while an agent works in a long session, the page no longer keeps re-laying out and repainting. Every conversation is no longer fully redrawn whenever the settings file is written or account info refreshes (seconds for a big session); the minimap no longer re-reads the whole conversation every 0.7 s; segmented controls no longer scan the whole page whenever a node is added; task lists are no longer rebuilt every second when nothing is running; Activity Monitor no longer redraws behind other tabs; and Markdown that was already laid out is reused when the running turn redraws."],
        ["往上快速滚动长会话不再变黑、不再停下来等：更早的记录离顶还有十几屏（按滚动速度）就开始读，接上时已经画好的一块都不动（以前整段重建、上面那一截要慢慢补回来）；滚得快时要露出来的那几屏在这一帧画之前就放出来。", "Scrolling up quickly through a long session no longer shows black areas or pauses to load: earlier history starts loading a dozen screens before the top (more when scrolling fast), and when it arrives nothing already drawn is rebuilt (it used to rebuild everything and refill the part above slowly); the screens about to come into view are drawn before the frame is painted."],
        ["对话里的代码块默认不显示行号（同 Claude Code，代码顶格排）；标签页的 ··· ›「代码块行号」可以打开。", "Code blocks in conversations no longer show line numbers by default (as in Claude Code, aligned with the text); turn them on in the tab’s ··· › Code Block Line Numbers."],
        ["Codex 的会话也分「思考中」和「工作中」：它在想（还没开始回答、还没调工具）时显示 Thinking，同 Claude Code。", "Codex sessions now distinguish Thinking from Working: while it is reasoning (before it answers or calls a tool) the status shows Thinking, as in Claude Code."],
        ["Teyvat 标签页的图标和边栏里一样（它自己的图标，不再是终端的 ›_）。", "Teyvat tabs now use the same icon as the sidebar (its own icon instead of the terminal’s)."],
        ["没在跑的 Teyvat agent：输入框和平常一样（不再写「没有在运行：发消息会先在后台启动它」），下面只写模型；发消息时照旧自己先启动它。", "Teyvat agents that aren’t running now show the usual input box (no “not running” explanation) with just the model below it; sending a message still starts the agent first."],
        ["状态栏的右键菜单里去掉了「打开活动监视器」（点状态栏上的 CPU、内存这些数就打开它）。", "Removed Open Activity Monitor from the status bar’s context menu (click the CPU or memory figures to open it)."],
        ["对话里文件的预览卡片能上下滚动，看得到整个文件的开头一大段，不再被截在几行。", "File preview cards in conversations now scroll vertically, so you can read well past the first few lines."],
        ["「打开方式」里只剩一个 Vibing Studio：废纸篓里、测试用的、别处的旧版本，App 每次启动后自己从系统的列表里拿掉（文件不动）。", "Open With now lists a single Vibing Studio: old copies in the Trash, test builds and copies elsewhere are removed from the system list after each launch (the files themselves are left alone)."],
      ],
      fixed: [
        ["Teyvat 右侧栏的后台命令一直显示几百个「运行中」：跑完的通知对不上、被吞了、不显示的都认了；Teyvat 自己说还剩几个就按它的数；超时没回音的写「已结束（没有收到结果）」。", "The Teyvat side bar showed hundreds of background commands as running: finished notices that didn’t match, were lost or were hidden are now recognized, the count follows Teyvat’s own remaining count, and commands that time out without a result show as ended."],
        ["Claude Code 的目标清掉之后（/goal clear、目标结束），右侧栏还一直写「进行中」。", "After a Claude Code goal was cleared or ended, the side bar kept showing it as active."],
        ["新窗口中打开另一台电脑时，访达页、文件边栏一直「无法读取此文件夹」：它们用的是这台 Mac 的路径；现在每台电脑记自己的，读不到就回到那台的主目录。", "In a window opened on another computer, the Finder page and the Files sidebar showed “Can’t read this folder” because they used this Mac’s path; each computer now keeps its own, and falls back to its home folder."],
        ["新窗口中打开另一台电脑时，用量页报错「can’t open file …/ccusage.py」。", "In a window opened on another computer, the usage page failed with “can’t open file …/ccusage.py”."],
        ["Claude Code 会话里 ScheduleWakeup、ListAgents 这些 Claude Code 自己不显示的工具，不再画成「● ScheduleWakeup」加一段给模型看的原文（同 Claude Code：不显示）；图形界面里是一步「稍后继续（25 分钟后）」。", "Tools that Claude Code itself doesn’t show, such as ScheduleWakeup and ListAgents, no longer appear in Claude Code sessions as “● ScheduleWakeup” followed by text meant for the model (hidden, as in Claude Code); the graphical view shows a short “Resume in 25 min” step."],
        ["「设备」里浏览器的名字统一写成「iPhone 上的 Safari」「Mac 上的 Safari」，下面一行一律「网页 · 系统」（以前一个写「Safari（Mac）· 网页」）。", "Browsers in Devices are now always named like “Safari on iPhone” / “Safari on Mac” with “Web · system” below (one used to read “Safari (Mac) · Web”)."],
        ["地址栏关着时，窗口顶上原来地址栏那一段拖不动窗口。", "With the address bar hidden, the strip where it used to be couldn’t drag the window."],
        ["边栏 Teyvat 那一组的筛选（仅显示运行中）点了没反应；去掉了那一组用不上的「全部折叠」。", "The Teyvat group’s filter in the sidebar (Show Running Only) did nothing; the unused Collapse All button on that group is gone."],
        ["访达页分栏的右边多出一栏空的：空出来的地方现在是空白。", "The Finder page’s column view showed an extra empty column on the right; the leftover space is now blank."],
      ],
    } },
    { date: "2026-10-15", ver: "0.2.1.466", items: {
      new: [
        ["Linux 版登录时自己打开（默认开，设置 › 通用 › 其他设备里能关）：那台常常是给别的设备用的，重启、注销后没人去点它，远程桌面、在新窗口中打开、打开终端就都连不上。需要 Linux 版 0.2.1.465（AppImage 装的会自己更新）。", "The Linux app now opens at login (on by default; turn it off in Settings › General › Other Devices): that computer is often used from other devices, and after a restart nobody is there to open it, so Remote Desktop, Open in New Window and Open Terminal couldn’t connect. Requires Linux app 0.2.1.465 (AppImage installs update themselves)."],
      ],
    } },
    { date: "2026-10-14", ver: "0.2.1.465", items: {
      new: [
        ["Mac 对 Mac 的远程桌面用 H.265（HEVC）：两台都能硬件编解码时自动用，同样清楚的画面码率少三成左右，编码一样快；状态栏写着 H.265。那台还是老版本的照旧 H.264。两台都要 App 307。", "Mac-to-Mac Remote Desktop now uses H.265 (HEVC) when both Macs can encode and decode it in hardware: about 30% less data for the same picture at the same speed; the status bar shows H.265. If the other Mac runs an older version it stays on H.264. Both Macs need App 307."],
        ["远程桌面不用再装任何东西：FreeRDP 编进了 App 里（Apple 芯片、Intel 各一份），别的 Mac 上不用装 Homebrew、FreeRDP、命令行工具，打开就能连。需要 App 306。", "Remote Desktop no longer needs anything installed: FreeRDP is built into the app (for both Apple silicon and Intel), so other Macs don’t need Homebrew, FreeRDP or the command line tools. Requires App 306."],
        ["Linux 的远程桌面跟着这边的窗口：那台（GNOME）另开一块虚拟显示器，大小和缩放照这边的窗口（5K 的 iMac 就是 5K、视网膜屏 200%），拖窗口大小、全屏都跟着变；窗口都在这块上，那台的显示器远程时先关着，断开后自己恢复。想照它显示器原样看：连接选项 › 分辨率 › 「与此电脑的显示器一致」。", "Linux Remote Desktop now follows this window: that computer (GNOME) opens a virtual display sized and scaled to this window (5K on a 5K iMac, 200% on Retina) that follows resizing and full screen; windows move onto it, and that computer’s own display turns off while you’re connected and comes back when you disconnect. To mirror its display as before, choose Connection Options › Resolution › Match This Computer’s Display."],
        ["Mac 对 Mac 的远程桌面（同 TeamViewer）：「设备」里连按两下另一台 Mac，就在一个标签页里看它的屏幕、用键盘鼠标操作——两边都是 Vibing Studio，经它自己的连接，不用系统的「屏幕共享」、不用那台的开机密码。那台 Mac 截屏、硬件编码 H.264 送过来，屏幕不动就不发；状态栏一行统计（分辨率、帧率、码率、往返时间）；选项里改帧率、画质、清晰度；能暂停（那台停止截屏）、分到单独的窗口、全屏。那台 Mac 要允许 Vibing Studio「屏幕录制」「辅助功能」（第一次用时它上面弹系统的框），两台都要换上这一版 App。", "Mac-to-Mac remote desktop, like TeamViewer: double-click another Mac in Devices to see and control its screen in a tab. Both sides run Vibing Studio and it goes through Vibing Studio’s own connection — no macOS Screen Sharing and no login password for that Mac. That Mac captures its screen and sends hardware-encoded H.264 (nothing is sent while the screen is still); the status bar shows resolution, frame rate, bitrate and round-trip time; the options change frame rate, quality and resolution; you can pause (that Mac stops capturing), move it to a separate window or go full screen. That Mac must allow Vibing Studio Screen Recording and Accessibility (it asks the first time), and both Macs need this app version."],
        ["远程桌面的「连接选项」：分辨率（跟随窗口、1280×720 到 3840×2160；那台电脑不支持改时写明由它的显示器决定）、帧率上限（不限、60、30、15：少发几帧、省流量）、画质（AVC444 / AVC420）、显示、⌘ 键、剪贴板、声音，最上面一行是现在的统计。", "Remote Desktop Connection Options: resolution (match window, 1280×720 up to 3840×2160; when that computer can’t change it, the menu says its display decides), frame rate limit (no limit, 60, 30, 15 — fewer frames, less data), quality (AVC444 / AVC420), display, ⌘ key, clipboard and audio, with the live stats on top."],
        ["远程桌面的实时统计：状态栏右边一行——分辨率、帧率、码率、编码、往返时间，每秒更新，点它出连接选项；全屏、单独的窗口里可以显示在画面右上角（「画面上显示统计」）。", "Live Remote Desktop stats in the status bar — resolution, frame rate, bitrate, codec and round-trip time, updated every second; click them for the connection options. In full screen or a separate window they can be shown in the picture’s top-right corner (Show Stats on Picture)."],
        ["远程桌面暂停 / 继续：暂停时那边停止发画面（不编码、不占流量），这边不送键盘鼠标，连接和登录都留着；点一下画面或按钮继续。", "Pause and resume Remote Desktop: while paused that computer stops sending the picture (no encoding, no data) and this Mac sends no keyboard or mouse input, but the connection and sign-in stay; click the picture or the button to resume."],
        ["收藏：在对话里右键一条消息选「收藏」，收下整条（你说的那一问，或 agent 的回答），不用先选字；再右键是「取消收藏」。「收藏」App 左边按种类和来源分，中间一张张卡片（回答按 Markdown 排好），右边是全文、出处（会话、目录、时间、第几问、设备）和备注，能跳到原处、复制为引用、插入到输入框。以前的「摘录本」改叫「收藏」，收过的都在。", "Favorites: right-click a message in a conversation and choose Favorite to save the whole message (your prompt or the agent’s reply) — no need to select text first; right-click again to remove it. The Favorites app sorts items by kind and source on the left, shows cards in the middle (replies rendered as Markdown), and the full text, source (session, folder, time, turn, device) and a note on the right, with Go to Source, Copy as Quote and Insert into Input. Clippings is now called Favorites; everything saved before is still there."],
        ["钩子、MCP 服务器、插件、技能、子 Agent、斜杠命令放进各自连接器的设置页（设置 › 连接器 › Claude Code、pi、Codex 那一页下面），「App」里不再单独一个「Agent 扩展」。", "Hooks, MCP servers, plugins, skills, subagents and slash commands now live on each connector’s settings page (Settings › Connectors › Claude Code, pi or Codex); the separate Agent Extensions app is gone."],
        ["连自己账号里的电脑，那台前面不用有人点「允许」（同 TeamViewer）：登录同一个账号的设备默认直接允许；要确认的在 设置 › 通用 › 其他设备连接时 改。", "Your own computers no longer need someone at them to click Allow (like TeamViewer): devices signed in to the same account are allowed by default. To require confirmation, change Settings › General › When Another Device Connects."],
        ["给别的设备用的电脑（比如 Linux 那台）有新版本时，10 分钟没人碰、别的设备也没在用它、没有会话在工作，就自己重新载入——修好的东西不用等谁去那台前面刷新。", "A computer that other devices use (such as the Linux one) reloads itself onto a new version once nobody has touched it for 10 minutes, no other device is using it and no session is working, so fixes arrive without anyone refreshing it."],
        ["远程桌面「在单独的窗口中打开」「全屏」：分到自己的窗口（绿色按钮全屏，单独一个桌面空间），不占 Vibing Studio 的窗口；关掉那个窗口就放回标签页，连接不断。", "Remote Desktop Open in Separate Window and Full Screen: the session moves to its own window (the green button makes it full screen in its own Space) without taking over the Vibing Studio window; closing that window puts it back in the tab without disconnecting."],
      ],
      fixed: [
        ["Linux 的远程桌面忽然连不上：那台内存用光（几台虚拟机加几个大的 Python 任务），系统把它的远程桌面服务和这台 Mac 连它用的 ssh 隧道都杀掉了，服务自己重启了、隧道没有。现在两台都在 Tailscale 里时直接连那台（按名字找到它的地址，IPv4、IPv6 哪个通用哪个；不绕隧道、不经中转，更快），隧道断了也照样连得上。", "Linux Remote Desktop suddenly stopped connecting: that computer ran out of memory (several virtual machines and large Python jobs), and the system killed its remote desktop service and the SSH tunnel this Mac used; the service restarted, the tunnel didn’t. When both computers are on Tailscale, Remote Desktop now connects to it directly (found by name, over whichever of IPv4 or IPv6 works), bypassing tunnels and the relay — faster, and it keeps working when a tunnel dies."],
        ["整个 App 卡死、哪个按钮都按不动（App 304）：网页里存的密钥要用的主密钥，304 去钥匙串里拿，系统弹「允许」框时整个页面停住等它。现在放在 App 自己的文件里，不碰钥匙串，页面不再等。", "The whole app froze and no button worked (App 304): the master key for keys stored by the page was fetched from the keychain, and the page stopped while the system’s Allow dialog waited. It’s now kept in the app’s own file, without the keychain, so the page never waits."],
        ["更新以后程序坞上打开的还是旧版、权限开着也一直问：以前换版本是把旧的整个挪进备份、新的挪进来，程序坞上的图标和系统里的权限跟着旧的那份走了。现在原地换（「应用程序」里那一份不动，里面换成新的）；以前留下的旧版打成 zip，程序坞上指着它们的图标改指「应用程序」里那一份；打开的要是备份里的旧版，自己换成新的再打开。", "After updating, the Dock still opened the old version and permissions kept being requested even though they were on: updates used to move the old app into a backup folder and the new one into place, and the Dock icon and system permissions followed the old copy. Updates now replace the app in place; old copies are zipped, Dock icons pointing to them now point to the app in Applications, and if an old backup copy is opened it switches to the current one."],
        ["远程桌面一直「正在连接…」：那台电脑接了连接却不回握手时没有超时。现在 30 秒没连上就自己再试两次，还不行写明「那台电脑没有回应」。", "Remote Desktop could stay on “Connecting…” forever when the remote computer accepted the connection but never finished the handshake. It now retries twice after 30 seconds, then says the remote computer isn’t responding."],
        ["连不上时同系统的说法：「无法连接到此电脑」，下面一行写原因（此电脑上的 Vibing Studio 未打开、需要更新、没有响应、未开启远程桌面），不再笼统地写「它现在不在线」。", "When a connection fails it now says “Can’t Connect to This Computer”, with the reason below (Vibing Studio isn’t open on this computer, needs updating, isn’t responding, or Remote Desktop is turned off) instead of a vague “it’s offline”."],
        ["活动监视器里资源那几页（概览、CPU、GPU、内存、磁盘、网络、能耗）和底下的图被误删了：放回来了。", "The resource views in Activity Monitor (Overview, CPU, GPU, Memory, Disk, Network, Energy) and their charts were removed by mistake; they’re back."],
        ["Linux 的远程桌面只有一台 Mac 连得上：别的 Mac 经 Vibing Studio 连时，Linux 那边在没人看的屏幕上问「允许」，这边等到超时说「它的远程桌面没有打开」。现在同一账号直接允许；连不上时写明原因（不在线、没有允许、没有回应、这台的 App 要先更新）。Linux 那台的 Vibing Studio 要再重新载入一次，之后的版本它自己换上。", "Only one Mac could reach the Linux computer’s Remote Desktop: when another Mac connected through Vibing Studio, the Linux side asked for Allow on a screen nobody was watching, and this side timed out saying its remote desktop was off. Devices on the same account are now allowed directly, and a failed connection says why (offline, not allowed, not responding, or this Mac’s app needs an update). Reload Vibing Studio on the Linux computer once more; it picks up later versions by itself."],
        ["每次更新后弹出很多个「想要访问你的钥匙串中的密钥“WebCrypto 主密钥”」：网页里存的密钥用的主密钥改由 App 自己保存，换了版本也不再问。", "Many “wants to access key ‘WebCrypto Master Key’ in your keychain” prompts after every update: the master key for keys stored by web pages is now kept by the app itself, so new versions no longer ask."],
        ["Linux 那台「在新窗口中打开」一连就「无法连接到 Mac」：那台网络抖一下时，请求先排着、等它回来再发，断开后最多 4 秒重连（那台的 Vibing Studio 重新载入一次后生效）；也不再把别的电脑都叫成 Mac。", "Open in New Window for the Linux computer said “Can’t reach the Mac” right away: when its network blips, requests now wait and are sent when it’s back, and it reconnects within 4 seconds (after Vibing Studio there reloads once); other computers are no longer all called “Mac”."],
        ["「设备」里关系线的箭头是歪的：线的两头各有一小段直的，箭头顺着它。", "Arrows on the relationship lines in Devices looked crooked; each line now ends in a short straight run the arrow follows."],
        ["Linux 电脑在「设备」里只有远程桌面：那台的 Vibing Studio 默认不让别的设备用。现在登录同一个账号的电脑默认都让用，Linux 那台也有「在新窗口中打开」「打开终端」（那台的 Vibing Studio 重新载入一次后生效）。", "A Linux computer in Devices only offered Remote Desktop, because Vibing Studio there didn’t let other devices use it by default. Computers signed in to the same account now allow it by default, so the Linux one also has Open in New Window and Open Terminal (after Vibing Studio there reloads once)."],
      ],
    } },
    { date: "2026-10-13", ver: "0.2.1.457", items: {
      new: [
        ["活动监视器：「App」里一格，开成一个标签页，每个会话一行（在做什么、用时、CPU、内存、进程、上下文）。以前在底部面板里、或者浮在上面的那个窗口不再有了；整机的数在状态栏最右边。", "Activity Monitor: a tile in Apps that opens as a tab, one row per session (what it’s doing, time, CPU, memory, processes, context). It no longer lives in the bottom panel or a floating window; whole-machine numbers are at the right end of the status bar."],
        ["状态栏最右边显示整机的 CPU、GPU、内存和磁盘剩余（两秒一更新；右键状态栏选显示哪几个，点一下打开活动监视器）。", "The right end of the status bar shows CPU, GPU, memory and free disk space for the whole machine (updated every two seconds; right-click the status bar to choose which, click one to open Activity Monitor)."],
        ["远程桌面（代替 Windows App）：在「设备」里连按两下一台 Linux 电脑，就在一个标签页里连它的桌面——不用填地址，也不用输密码：同一台已经连上过的（比如导入过的 .rdp），照它的用户名和钥匙串里的密码连；没有就问那台电脑上的 Vibing Studio 要（它的 GNOME 远程桌面记着的；连上了才存进这台 Mac 的钥匙串）；路自己找——这台 Mac 上转到它的端口（按证书上的电脑名认），没有就经 Vibing Studio 自己的连接转发（不在一个网络、没有隧道也能连，比直连慢一些）。画面走 H.264（AVC444，文字不发虚），键盘、鼠标、触控板滚动、两边复制的文字都通；⌘ 默认当 Ctrl 用（单按一下是 Super）。关掉标签页就断开。.rdp 文件拖进窗口也直接连。需要新版 App（重启以更新）、Homebrew 的 FreeRDP（brew install freerdp）；那台电脑上的 Vibing Studio 要打开「其他设备使用这台电脑」。", "Remote Desktop (replaces Windows App): double-click a Linux computer in Devices to use its desktop in a tab — no address and no password to type: if you’ve connected to it before (an imported .rdp, for example) it reuses that user name and the password in your Keychain; otherwise Vibing Studio on that computer provides its GNOME Remote Desktop account (saved to this Mac’s Keychain only after a successful connection), and the route is found automatically — a local port on this Mac that leads to it (matched by the computer name on its certificate), or else Vibing Studio’s own connection (works across networks without a tunnel, a bit slower than direct). The picture uses H.264 (AVC444 for crisp text); keyboard, mouse, trackpad scrolling and copied text all work across; ⌘ acts as Ctrl by default (tap it alone for Super). Closing the tab disconnects. Dropping a .rdp file on the window connects too. Requires the new app version (Restart to Update) and FreeRDP from Homebrew (brew install freerdp); Vibing Studio on that computer must allow other devices to use it."],
        ["Linux 版能自己更新了：AppImage 装的 App 一小时看一次有没有新版本，有就下载、核对、换上，状态栏出「App 有新版本 · 重启以更新」，点一下用新的重开（不点也行，下次打开就是新的）；deb 装的写「Linux 版有新版本 · 下载」。第一次要手动换成这一版：在那台 Linux 上登录网站后下载 code.paimon.beer/downloads/linux/latest/x64.AppImage（ARM 的是 arm64.AppImage），chmod +x 后运行。", "The Linux app now updates itself: installed as an AppImage, it checks hourly, downloads, verifies and swaps in new versions; the status bar shows App Update Available · Restart to Update (or it’s simply new next launch). deb installs show Linux Update Available · Download. The first time, switch manually: on the Linux computer, sign in to the website and download code.paimon.beer/downloads/linux/latest/x64.AppImage (arm64.AppImage for ARM), then chmod +x and run it."],
        ["在另一台电脑上开终端：「设备」里一台在线电脑的卡片上（右键）「打开终端」——这个窗口里多一个标签页，shell 在那台上跑，经 Vibing Studio 自己的连接（不用 ssh、不用开整个窗口）；标签页上写那台的名字和目录，页面刷新后接回去。", "Open a terminal on another computer: Open Terminal on an online computer’s card in Devices (right-click it) adds a tab to this window whose shell runs on that computer, through Vibing Studio’s own connection (no ssh, no whole window). The tab shows that computer’s name and folder and reconnects after a reload."],
        ["用 Touch ID 登录（macOS App，设置 › 账号 › 登录方式）：打开后，要登录时按一下指纹（系统自己的框）就进去了，不再弹浏览器、不用再点 GitHub。钥匙在这台 Mac 的安全芯片（Secure Enclave）里，拿不出来；网站只存公钥。没设指纹的 Mac 用开机密码；别的 Mac 上开着的能在这里移除。按指纹时取消了，照旧走浏览器。需要新版 App（重启以更新）。", "Sign in with Touch ID (macOS app, Settings › Account › Sign-In Methods): once on, signing in is a touch of the sensor in the system’s own prompt — no browser window, no GitHub click. The key lives in this Mac’s Secure Enclave and can’t be extracted; the website keeps only the public key. Macs without Touch ID use the login password; ones enabled on other Macs can be removed here. Cancelling the prompt falls back to the browser. Requires the new app version (Restart to Update)."],
        ["摘录本：对话里选一段字，右键「收藏到摘录本」——记下原文（不改的一份）和它从哪来：哪个连接器、哪段会话、哪一问、那句话的时间、谁说的、在哪个目录、哪台设备；不选字右键「标记这里」，那一问左边一道橙线。「摘录本」App（「App」里一格）按会话分组看、搜、只看标记、写备注；「跳到原处」打开那段会话、滚到那一处、那几个字亮一下；「复制为引用」带着出处，贴到哪儿都知道原来在哪；「插入到输入框」把它喂回给 agent（它压缩过、你自己也忘了的中间结论）。跟着账号同步到每台设备。终端样子、Claude App 风格的对话里都能用。", "Clippings: select text in a conversation and right-click Save to Clippings — the text is kept as-is along with where it came from: connector, session, which turn, when it was said, who said it, the working folder and the device. Without a selection, right-click Flag Here to mark that turn with an orange bar. The Clippings app (a tile in Apps) groups them by session, with search, a flags-only view and notes; Go to Source opens the session, scrolls there and highlights the words; Copy as Quote includes the source so it’s never orphaned; Insert into Input feeds it back to an agent (conclusions it compacted away or you forgot). Clippings sync across your devices, in both terminal-style and Claude App style conversations."],
        ["「Agent 扩展」（「App」里一格）：这台电脑上 Claude Code、pi、Codex 各自装了什么，一页看全——钩子（哪个事件、匹配什么、跑什么命令、来自用户设置还是哪个插件）、MCP 服务器（「检查连接」看连不连得上）、插件（直接开关）、技能、子 Agent、斜杠命令；pi 的包、扩展、技能、提示词模板；Codex 的插件和 MCP 服务器。「停用所有钩子」一个开关；别的点一下在编辑器里打开它所在的文件、跳到那一行。环境变量、请求头只写有几个，不显示值。", "Agent Extensions (a tile in Apps): everything Claude Code, pi and Codex have installed on this computer on one page — hooks (event, matcher, command, and whether they come from your settings or a plugin), MCP servers (Check Connections tests them), plugins (toggle them directly), skills, subagents and slash commands; pi’s packages, extensions, skills and prompt templates; Codex’s plugins and MCP servers. One switch disables all hooks; anything else opens in the editor at its line in its own file. Environment variables and headers show only a count, never their values."],
        ["「设备」改成一棵分叉的树：中间是你的账户（头像），手机、平板、网页从上面分出去，电脑从下面分出去；设备之间谁能用谁画成另一种线——绿色实线是正在用，虚线是允许过、现在没连着，指着一台只亮它的那几条。每台名字下面写型号和系统（「MacBook Air · macOS 27」「OptiPlex 7090 · Ubuntu 24.04」），几台 Mac 一眼分得出。同 Finder：点一下选中（右边一栏是它的详细信息、谁能用它、它能用哪几台；这台 Mac 的开关、确认方式也在这里），连按两下连它（Linux、Windows：远程桌面；另一台 Mac：新窗口），右键是它能做的事。", "Devices is now a forked tree: your account (avatar) in the middle, phones, tablets and browsers branching up, computers branching down. Which device can use which is drawn as a second kind of line — solid green while in use, dashed when allowed but not connected — and pointing at a device highlights just its lines. Each device shows its model and system under its name (“MacBook Air · macOS 27”, “OptiPlex 7090 · Ubuntu 24.04”), so several Macs are easy to tell apart. Click one to see, in a panel on the right, its details, which devices can use it (how connections are approved, when each was allowed, last connection) and which devices it can use; this Mac’s switch, approval method and allowed-device removal are there too."],
        ["用另一台 Mac：在「设备」里点一台在线的 Mac「在新窗口中打开」（或命令面板里「连接到另一台设备…」），开一个连着它的 App 窗口——终端、文件、会话都在那台 Mac 上，窗口、菜单、剪贴板、通知、内置浏览器、设置用这台的。标题栏左边写着连的是哪台（点开：在「设备」中显示、连接到另一台设备、断开连接）；一台 Mac 只开一个窗口，关窗口就断开，那台 Mac 上的标签页下次打开还在。以前是在内置浏览器里开一页网页版。需要新版 App（⚙ 菜单里「重启以更新」）。", "Use another Mac: in Devices, click an online Mac and choose Open in New Window (or Connect to Another Device… in the Command Palette) to open an app window connected to it — terminals, files and sessions run on that Mac, while windows, menus, clipboard, notifications, the built-in browser and settings stay on this one. The left of the title bar shows which Mac it is (click for Show in Devices, Connect to Another Device and Disconnect). Each Mac gets one window; closing it disconnects, and its tabs come back next time. Previously this opened the web version in the built-in browser. Requires the new app version (Restart to Update in the ⚙ menu)."],
        ["其他设备连接这台 Mac 时怎么确认（设置 › 通用 › 其他设备连接时，或「设备」里这台 Mac 的卡片）：首次连接时确认（默认）、每次连接都确认、首次连接时确认并输入验证码、直接允许（登录同一个 GitHub 账号的设备）。每台设备用自己不可导出的密钥识别，只知道设备号无法冒充；允许过的设备列出允许时间、上次连接和大致位置，可以移除。确认是一个小窗口，写着是哪台设备、在哪里、允许后能做什么，不再卡住整个 App。", "Choose how other devices connect to this Mac (Settings › General › When Another Device Connects, or this Mac’s card in Devices): ask the first time (default), ask every time, ask and enter a code the first time, or allow devices on the same GitHub account without asking. Each device is identified by its own non-exportable key, so knowing a device ID isn’t enough to impersonate it; allowed devices are listed with when they were allowed, last connected and approximate location, and can be removed. The prompt is a small window that says which device, where it is and what it can do, and no longer blocks the whole app."],
        ["Teyvat 的会话有了自己的样子（视图预设「Teyvat 原样」）：输入框下面是它的状态栏（Working… / Waiting… / Hibernating… / Paused，写着用时、token、正在读写什么、后台命令），没有 Worked for；右侧栏是它的状态、意图（它的 intentions）、转到后台的命令（在跑的走时间，点开看命令和输出）；··· 里只有它用得上的几项。", "Teyvat sessions have their own look (view preset Teyvat Original): below the input is its status bar (Working… / Waiting… / Hibernating… / Paused with elapsed time, tokens, what it’s reading or writing and background commands), with no Worked for line; the secondary side bar shows its state, intentions and background commands (running ones count up; click one to see the command and output); the ··· menu only has the items that apply."],
        ["Teyvat 连接器：主侧栏「Teyvat」列出这台电脑上的 Teyvat agent，写着它在哪儿跑（前台 / 后台）、在做什么（工作中、等待中、休眠中、已暂停）。打开看它的记录（每次启动一份，往上翻接着读更早的），它的工具和通知照它自己的画法画：Execute 的标题和结果、转到后台的命令和跑完的 Result、Wait 等了多久、休眠的说明、Agent 之间的消息、Life Restarted、系统提示。后台运行的直接对话（经它自己的后台命令通道，Esc 打断）；没在运行的先在后台启动；在终端里运行的只能看。不改 Teyvat 自己的任何文件。", "Teyvat connector: the \"Teyvat\" group in the Primary Side Bar lists the Teyvat agents on this computer with where each runs (foreground or background) and what it is doing (working, waiting, hibernating, paused). Open one to read its transcripts (one per start; scroll up for earlier ones), with its tools and notices drawn the way Teyvat draws them: Execute titles and results, background commands and their Result when done, how long a Wait lasted, hibernation notes, messages between agents, Life Restarted and system notices. Talk to agents running in the background directly (through their own background command channel; Esc interrupts); agents that are not running are started in the background first; agents running in a terminal are read-only. Teyvat's own files are never changed."],
      ],
      improved: [
        ["Claude App 风格：左边「更多」里有了 App 的入口——访达、终端、浏览器、设备、服务状态、活动监视器（同 VS Code 风格活动栏上的「App」那一块）。", "Claude App style: More in the sidebar now has entries for the apps — Finder, Terminal, Browser, Devices, Service Status and Activity Monitor (the same as Apps in the VS Code style’s activity bar)."],
        ["Claude Code 会话的目标（/goal）：右侧栏关着时画在输入框上面（◎ Goal: … · active 1d，同 Claude Code），开着时照旧在右侧栏最上面。", "A Claude Code session’s goal (/goal) now shows above the input when the right sidebar is closed (◎ Goal: … · active 1d, as in Claude Code); with the sidebar open it stays at the top of the sidebar."],
        ["设置 › 通用 里「允许过的设备」那一串列表搬到「设备」里（画成图，双方的权限都看得到）；设置里只留开关、连入时怎么确认，和一个「打开「设备」」。", "The list of allowed devices in Settings › General moved to Devices, drawn as a map where both sides’ permissions are visible; Settings keeps only the switch, the approval method and an Open Devices button."],
        ["通行密钥只在真能用的地方出现：登录页的「使用通行密钥登录」、通行密钥页的「添加」，这个浏览器、这台设备用不了时不再显示（以前哪儿都有，点了才说不支持）；App 里改用 Touch ID。「设备」里账户卡片的按钮改成「登录方式…」，打开 设置 › 账号。", "Passkeys only show up where they work: Sign in with a passkey on the sign-in page and Add on the passkeys page are hidden when this browser or device can’t use passkeys (they used to appear everywhere and fail on click); the app uses Touch ID instead. The account card in Devices now says Sign-In Methods… and opens Settings › Account."],
        ["更新按改了什么来：每一版写着改的是 App 本身，还是只是它带的小工具、界面。只改了后两样的不再提示「重启以更新」，退出 App 时自动换上（下次打开就是新的）；改了 App 本身的才提示，点一下由 App 自己换好再打开。需要这一版之后的 App。", "Updates now depend on what changed: each release records whether the app itself changed or only its bundled helpers or interface. The latter no longer ask you to Restart to Update — they’re swapped in when you quit; only real app changes prompt, and one click lets the app swap itself and reopen. Requires the app version after this one."],
        ["除了 Claude App 风格，底部面板不再有了：标题栏右上角原来的面板开关、⌘J、菜单里的「面板」都改成开关状态栏（默认显示）；新终端、原来面板里的终端都是标签页（里面还在跑的照常）。", "Except in the Claude App style, the bottom panel is gone: the panel toggle at the top right, ⌘J and Panel in the menus now toggle the status bar (shown by default); new terminals and the ones that were in the panel open as tabs (anything running in them keeps running)."],
        ["Teyvat 的记录：Execute 的输出和文件改动默认只留一行结果（done in 0.3s · 50 lines，点开看）；转到后台的命令跑着时写 Running 和时间，跑完的结果接回原来那一条；Wait 写等多久、是否在等你、醒来后要做什么，结束时写被什么叫醒；休眠时写的说明整段显示，醒来时写睡了多久、被什么叫醒；别的 Agent 发来的消息写上群名和 @；只读了一个文件时照常单独一条。", "Teyvat transcripts: Execute output and file changes show a one-line result by default (done in 0.3s · 50 lines; click to see more); background commands show Running with the elapsed time and their result is attached to the original Execute; Wait shows how long, whether it’s waiting for you and what to do after waking, and what woke it; the hibernate message is shown in full, with how long it slept and what woke it; messages from other agents show the room and @mentions; a single file read is shown on its own."],
        ["pi 用它自己的标志（不再是圆周率的 π）；Teyvat 暂用提瓦特星球的图。", "pi now uses its own logo instead of the π symbol; Teyvat uses a picture of the planet for now."],
        ["「连接到另一台设备」不再单列在 ⚙ 菜单里：从「设备」开始（点一台在线的设备），命令面板里也有。", "Connect to Another Device is no longer a separate item in the ⚙ menu: start from Devices (click an online device), or use the Command Palette."],
      ],
      fixed: [
        ["每次 App 更新后都要重新允许访问文件夹：Apple 的开发证书被吊销以后，新版都是临时签名，macOS 每一版都当成一个新 App。现在用一张固定的签名证书签（只在这台 Mac 上、不会被吊销），换上这一版（302）时会最后问一次，之后更新不再问。", "After every app update you had to allow folder access again: once Apple revoked the development certificate, new builds were ad-hoc signed and macOS treated each one as a new app. Builds are now signed with one fixed certificate that can’t be revoked; installing this build (302) asks one last time, and later updates won’t."],
        ["「打开方式」里一长串旧版本的 Vibing Studio：换下来的旧版、下好待换的新版不再登记成能打开文件的 App；旧版只留最近一份（回退用），更早的和多余的安装包挪进废纸篓。", "Open With listed a long run of old Vibing Studio copies. Replaced and downloaded-but-not-installed copies are no longer registered as apps; only the most recent previous version is kept (for rollback), and older copies and extra installers go to the Trash."],
        ["「设备」里点一下电脑就直接进了远程桌面：现在点一下只是选中，连按两下才连；选中的那台是淡淡的一块底，「这台设备」的图标不再是蓝色。", "Clicking a computer in Devices jumped straight into Remote Desktop. A click now only selects it and a double-click connects; the selection is a subtle background, and This Device’s icon is no longer blue."],
        ["连 Linux 的远程桌面要你填用户名、密码：「设备」里的这台照已经连上过的连接连（用户名、钥匙串里的密码），不再出表；实在要密码时只问密码。输错一次密码后「连接」按钮变灰、点不了的问题也修好了。", "Connecting to a Linux desktop asked for a user name and password. The computer in Devices now reuses a connection that already works (its user name and the password in your Keychain), so there’s no form; when a password really is needed, only the password is asked. The Connect button no longer stays greyed out after a wrong password."],
        ["去掉了远程桌面、设置、Agent 扩展、摘录本、活动监视器里的大段说明文字。", "Removed the long explanatory text from Remote Desktop, Settings, Agent Extensions, Clippings and Activity Monitor."],
        ["Claude App 风格的对话里选不了字（回答里的字拷贝不了）：现在能选、能拷贝、能右键收藏。", "Text in Claude App style conversations couldn’t be selected (you couldn’t copy from replies); it can now be selected, copied and saved from the right-click menu."],
        ["点「重启以更新」时网站上已经发了更新的一版（连着发了几版、App 一小时才看一次）：以前换上的是早先下好的那版，重开以后又让你点一次；现在先下好最新的（状态栏写「正在下载最新的 App，下好就重启」）再重启，点一次就是最新的。", "If a newer build had been published by the time you clicked Restart to Update (several releases in a row; the app checks hourly), you got the older build that was already downloaded and were asked to restart again. It now downloads the newest one first (the status bar says “Downloading the latest app; restarts when it’s done”), so one click gets you the latest."],
        ["「重启以更新」要点两次才重启（退出时系统问「要终止正在运行的进程吗」，常常没看见）：现在没有会话在工作时点一下就重启；有的话页面里问一次——现在重启、等它们停下来自动重启、取消。需要这一版之后的 App。", "Restart to Update took two clicks (the system’s “terminate running processes?” prompt on quit was easy to miss). It now restarts on one click when no session is working; otherwise it asks once in the page — restart now, restart automatically when they stop, or cancel. Requires the app version after this one."],
        ["图形界面（GUI）的输入框里拖进截图（截屏后右下角那张缩略图）只插了一个临时文件的路径：现在同 TUI，变成附图。", "Dragging a screenshot (the thumbnail after taking one) into the GUI input only inserted a temporary file path; like the TUI, it now becomes an attached image."],
        ["用一台 Linux 电脑时开着两个连它的窗口，关掉一个，另一个里的终端就不再出字：现在这台设备连着它的窗口都关了才收拾（那台 Linux 上的 Vibing Studio 重新打开后生效）。", "With two windows connected to a Linux computer, closing one stopped output in the other’s terminals; now cleanup waits until all of this device’s windows are closed (takes effect after Vibing Studio on that Linux computer restarts)."],
        ["给没在运行的 Teyvat agent 发消息时，它先收到一条「[系统] 用户回来了」、自己打招呼、跑一圈巡检，你的话才排在后面（消息顺序看着很乱）：现在照 Teyvat 自己的 attach 协议在后台启动它（先写 attached-back 标记、--silent），不往它的对话里塞任何东西，它第一句看到的就是你的话。", "Messaging a Teyvat agent that wasn’t running made it receive “[System] The user is back” first, greet you and run a check-in before your message (so the order looked jumbled). It is now started in the background with Teyvat’s own attach protocol (attached-back marker, --silent), so nothing is injected and the first thing it sees is your message."],
        ["Teyvat 的会话里，agent 之间发的消息（发出的和收到的）是一行行原样的文字，还带行号——表格、粗体、标题都漏成 | ** ##：现在按 Markdown 画（表格、粗体、代码），收到的去掉开头重复的「[interrupt] 时间 名字:」，默认整段显示。", "In Teyvat sessions, messages between agents (sent and received) showed as raw numbered lines with tables, bold and headings leaking as | ** ##. They now render as Markdown (tables, bold, code); received ones drop the repeated “[interrupt] time name:” prefix and show in full by default."],
        ["重开 App 后恢复出来的 Teyvat 标签页一直写「这个 Agent 还没有记录」：标签页比连接器先起来时，扫到记录后现在会读进来。", "Teyvat tabs restored after reopening the app could stay at “This agent has no records yet”; when the tab comes up before the connector, the records are now loaded once they are found."],
        ["整台电脑变卡：Agent 每更新一次（转圈的字、用时）都把整个窗口（侧栏、面板、标题栏）重画一遍，开着很长的会话时一次三百多毫秒、一秒一两次。现在只在真的变了时重画，只变了状态栏的只重画那一行。", "The whole computer slowed down: every agent update (spinner text, elapsed time) re-rendered the entire window (side bar, panel, title bar) — over 300 ms each, once or twice a second with a long session open. Now it re-renders only when something actually changed, and only the status bar line when that’s all that changed."],
        ["连着另一台设备的窗口，标题栏左边写的是「Mac」，几台都一样分不出来：现在写那台设备在「设备」里的名字（Linux 的也是）。", "Windows connected to another device said just “Mac” at the left of the title bar, so several looked the same; they now show that device’s name from Devices (Linux too)."],
        ["更新到 App 296 后被 macOS 当成恶意软件移到废纸篓：签名用的开发者证书被 Apple 吊销了。现在的版本改用 ad-hoc 签名，照常打开、自动更新（之前在系统设置里给过的屏幕录制、辅助功能等权限需要重新给一次）；发布前、放进「待更新」前、换上新版前都会先查签名，证书被吊销的版本不会再发出去，也不会换上。", "After updating to App build 296, macOS moved the app to the Trash as malware because the developer certificate used to sign it had been revoked by Apple. The app is now ad-hoc signed and opens and updates normally (permissions such as Screen Recording or Accessibility need to be granted again); signatures are checked before releasing, before staging an update and before swapping it in, so a build with a revoked certificate is never published or installed."],
        ["pi、Teyvat 会话里文件改动的行号显示成 undefined：现在用 pi 自己的 diff，带行号和上下文。", "Line numbers in pi and Teyvat file changes showed as undefined; they now come from pi’s own diff, with line numbers and context."],
        ["Teyvat 里你发的消息后面多了一个时刻（它给模型看的 [2026-10-06 23:13:41.729]）：不再显示，时间在右边的时间戳里。", "Your messages in Teyvat ended with a timestamp meant for the model ([2026-10-06 23:13:41.729]); it’s no longer shown, and the time is in the timestamp column."],
        ["别的 Agent 发来的消息（➤）后面的时间显示成很长的小时数：现在是几点几分几秒。", "The time after messages from other agents (➤) showed as a huge number of hours; it now shows the time of day."],
        ["同一台设备开着几页（两个浏览器标签页）连同一台 Mac 时，第二页一直等不到回复：中转现在发给这台设备的每一页。", "With two pages of the same device (two browser tabs) connected to the same Mac, the second page never got replies; the relay now delivers to every page of that device."],
      ],
    } },
    { date: "2026-10-08", ver: "0.2.1.433", items: {
      new: [
        ["设置里有了「关于」（⚙ 菜单、App 菜单里的「关于 Vibing Studio」也打开它）：版本号、发布时间；App 的版本、构建号、芯片和系统；界面从哪里读取；更新情况（已是最新、有新版本、正在下载、已下载待重启、上次检查失败的原因）和对应的按钮；更新内容、服务状态。", "Settings now has About (also opened by About Vibing Studio in the ⚙ menu and the App menu): the version and release time; the App’s version, build, chip and macOS; where the interface is loaded from; update status (up to date, update available, downloading, ready to restart, or why the last check failed) with the matching button; plus What’s New and Service Status."],
        ["会话详情：会话列表、标签页上右键「详情」，或在辅助侧栏 ··· 里勾上「详情」——名字、ID、目录、分支、创建、最近活动、状态、权限模式、Claude Code 版本；工作时长、提问、回复、压缩次数；Token（输入、输出、思考、缓存读取、缓存写入，按模型分）；子 Agent 的数量和 Token；工具调用次数；记录文件。", "Session details: right-click a session or its tab and choose Details, or turn on Details in the secondary side bar’s ··· menu, to see the name, ID, folder, branch, creation and last activity, status, permission mode and Claude Code version; working time, prompts, responses and compactions; tokens (input, output, thinking, cache read and write, by model); subagents and their tokens; tool calls; and the transcript file."],
        ["标签页时间（beta）：详情里写这个标签页什么时候打开、开了多久，其中在前台、可见但未聚焦、后台工作、休眠各多久，Agent 工作了多久；同一个会话在 Vibing Studio 里的累计（这台设备和所有设备，跟着账户同步）。", "Tab time (beta): Details shows when the tab was opened and how long it has been open, split into in front, visible but not focused, working in the background and idle, plus how long the agent worked; and the session’s totals in Vibing Studio on this device and across devices, synced with your account."],
      ],
      improved: [
        ["一问结尾那一行同 Claude Code 2.1.281：结束时还有后台 Agent 在跑，写「✻ Waiting for 2 background agents to finish」，跑完了回到「✻ Baked for 3m 15s」；还在跑的命令写在后面（· 1 shell still running）；还有 token 预算、/focus 藏起来的消息数；用时的写法、done 后面的时间（一周内写星期几，更早的写日期）也同它。", "The line at the end of each turn now matches Claude Code 2.1.281: “✻ Waiting for 2 background agents to finish” while background agents are still running, back to “✻ Baked for 3m 15s” once they finish; running shells (“· 1 shell still running”), the token budget and messages hidden by /focus; the duration format and the time after “done” (weekday within a week, date before that) match too."],
        ["Claude Code 的提示照它画：警告（黄）、通知（灰）；stop hook 出错或拦下时的「Ran 2 stop hooks」（点开看跑了哪几条）；换了模型、放行了命令、后台 Agent 全部停止；定时任务到点的那一行。", "Claude Code notices are drawn as it does: warnings in yellow, notices in gray; “Ran 2 stop hooks” when a stop hook fails or blocks (click to see which ran); model fallback, allowed commands, all background agents stopped; and the line when a scheduled task fires."],
        ["服务状态改成 status.claude.com 的样子：整条的状态横幅；每个服务 90 根细条（过去 24 小时或 30 天）和可用率；按日期列出过往事件。", "Service Status now follows status.claude.com: a solid status banner, 90 thin bars per service over the past 24 hours or 30 days with uptime, and past incidents by date."],
        ["粘贴大段文字同 Claude Code 2.1.281：超过 800 字或 2 行收成「[Pasted text #N +M lines]」，输入框超过 1 万字时中间收成「[...Truncated text #N +M lines...]」；排着、没送到的消息也画成这个样子，「编辑」放回输入框时还是收着的。", "Pasting large text now follows Claude Code 2.1.281: more than 800 characters or 2 lines becomes “[Pasted text #N +M lines]”, and input over 10,000 characters is collapsed in the middle; queued and unsent messages show the collapsed form, and Edit puts it back collapsed."],
        ["侧栏里的「终端」改名「独立终端」，没有的时候不显示；新建在 Agents 的 ··· 菜单里。", "The Terminals section in the sidebar is now Standalone Terminals and only appears when there are some; create one from the Agents ··· menu."],
        ["显示语言里的「跟随系统」两种语言都写（跟随系统 (Follow System)），语言认错时也找得到。", "Follow System in the display language setting is shown in both languages, so you can find it even if the wrong language is showing."],
      ],
      fixed: [
        ["别的 Mac 上一直停在几天前的界面，也没有更新提示：App 从本机文件夹读界面时，那一份比网站上的旧就改用网站上的（新版 App 自动换；设置 › 关于 里也能手动换）；「检查更新」不再拿网站上的版本号说本机这份已是最新。", "Other Macs could stay on an interface several days old with no update prompt: when the App loads the interface from a local folder that is older than the website’s, it now uses the website’s (automatically in the new App, or from Settings › About); Check for Updates no longer reports a stale local copy as up to date using the website’s version number."],
        ["后台 Agent 跑完、它接着回答完以后，输入框下面那一行还是更早那一问的「✻ … for …」：现在是最后这一轮的。", "After a background agent finished and Claude answered, the line under the input still showed an earlier turn’s “✻ … for …”; it now shows the latest turn."],
        ["粘贴几 MB 的文字以后发不出去（「spawn: Argument list too long」），界面还会卡住：大的消息改为写进文件再送，排着的那一行只画前几行。", "Sending a message with several megabytes of pasted text failed with “spawn: Argument list too long” and could freeze the app; large messages are now passed through a file, and pending rows draw only the first lines."],
      ],
    } },
    { date: "2026-10-08", ver: "0.2.1.430", items: {
      improved: [
        ["没送到的消息留在你发出它时的位置（之后从别处说的话排在它下面），不再挂在最下面、看着像后来才说的；最下面另有一行「n 条消息未送达 · 查看」，点了跳过去。", "An undelivered message now stays where you sent it, with anything said later below it, instead of hanging at the bottom as if it came last; a line at the bottom says how many messages were not sent, and Show jumps to them."],
        ["重试以后才送到的消息，在它那一问下面写「16:33 写 · 16:40 送达」。", "A message delivered only after a retry shows when it was written and when it was delivered."],
        ["取消一条没送到的消息后，下面留 10 秒「已取消 · 撤销」。", "After cancelling an undelivered message, Undo stays available for 10 seconds."],
        ["「服务状态」多了「Claude Code 送达」：每一次往会话里送话走的哪条路、成没成、为什么没成，都有记录。", "Service Status now includes Claude Code Delivery: every message sent to a session is recorded with the route it took, whether it arrived and why not."],
      ],
    } },
    { date: "2026-10-08", ver: "0.2.1.429", items: {
      improved: [
        ["名字相同的 Claude Code 会话，名字后面淡淡地写上它的短 ID（同 `claude attach` 用的那 8 位）：左边的列表、标签页、Agent 访达、Claude App 样式的侧栏和标题、弹出的窗口都一样；名字不重复的不加。", "Claude Code sessions that share a name now show their short ID (the 8 characters `claude attach` uses) dimmed after the name in the sidebar, tabs, Agent Finder, the Claude App style sidebar and title, and pop-out windows; unique names are unchanged."],
        ["「未发送」的每一句都有自己的「重试 · 编辑 · 取消」（只对这一句），下面写着这一句失败了几次、手动重试了几次、什么时候发出、最近一次是什么时候。", "Each unsent message has its own Retry, Edit and Cancel (for that message only), with how many times it failed, how many times you retried it, when it was first sent and when it was last tried."],
      ],
      fixed: [
        ["关掉 iTerm 以后消息送不到：会话原来开在 iTerm 里、进程跟着没了，或者 Claude Code 的后台服务跟着退了，现在会在后台把这个会话重新跑起来再送，不再依赖 iTerm；会话正在起来时等它好了再送。", "Messages no longer fail after iTerm is closed: if the session’s process or Claude Code’s background service went away with it, the session is resumed in the background and the message is delivered; while a session is starting, sending waits for it."],
        ["「未发送」的一句点「重试」以后第一行是空的：送出去和画出来都去掉前后的空行。", "After Retry, an unsent message showed an empty first line; leading and trailing blank lines are now dropped when sending and displaying."],
        ["「子 Agent」里同一个分出去的 agent 一层套一层画了好几层：它的记录开头抄着开它的那一下调用，被当成它自己又开了一个。现在只画一行；进它的标签页，第一问就是交给它的那段话。", "A forked sub-agent was drawn nested inside itself several levels deep, because its transcript begins with the call that spawned it. It now shows as one row, and its tab starts with the task it was given."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.428", items: {
      new: [
        ["新增「服务状态」App：翻译、同步、远程 Mac 中转、登录、更新检查等服务过去 24 小时、30 天的状态和出过的问题，以及每一次调用的时间、用时、结果和出错原因（翻译的记录包括所有设备）。", "New Service Status app: the last 24 hours and 30 days of translation, sync, remote Mac relay, sign-in, update checks and other services, with incidents and the time, duration, result and error of every call (translation history covers all your devices)."],
      ],
      improved: [
        ["「设备」重做：每台机器只出现一次（同一台机器上不同版本的 App、页面按硬件编号并成一台），以前版本留下的「Mac · App」「iPhone · Safari」这类旧记录不再列出；名字用设备自己的名字，型号写「关于本机」里的那个（「MacBook Air (M2, 2022)」）。", "Devices rebuilt: each machine appears once (different app versions and pages on the same machine are merged by hardware ID), old entries such as “Mac · App” or “iPhone · Safari” left by earlier versions are gone, and each device shows its own name and the model from About This Mac (“MacBook Air (M2, 2022)”)."],
        ["点一台设备：型号、系统、Vibing Studio 版本、首次登录、上次在线、设备 ID（可拷贝）；另一台在线的 Mac 能「在这里使用」，这台 Mac 能开关「允许其他设备使用这台 Mac」、看谁在用、撤销允许过的设备，其他设备能从账户中移除。点账户：通行密钥、退出登录。", "Click a device to see its model, system, Vibing Studio version, first sign-in, last seen and device ID (copyable); use another online Mac here, turn sharing of this Mac on or off, see who is using it and revoke allowed devices, or remove other devices from your account. Click the account for passkeys and sign-out."],
        ["翻译不再一卡就是一分钟：几个 Agent 一起跑时，翻译请求合成一批发；被限流时只等服务器说的那几秒，不再整页停一分钟。", "Translation no longer stalls for a minute: requests from several agents are batched, and when rate-limited it waits only as long as the server asks instead of pausing everything for a minute."],
      ],
      fixed: [
        ["Claude Code 里用 `!` 跑的命令，跑完以后下面又多出一行同样的命令、过 30 秒还被标成「未发送」：现在跑完只剩命令和输出；排着队的几条里有 `!` 命令时一条一条发，不再和别的话拼成一条。", "Commands run with `!` in Claude Code no longer leave a duplicate line under their output that turns into “Not sent” after 30 seconds; queued `!` commands are sent one at a time instead of being merged with other messages."],
        ["「未发送」那一行除了「重试」还有「编辑」：把那条消息（连同图片）放回输入框接着改。", "The “Not sent” line now offers Edit as well as Retry, putting the message (with its images) back in the input box."],
        ["对话最上面，吸顶的那一行和紧挨着的第一条消息重复：吸顶行该藏的时候没藏住，现在只在那条消息滚出视野以后才出现。", "At the top of a conversation the sticky line duplicated the first message right below it because hiding it had no effect; it now appears only after that message scrolls out of view."],
        ["`!` 命令里粘贴的图片路径不再被包上反引号（shell 会把它当成命令执行）。", "Image paths pasted into `!` commands are no longer wrapped in backticks, which the shell would run as a command."],
        ["「设备」里的连线穿过图标和名字、和设备对不齐、窗口大小变了也不跟着重画：连线现在走在两排之间，窗口一变就按实际位置重画，窗口窄时整张图按比例缩小。标签页上的图标改成「设备」的图标，去掉了标题下面的说明。", "Lines in Devices crossed icons and names, didn’t line up with the devices and didn’t follow window resizes: they now run between the rows and are redrawn whenever the window changes, and the whole diagram scales down in narrow windows. The tab shows the Devices icon, and the line under the title is gone."],
        ["设备改用自己的名字以后，以前在 App 里跑过的 Agent 会被当成在 Cloud 上：现在按设备类型判断。", "After devices switched to their own names, agents that last ran in the app could be treated as living in the cloud; this is now decided by device type."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.427", items: {
      improved: [
        ["版本号一律四段（x.y.z.构建号，如 0.2.1.427）：界面、App、Linux 版、GitHub 发行版都写同一个号，更新内容里以前的版本也改成四段。", "Version numbers now always have four parts (x.y.z.build, e.g. 0.2.1.427): the interface, the app, the Linux build and GitHub releases all show the same number, and earlier entries in What's New use four parts too."],
        ["设备名称不能再改，由设备自己认出来：电脑用系统设置里的名字（「工作室的 MacBook Air」），另外写精确的型号（「MacBook Air · Apple M2 · Mac14,2」、Linux 写厂商和机型），方便分清是哪一台；iPhone、iPad 的 App 下一版起写「iPhone 15 Pro」这样的型号。", "Device names are no longer editable; each device identifies itself. Computers use the name from System Settings (“Studio MacBook Air”) plus the precise model (“MacBook Air · Apple M2 · Mac14,2”, or vendor and model on Linux) so you can tell them apart. The next iPhone and iPad app will report models like “iPhone 15 Pro”."],
        ["更新只出一项：App 有新版时 ⚙ 菜单里只写「重启以更新（v…）」（重启时界面一起换上），不再同时出「重新载入以更新」；「检查更新…」也查 App 本身，有就当场下载，下好了问要不要重启，查不到写清原因。", "Only one update item appears: when the app has an update, the ⚙ menu shows just “Restart to Update (v…)” (the interface updates with it) instead of also showing “Reload to Update”. Check for Updates now also checks the app itself, downloads it, offers to restart, and explains when a check fails."],
      ],
      fixed: [
        ["问答面板（Claude Code 问你问题时）的 ↑↓：中文输入法开着时方向键被当成在选字、整个丢掉；焦点不在输入框（刚弹出来、点过别处）时按键也没反应。现在都能用，回车选定、数字直接选。", "Question panel arrow keys work again: with a Chinese input method on, arrow keys were treated as input-method keys and ignored, and nothing happened when focus wasn't in the input box (right after the panel appeared or after clicking elsewhere). Return chooses and number keys pick directly."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.426", items: {
      new: [
        ["连接器新增 pi（第一个第三方扩展，在「设置 › 连接器」的「扩展」里）：这台电脑上 pi 的会话出现在左边会话树和 Agent Finder 里，打开能看到对话（工具调用、思考、压缩、分支只画当前那一支），能接着说、开新会话、Esc 打断。", "New connector: pi, the first third-party extension (Settings › Connectors › Extensions). pi sessions on this computer appear in the session tree and Agent Finder; open one to see the conversation (tool calls, thinking, compaction, and only the current branch), continue it, start new sessions, and press Esc to interrupt."],
        ["可选的程序坞：设置 › 布局 › App 启动器 选「程序坞」，窗口最下面出一排 App（访达、终端、浏览器、设备），平时藏着，鼠标移到窗口底边时升起来；开着的 App 下面有小点。选它时活动栏上不再放 App 按钮。", "Optional Dock: choose Dock under Settings › Layout › App Launcher to get a row of apps (Finder, Terminal, Browser, Devices) at the bottom of the window. It stays hidden until you move the pointer to the bottom edge, and running apps show a dot. The Apps button leaves the activity bar while the Dock is on."],
        ["登录支持通行密钥（Touch ID、Face ID、手机、安全密钥）：登录页多了「使用通行密钥登录」，App 在浏览器里打开的登录页也有；在「设置 › 账户 › 通行密钥」（或账户菜单）里打开浏览器添加、改名、删除。", "Sign in with a passkey (Touch ID, Face ID, your phone or a security key): the sign-in page, including the one the app opens in your browser, now has “Sign in with a passkey”. Add, rename and remove passkeys from Settings › Account › Passkeys or the account menu, which opens your browser."],
      ],
      improved: [
        ["终端快了五六倍：一大段输出（cat 一个 50 MB 的文件）从 6 秒多降到 1 秒以内，带颜色的输出同样快了很多；打字的回显照样即时。读伪终端改成一个专门的线程一直读、攒一小会儿一起交给页面（以前每读 1 KB 左右就要排一次队）。需要 App 0.2.1.426。", "Terminals are five to six times faster: printing a 50 MB file now takes under a second instead of over six, colored output is much faster too, and typing still echoes instantly. A dedicated thread now reads the terminal continuously and hands output to the page in batches (previously every read of about 1 KB queued a separate task). Requires app 0.2.1.426."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.425", items: {
      improved: [
        ["Linux 版登录交给系统的默认浏览器（同 macOS 版）：用浏览器里已经登录着的 GitHub，通行密钥、两步验证都在浏览器里完成，登好了自动回到 App。以前在 App 窗口里打开 GitHub 的登录页，输了密码也没反应。", "The Linux app now signs in through your default browser, like the Mac app: it uses the GitHub session already in your browser (passkeys and two-factor happen there) and returns to the app when done. Previously GitHub's sign-in page opened inside the app window and submitting the password did nothing."],
        ["Linux 版的窗口用系统自己的标题栏（GNOME、KDE 的按钮和拖动），不再自己画左上角那三个圆按钮。", "The Linux app's window uses the system title bar (GNOME or KDE buttons and dragging) instead of drawing its own three round buttons in the corner."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.424", items: {
      improved: [
        ["版本号统一成一套：App、界面、GitHub 上的发行版用同一个号；以前 App 和界面各写各的，看着像倒退。", "One version number for everything: the app, the interface and GitHub releases share the same number. Previously the app and the interface were numbered separately, which looked like a downgrade."],
        ["有新版本时照旧在 ⚙ 菜单最下面写「重新载入以更新（v…）」/「重启以更新 App（v…）」，⚙ 上有蓝点；写的总是最新的那一版（以前停在第一次发现的那一版）。标题栏不再放按钮。", "Updates still appear at the bottom of the ⚙ menu (“Reload to Update (v…)” / “Restart to Update App (v…)”) with a blue dot on ⚙, and the version shown is always the newest one. The title-bar button is gone."],
      ],
      fixed: [
        ["只发图片、没有字的一句：发出去以后还一直挂在最下面当成排着的，30 秒后又报「Claude Code 没有收到」（其实收到了，再点重试就会重复发）。", "Messages with only images no longer stay at the bottom as queued after being delivered, and no longer report “Claude Code didn't receive it” after 30 seconds (retrying would have sent them twice)."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.423", items: {
      new: [
        ["子 Agent 再开的子 Agent 挂在它下面一层（再往下也一样）：右侧栏里一眼看出谁开了谁，点一行打开它自己的记录；前台跑着、还没交回结果的子 Agent 也认得出来、点得进去。进到下一层的标签页里，最上面那行是「上一级 Agent」。", "Subagents started by a subagent now appear nested under it, at any depth, so the side bar shows who started whom; click a row to open its own transcript. Foreground subagents that are still running can be opened too. In a nested tab, the top row is the parent agent."],
        ["子 Agent 的弹窗在它自己的标签页里也能处理：要权限、它自己的界面那一块原样出现，键盘、鼠标照常；它问你问题，在它的标签页里直接答，经主会话送进去。", "Dialogs from a subagent can be handled in its own tab: permission prompts appear exactly as Claude Code draws them, and questions it asks can be answered right there; answers go through the main session."],
        ["Linux 版：GitHub Release 里有 AppImage 和 deb（x86_64、ARM64）；装好的 Linux 版联网时界面直接用网站上最新的，断网才用自带的那一份。", "Linux builds: AppImage and deb packages (x86_64 and ARM64) are now on the GitHub release. When online, the Linux app uses the latest interface from the website and falls back to its bundled copy offline."],
      ],
      improved: [
        ["问答面板（Claude Code 问你问题时）：直接打字就是在写「Type something」的回答，回车交（输入法选字时的回车不算），输入框里是真的光标；问题很长、选项很多时整块缩到放得下，选项和按键提示一定看得见。", "Question panel: just start typing to answer in “Type something” and press Return to submit (Return while composing with an input method doesn't submit); the input shows a real caret. Long questions shrink to fit, so the options and key hints are always visible."],
        ["Claude Code 自己的面板（/config 这类长单子、权限确认）比窗口高时，只画放得下的那一截，在面板上用滚轮往上翻。", "When Claude Code's own panel (long lists like /config, permission prompts) is taller than the window, only the part that fits is shown; scroll over it to see the rest."],
        ["别的会话在问你时，问题卡片默认不再弹出、不再把窗口叫到前面；标签页图标、状态行最右边的「● N awaiting input · 名字」照常提示（设置里还能打开卡片）。", "Questions from other sessions no longer pop up a card or bring the window to the front by default; the tab icon and “● N awaiting input · name” at the far right of the status row still show it. The card can be turned back on in Settings."],
        ["一轮中间打的 /goal：排着时上面一行是「❯ /goal 条件」，下面「⎿ Goal set: …」，不再只有孤零零一行挂在正在跑的工具下面。", "A /goal typed mid-turn now shows as “❯ /goal condition” with “⎿ Goal set: …” under it while queued, instead of a lone line under the running tools."],
        ["空输入时按 ← 不再展开 agent 列表（用 /agents）。", "Pressing ← in an empty prompt no longer opens the agent list (use /agents)."],
      ],
      fixed: [
        ["选中一大段文字时整片变成浅蓝、看不见字：选中的表格线被挪到了左上角，选区的框跟着从最上面画到最下面。表格、代码框选中后也不再丢边框。", "Selecting a long passage no longer turns the whole view light blue with no visible text. Selected table borders were being moved to the top-left, which stretched the selection from the very top. Tables and code frames keep their borders when selected."],
        ["问题等你超过 10 分钟没答时，问答面板会消失，换成 Claude Code 自己那一块（比窗口高，下面的选项被裁掉、点不到）。", "If a question waited more than 10 minutes, the question panel used to disappear and Claude Code's own panel showed instead, taller than the window, with its options cut off."],
        ["问答时在输入框里打的话被当成回答收下后，还挂在对话最下面，排到它的回复后面。", "Text typed in the prompt while a question was open, and taken as the answer, no longer stays at the bottom of the conversation below the reply."],
        ["「● N awaiting input」有时跑到一行的中间：现在固定在最下面状态行的最右边。", "“● N awaiting input” sometimes landed mid-row; it now sits at the far right of the bottom status row."],
        ["前台跑的子 Agent 跑完了还一直显示「在跑」、拿不到它的记录。", "Foreground subagents no longer stay “running” after they finish, and their transcripts can be opened."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.422", items: {
      new: [
        ["新 App「设备」（参考 AirPort 实用工具）：你的设备画成一张图——最上面是账户，下面是 Mac 和别的设备，在用某台 Mac 的 iPad、iPhone 挂在那台下面；绿点是在线。点一台出它的卡片：另一台在线的 Mac 能「在这里使用」，这台能改名，这台 Mac 能开关「允许其他设备使用」、撤销允许过的设备。", "New Devices app, modeled on AirPort Utility: your devices drawn as a map, with your account at the top and your Macs and other devices below it. An iPad or iPhone using a Mac hangs under that Mac, and a green dot means online. Click a device for its card: use another online Mac from here, rename this device, turn sharing of this Mac on or off, and revoke devices you allowed."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.421", items: {
      new: [
        ["终端像 tmux 一样有名字：新建时先在 Agents 视图的「终端」里输名字（同新建文件夹，回车就开）；关掉标签页它照跑（里面的程序不停），在「终端」里点一下接回来；右键能重命名、结束。标签页的标题就是它的名字，不再是「~ — -zsh」。", "Terminals now have names, like tmux sessions. A new terminal first asks for a name in the Terminals section of the Agents view, the way a new folder does, and opens on Return. Closing its tab leaves it running, programs included; click it under Terminals to reattach, or right-click to rename or end it. The tab title is its name instead of “~ — -zsh”."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.420", items: {
      new: [
        ["Claude Code 会话快到自动压缩时，底部右侧显示「N% until auto-compact」，算法同 Claude Code 2.1.281（离自动压缩的门槛不到 2 万 token 时出现）；它的自动压缩关着时显示红字「Context low」。设置 › 高级 里能关，默认开。", "Claude Code sessions now show “N% until auto-compact” at the bottom right as the context nears auto-compact, computed the way Claude Code 2.1.281 does (it appears within 20k tokens of the threshold). With auto-compact off, a red “Context low” notice appears instead. It can be turned off in Settings › Advanced and is on by default."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.419", items: {
      improved: [
        ["访达的 Agent 那一边，最外层不再把左边一栏的「位置」（Claude Code、Codex）再列一遍：改成「最近」——各连接器的会话按上次活跃排，同访达的「最近使用」；左边一栏最上面多了「最近」。", "On the Agent side of Finder, the top level no longer repeats the sidebar’s Locations (Claude Code, Codex). It is now Recents: sessions from every connector, most recently active first, like Finder’s Recents, with a Recents item at the top of the sidebar."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.418", items: {
      fixed: [
        ["标签页概览里，重开 App 后还没点开过的标签页（历史记录、设置等）不再是黑的一块：先画出来再缩小。", "In the tab overview, tabs not yet opened since launch (History, Settings and so on) are no longer black: they are drawn before being shown."],
        ["标签页概览打开更快：不在眼前的会话不再整段重排来做缩略图，卡片上直接是它最后两问的字。", "The tab overview opens faster: sessions that aren’t on screen are no longer laid out in full for a thumbnail; their card shows the last two exchanges as text."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.417", items: {
      fixed: [
        ["对话里从下往上拖着选字时大片变黑：选区改成同终端的画法（第一行到行尾、中间整行、最后一行到选的地方，空行也算），离得远的那几段选着时也照常画，滚动时跟着重画。", "Dragging a selection upward no longer turns large areas black. Selections are now drawn the way a terminal draws them (first line to its end, whole lines in between including blank ones, last line up to the cursor), distant parts stay rendered while selected, and the highlight follows scrolling."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.416", items: {
      fixed: [
        ["往上翻时最上面那一行（这一段属于哪一问）回到最底下后有时还挂着：现在同 Claude Code——只在往上翻、那一问自己已经翻上去时才有；在最底下、在最顶上都没有，回到底、发出一句都会马上收起。", "The pinned prompt line at the top sometimes stayed after returning to the bottom. It now follows Claude Code: it appears only while scrolled up and only once that prompt itself is out of view, never at the bottom or the very top, and it disappears as soon as you return to the bottom or send a message."],
        ["发出去的消息有时先消失一下再出来（Claude Code 一轮中间读进去、或者从队里拿走时）：现在一直挂着，直到对话里出现那一问。", "Sent messages no longer vanish for a moment before reappearing when Claude Code picks them up from its queue, including mid-turn while a command runs; they stay visible until they appear in the conversation."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.415", items: {
      new: [
        ["Claude Code 会弹面板的斜杠命令（/config、/model、/theme、/help、/permissions、/mcp 等）在这里也能用：它自己的面板原样出现在输入框的位置，用键盘操作，按 Esc 关掉回到输入框。面板在别处打开、还开着的，打开这个会话时也会接上。适用于后台运行的会话。", "Claude Code slash commands that open a panel (/config, /model, /theme, /help, /permissions, /mcp and others) now work here: Claude Code’s own panel appears in place of the input box, works with the keyboard, and Esc closes it. A panel left open elsewhere is picked up when you open the session. Applies to sessions running in the background."],
      ],
      fixed: [
        ["发出斜杠命令后不再闪一下「在想」的转圈。", "Sending a slash command no longer flashes the thinking spinner."],
        ["没登录时对话最上面不再出现「undefinedundefined」。", "“undefinedundefined” no longer appears at the top of a conversation when signed out."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.414", items: {
      improved: [
        ["Codex 会话的右键菜单同 Claude Code 一样：打开位置（拆分视图、终端、Visual Studio Code、访达）、固定、标为未读、重命名、移到分组、归档、删除（会话记录移到废纸篓）；固定的、分组的在 Codex 下面各成一组。", "Codex sessions now have the same context menu as Claude Code: Open in (Split View, Terminal, Visual Studio Code, Finder), Pin, Mark as Unread, Rename, Move to Group, Archive and Delete (the transcript moves to the Trash). Pinned and grouped sessions get their own sections under Codex."],
        ["「App」挪到活动栏上面那一组（连接器下面），点一下打开、再点一下或点别处收起，不再指上去就弹；也能用方向键选。", "Apps moved to the top group of the activity bar, below Connectors. It now opens on click and closes on a second click or a click elsewhere, instead of on hover, and works with the arrow keys."],
        ["访达的图标照 macOS 的访达重画：眼睛短了，侧脸、笑的弧线和它对齐。", "The Finder icon is redrawn after the macOS Finder icon: shorter eyes, with the profile and smile matching it."],
      ],
      fixed: [
        ["Claude Code 的斜杠命令（/rename、/cost、/add-dir 等）结果不显示、下面只有一个空的「⎿」：新版把结果记在 system 消息里，现在照它的样子显示；出错的是红字，没有结果的不再画那一行。", "Results of Claude Code slash commands such as /rename, /cost and /add-dir were missing, leaving an empty “⎿”. Newer versions record them as system messages; they now show the way Claude Code shows them, errors in red, and commands with no output no longer draw that line."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.413", items: {
      improved: [
        ["「文件」视图：看得见的文件夹先把里面读好，点开就是现成的，不再先空一下。", "Files view: visible folders are read ahead, so expanding one shows its contents right away."],
        ["访达的缩略图排队生成（同时最多 4 个，先生成上面的），不再一下子全卡住；深色下白底文稿的缩略图压暗一点，不刺眼。", "Finder thumbnails are generated a few at a time, top first, instead of all at once; white document thumbnails are dimmed in dark mode."],
        ["Markdown 文件的图标换成 Markdown 的标志，图片换成一张相片（以前是一叠相册）。", "Markdown files use the Markdown mark, and images a single photo instead of a stack."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.412", items: {
      improved: [
        ["「App」挪到活动栏最下面（⚙ 下面），指上去从旁边弹出来（同「开始」菜单，按内容的高度）；不再占一整条侧栏。", "Apps moved to the bottom of the activity bar (below ⚙) and open as a pop-up beside it, like a Start menu, sized to its contents instead of a full side bar."],
        ["Agent Finder 和 File Finder 合成一个「访达」：左下角在「文件」「Agent」两边切换，下次从上次那一边打开；图标同标签页上的。", "Agent Finder and File Finder are now one Finder: switch between Files and Agents at the bottom left, and it reopens on the side you used last; its icon matches its tab."],
        ["连接器的图标换成两节链环（以前的插头像充电器）。", "The Connectors icon is now a chain link instead of a plug."],
        ["右侧边栏默认 340 像素宽，不再占半个屏幕；拖过的宽度照旧记住，双击边缘回到默认。", "The secondary side bar now defaults to 340 px instead of half the window; a dragged width is still remembered, and double-clicking the edge restores the default."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.411", items: {
      new: [
        ["App 会自己检查更新（Mac 0.2.1.290 起）：有新版时在后台下好，状态栏出「App 有新版本 · 重启以更新」，点一下换上。别的 Mac 上联网时界面直接用网站上最新的。", "The app checks for updates on its own (Mac 0.2.1.290 and later): a new version downloads in the background and the status bar offers Restart to Update. On other Macs the interface follows the website when online."],
      ],
    } },
    { date: "2026-10-07", ver: "0.2.1.410", items: {
      fixed: [
        ["新装的 Mac 上检测不到 Claude Code（Codex 正常）：Claude Code 装在 ~/.local/bin，安装时只写进了 ~/.zshrc，App 跑命令时读不到。现在跑命令、起会话都会补上 ~/.local/bin 等常见位置。", "Claude Code wasn't detected on a freshly set up Mac while Codex was: Claude Code lives in ~/.local/bin, which its installer adds only in ~/.zshrc. Commands and sessions now also look in ~/.local/bin and other common locations."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.408", items: {
      improved: [
        ["「App」里的图标换成同标签页上的那套细线图标，一行一个，只写名字。", "Apps now use the same line icons as their tabs, one per row with just the name."],
        ["编辑区的终端标签页底色同 TUI 的会话：深色是黑、浅色是白（以前是面板的灰）；终端标签页的图标改成画的。", "Terminal tabs in the editor use the same background as TUI sessions — black in dark, white in light — instead of the panel gray; the terminal tab icon is now drawn."],
      ],
      fixed: [
        ["发给 Claude Code 的消息明明收到了却报「没有收到」，点重试或再发一句就重复发送：它在「送到了」的回话回来之前就写进了会话记录，以前没对上。现在先查记录，见到了就算送到；放回来的那句重发前也会再查一遍。", "Messages to Claude Code were reported as not received even though they arrived, and retrying or sending again duplicated them: Claude Code logged them before confirming. Delivery is now confirmed against the transcript first, and a returned message is checked again before it's resent."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.407", items: {
      new: [
        ["活动栏第五格「App」（连接器下面）：Agent Finder、File Finder、终端、浏览器从这里打开；终端是新开一个 shell 标签页，不进任何 agent。标题栏右上角的浏览器按钮默认不再摆出来（右键可勾回）。", "A fifth activity, Apps (below Connectors), opens Agent Finder, File Finder, Terminal and Browser; Terminal opens a new shell tab without entering any agent. The browser button in the title bar is now hidden by default (re-enable it from the right-click menu)."],
        ["代码文件默认按行滚动，手感同终端里的对话；设置 › 外观 › 代码滚动可改成平滑。标签栏「···」里可显示或隐藏行号，设置会记住。只看和编辑都一样。", "Code files scroll line by line by default, like the chat in the terminal; switch to Smooth in Settings › Appearance › Code Scrolling. Show or hide line numbers from the tab bar’s ··· menu; the choice is remembered. Applies to viewing and editing."],
        ["文件图标换成 VS Code 默认的那套：JS、TS、{ }、# 等各语言约定俗成的彩色图标。", "File icons now use the VS Code default set: the familiar colored JS, TS, { }, # and other language icons."],
      ],
      improved: [
        ["代码预览和编辑快速滚动不再卡顿：编辑器单独排版，每次新画出来的行不再和整页的样式一起重算。", "Fast scrolling in code previews and the editor no longer stutters: the editor is laid out on its own, so newly drawn lines no longer re-run the whole page’s styles."],
        ["终端大量输出时更流畅：输出改用系统自带的解码，主线程省下约四分之一的时间给终端。", "Terminals stay smoother under heavy output: output is decoded with the system’s built-in decoder, freeing about a quarter of the main thread for the terminal."],
        ["连接器：Claude Code、Codex 一组叫「默认」（不折叠），Paimon 在「扩展（内置）」。", "Connectors: Claude Code and Codex are grouped under Default (not collapsible); Paimon is under Extensions (Built-in)."],
      ],
      fixed: [
        ["Claude Code 会话里发的消息显示「待发送」后消失、Claude Code 没收到：现在发出后要在会话记录里看到才算送到，30 秒没出现就放回排队并标红，可以重试；Claude Code 在等你处理对话框（权限、提问）时，消息先在这边排着，处理完自动发送。", "Messages sent to a Claude Code session no longer vanish after showing as pending: a message counts as delivered only once it appears in the transcript; if it doesn’t within 30 seconds it returns to the queue in red with Retry. While Claude Code waits on a dialog (permission or question), messages wait here and are sent once it’s answered."],
        ["标题栏布局按钮在右键里取消勾选后仍然显示。", "Title bar layout buttons stayed visible after being unchecked in the right-click menu."],
        ["⌘+ / ⌘- 调的字号重新打开后又变回去：每次打开时，macOS 桌面那份旧设置里记的字号把它盖掉了。现在字号只认 Studio 的设置，几个窗口之间也会马上同步。", "Text size set with ⌘+ / ⌘- reverted after reopening: an old desktop setting overwrote it on every launch. Text size now follows only Studio’s settings and syncs between windows immediately."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.406", items: {
      improved: [
        ["网页端、iPhone、iPad 打开会话更快：会话记录经中转送过来之前先在 Mac 上压缩（文字只剩一成左右），这边再解开。要 Mac 上的 App 更新到 0.2.1.288。", "Sessions open faster on the web, iPhone and iPad: transcripts are compressed on the Mac before going through the relay. Requires the Mac app 0.2.1.288."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.405", items: {
      new: [
        ["网页端：打开 code.paimon.beer 就是 Vibing Studio，像 iPhone、iPad 一样自动连你的 Mac；macOS 模拟器只在 /simulator。", "Web: code.paimon.beer opens Vibing Studio itself and connects to your Mac automatically like iPhone and iPad; the macOS simulator lives at /simulator."],
        ["新设备连 Mac 同 Apple 账户登录新设备：Mac 上写清是哪台设备（浏览器写出是什么浏览器、什么系统）、大致在哪、IP；点「允许」后 Mac 上显示 6 位验证码，在那台设备上输入才放行。以前只点了「允许」的设备要再验证一次。", "Connecting a new device works like signing in to an Apple Account: the Mac shows which device (browser and OS), its approximate location and IP; after you click Allow it shows a 6-digit code to enter on that device. Devices approved earlier without a code must verify once."],
      ],
      fixed: [
        ["网页端连 Mac 时一片黑：现在写着在连哪台、在等那台 Mac 允许、输入验证码，被拒绝时能重新请求。", "The web client no longer shows a black screen while connecting; it shows which Mac it’s connecting to, waiting for approval, code entry, and a way to request again if denied."],
        ["网页端左上角不再画红黄绿三个假按钮。", "The web client no longer draws fake window buttons in the top-left corner."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.402", items: {
      fixed: [
        ["iPhone：标签栏右边第一个按钮（现在是齿轮）点了没反应，设置因此找不到：已修好，点开是设置、账号、侧栏、面板、浏览器、新建标签页。", "iPhone: the first tab-bar button (now a gear) did nothing, so Settings couldn’t be found; it now opens Settings, Account, side bars, the panel, the browser and New Tab."],
        ["iPhone 全屏只看对话时上下不再各空一条：网页铺到整屏，输入框的底色一直到最下面；整格泛蓝（被系统整块选中）也不会再出现。", "iPhone full screen now covers the whole screen top to bottom, and the pane no longer turns blue from accidental selection."],
        ["灵动岛：切到别的 App 时实时活动不再马上被收起（以前这时常先报一下「空闲」，一收就没了）。画中画先拿掉。", "Dynamic Island: the Live Activity no longer disappears the moment you switch apps. Picture in Picture is removed for now."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.400", items: {
      new: [
        ["iPhone：灵动岛、锁屏的实时活动和画中画显示内容——会话最近说的话、在跑的命令（最多三行），不只是「在跑」。开着的标签页里正在答的也算在跑。", "iPhone: the Live Activity and Picture in Picture show content — the session’s latest words and running commands (up to three lines), not just “running”. Sessions answering in open tabs count as running."],
        ["iPhone：标签栏右边一个按钮就是设置、账号、侧栏、面板、浏览器、新建标签页（标题栏收起来后它们都在这里）。", "iPhone: one tab-bar button holds Settings, Account, side bars, the panel, the browser and New Tab."],
      ],
      fixed: [
        ["iPhone 全屏只看对话时输入框贴到最下面，下面不再空一截；在跑的那一行挪到输入框上面。退出全屏的按钮可以拖到别处。", "iPhone full screen: the input box sits at the very bottom with the running line above it; the exit button can be dragged."],
        ["iPhone 横着拿时只留标签页、对话和输入框（活动栏、侧栏、面板这些竖过来再用）；键盘上面那条「⌃ ⌄ 完成」去掉了。", "iPhone landscape keeps only tabs, the conversation and the input; the keyboard’s “previous / next / Done” bar is gone."],
        ["Mac 上发出一句后「sending…」比 iPhone 上还慢：Mac 本机没有新内容推送，要等下一次读会话记录。现在刚发出的几秒里读得更勤。", "On the Mac, “sending…” cleared later than on iPhone; the session record is now read more often for a few seconds after sending."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.399", items: {
      new: [
        ["iPhone：灵动岛和锁屏上显示实时活动——有会话在跑时显示橙色的 Claude 标志和用时，有会话在等你时变成蓝色、写「等你」；长按灵动岛展开看是哪个会话、在干什么、一共几个在跑几个在等你。", "iPhone: a Live Activity in the Dynamic Island and on the Lock Screen — an orange Claude mark with elapsed time while a session runs, blue “waiting” when one needs you; touch and hold to see which session, what it’s doing and how many are running or waiting."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.398", items: {
      new: [
        ["使用手册新增「在 iPhone 上使用」一章：布局、打开会话列表、全屏只看对话、附加图片、拷贝文字、横着拿时输入，配有截图和动图。", "The User Guide has a new “Use on iPhone” chapter — layout, the session list, full screen, attaching images, copying text and typing in landscape — with screenshots and animations."],
      ],
      fixed: [
        ["iPhone：拉出来的会话列表不再和灵动岛叠在一起；横着拿打字时侧栏也收起，对话占满整宽。", "iPhone: the session list no longer overlaps the Dynamic Island, and the side bar hides while typing in landscape."],
        ["使用手册已经开着时，从别处打开另一篇会停在原来那篇：现在会跳到要看的那一篇。", "Opening a different User Guide topic while the guide is open now goes to that topic."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.397", items: {
      new: [
        ["iPhone：布局按钮精简成一个（设置 › 布局 › 布局按钮：精简 / 经典，手机默认精简）；标题栏收起，标签页在最上面，有灵动岛的竖着拿时标签页绕开灵动岛排在两边；拆分、布局都在标签栏的「···」里。", "iPhone: layout buttons collapse into one (Settings › Layout › Layout Buttons: Concise / Classic; Concise by default on phones); the title bar is gone, tabs sit at the very top and flow around the Dynamic Island; split and layout live in the tab bar’s “···”."],
        ["iPhone：标签栏「···」旁边的全屏按钮——只留对话和输入框，右上角「缩小」回来。", "iPhone: a full-screen button next to “···” shows only the conversation and input; tap the shrink button at the top right to return."],
        ["iPhone：编辑区、面板贴边铺满（无边框）；屏幕四周的安全区由界面自己让，最下面那一行伸进底部横条。横着拿打字时输入框挪到最上面（键盘不再把它挡住）。", "iPhone: edge-to-edge, borderless layout; the bottom row extends into the home-indicator area. In landscape the input box moves to the top while typing so the keyboard doesn’t hide it."],
        ["Claude App 风格在 iPhone 上：对话占满整宽，侧栏从左边拉出来；顶栏只留侧栏、标题、「···」，前进后退和几张卡片都在「···」里。", "Claude App style on iPhone: the conversation fills the width, the sidebar slides in from the left, and the top bar keeps only the sidebar button, title and “···”."],
        ["设置里这一版新加的项，名字前有一个蓝点（只给测试账号和开了开发者功能的）。", "New settings show a blue dot before their name (test accounts and developer mode only)."],
      ],
      fixed: [
        ["iPhone：底部面板里的几块（Agent 活动、系统资源）上下排，不再并排挤成两条。", "iPhone: panel views stack vertically instead of being squeezed side by side."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.396", items: {
      fixed: [
        ["往上翻着看大会话时整个 App 卡一两秒（往上接更早的、重读、改设置时）：以前把几百上千问一次全画出来，现在以眼前那一问为锚先画眼前的、其余分段补上，看着的地方不动。600 问从 1.6 秒降到 0.2 秒。", "Large sessions no longer freeze the app when re-rendered while scrolled up: the visible part is drawn first and the rest is filled in gradually, keeping your place. 600 turns: 1.6 s → 0.2 s."],
        ["会话历史往上拉不动：往前读一段时正赶上在重读，就再也不读了。现在没读成会再试，在最顶上接着往上拉也会再读。", "Older history now keeps loading when you reach the top, retrying if a load was blocked."],
        ["文件内容正好一屏也能上下滚：正文下面多留了一截空白，已去掉。", "Files that fit on one screen no longer scroll."],
        ["iPhone、iPad 上对话一碰就整屏选中：对话里不再让系统自己选字，要复制时长按，菜单里有「复制这一段」。", "On iPhone and iPad the conversation no longer gets fully selected by accident; long-press and choose “Copy This Block” to copy."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.395", items: {
      new: [
        ["iPhone、iPad：输入框的「···」和长按输入框的菜单里有「添加图片…」——从相册选、拍照。", "iPhone and iPad: “Add Images…” in the input box’s “···” menu and long-press menu — pick from Photos or take a photo."],
        ["新设备借 Mac 用时，第一次打开照那台 Mac 的设置整份抄一份（风格、布局、对话显示……），之后各管各的；全名、称呼、头像一直跟着 Mac。", "A new device using your Mac copies that Mac’s settings once on first launch, then keeps its own; your name and avatar always follow the Mac."],
      ],
      fixed: [
        ["iPhone 上点了侧栏图标什么都看不到：窄屏上侧栏被藏死了。现在从左边盖在编辑区上面拉出来，点了会话或编辑区就收回。", "On iPhone the side bar never appeared; it now slides over the editor and closes when you pick a session or tap the editor."],
        ["iPhone、iPad 上点标签页、按钮要点两次（第一下只算悬停）：悬停才出现的按钮只在有鼠标的设备上这样。", "On iPhone and iPad, tabs and buttons no longer need two taps."],
        ["iPhone 上随便点一下就弹键盘：只有点输入框才弹；「Jump to bottom」也不再弹键盘。", "On iPhone the keyboard only appears when you tap an input, including after Jump to bottom."],
        ["Mac 上的 App 在「登录的设备」里用这台 Mac 自己的名字。", "The Mac app now appears under its own computer name in Signed-in Devices."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.394", items: {
      fixed: [
        ["iPhone 借 Mac 用时会话列表是空的：新设备上要等 5 分钟后的自动检测才知道 Mac 上有 Claude Code。现在一打开就检测，检测完之前 Claude Code 默认开着。", "On iPhone (using your Mac), the session list was empty until a check that ran five minutes later; it now checks on launch and shows Claude Code sessions right away."],
        ["iPhone 在 Mac 的授权列表里被写成 iPad：现在写 iPhone（下次连上时自动改过来）；设置项改名为「iPhone、iPad 使用这台 Mac」。", "An iPhone was listed as “iPad” among the Mac’s authorized devices; it now shows as iPhone, and the setting is renamed “Let iPhone and iPad Use This Mac”."],
        ["菜单里 Claude 风格的标志是灰的：现在和别的图标一样是黑的。", "The Claude style icon in menus was gray; it now matches the other icons."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.393", items: {
      fixed: [
        ["连着发几句时对话自己往上跑、冒出「Jump to bottom」：排着的话收走、新的一问接上时浏览器挪了滚动位置，被当成了往上翻。现在跟着到底时只有你自己滚才停止跟随。", "Sending several messages in a row no longer scrolls the conversation up: browser scroll adjustments while content is replaced are no longer treated as scrolling up."],
        ["右侧栏收起 / 展开一块时，点的那一行不再上下跳；箭头只转动，标题文字不再左右挪。", "Collapsing or expanding a section in the side bar no longer makes the clicked header jump; the chevron only rotates and the title stays put."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.392", items: {
      improved: [
        ["输入框上下两条线左右对称：排不满一格的余量左右各留一半（以前左边贴边、右边空一截）；右上角「···」摆在线的末端。", "The input box rules are now symmetric: leftover space is split between both sides instead of all on the right; the “···” button sits at the end of the rule."],
        ["右侧栏任务那一块的「TUI / 图形」切换先拿掉（TUI 的样子不能折叠，长清单一长串）。", "Removed the TUI / graphical switch in the side bar tasks section for now (the TUI layout could not be collapsed)."],
      ],
      fixed: [
        ["往上翻时顶上那一行（所在的那一问）：点了跳到那一问后，这一行收起、露出原来的那一行，不再用淡色盖在上面；那一问就在顶上一两行时点了看起来没反应的问题也一并解决。", "Sticky prompt: after jumping to the prompt, the header hides and the original line shows instead of being covered by a dimmed copy; clicking it when the prompt was only a line or two above no longer appears to do nothing."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.391", items: {
      improved: [
        ["设置页左边一列按下就切换（同系统设置的侧栏），不必等松开。", "The Settings sidebar switches on press, like System Settings, instead of waiting for release."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.390", items: {
      new: [
        ["「Background command … completed」这一行可以点开，查看这条后台命令的输出；再点收起。", "The “Background command … completed” line can be clicked to show that command’s output; click again to collapse."],
        ["右侧栏的任务那一块右上角可以换成 TUI 的样子（同 Claude Code 终端里的写法），再点换回图形。", "The tasks section in the secondary side bar has a TUI / graphical switch in its top-right corner, matching how Claude Code shows them in the terminal."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.388", items: {
      fixed: [
        ["更新或重启 App 后，打开着的会话标签页没有接回来，只剩历史记录：会话列表读得慢时标签页被存成了空的。现在先按会话 id 接上，读到后自动显示；刚关掉几分钟内重新打开、却一个会话都没接回来时，自动打开上次的会话标签页。", "After updating or restarting the app, open session tabs didn’t come back and only History remained, because tabs were saved empty when the session list loaded slowly. Tabs now reconnect by session id and show once loaded; if the app reopens within a few minutes and no session came back, the previous session tabs open automatically."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.387", items: {
      fixed: [
        ["在输入框下部点按时，光标常落到上一行或别的位置：底部有一个看不见的输入框盖着，点按由它按自己的排版放光标。现在点按都按画出来的文字定位。", "Clicking near the bottom of the input often put the caret on the line above or elsewhere, because an invisible text field covered that area and placed the caret by its own layout. Clicks now follow the text you see."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.386", items: {
      improved: [
        ["把标签页拖出窗口、在另一个 Vibing Studio 窗口上松开，会放进那个窗口的标签条（按松开的位置插入）；在空处松开才开新窗口。独立窗口里的标签页也能这样拖回主窗口。需要 App 0.2.1.286 或更新版本。", "Drag a tab out of a window and release it over another Vibing Studio window to put it in that window’s tab bar at the spot you released; releasing over empty space still opens a new window. Tabs in separate windows can be dragged back the same way. Requires app 0.2.1.286 or later."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.385", items: {
      improved: [
        ["会话提问时选择「稍后」：已经选了的、写了一半的回答都会保留，再打开同一个问题时接着答。", "Choosing Later on a session’s question keeps what you’ve already picked or partly written, so you can pick up where you left off."],
      ],
      fixed: [
        ["回答问题时用键盘移动光标，画出来的光标不跟着动。", "When answering a question, the drawn caret didn’t follow keyboard movement."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.384", items: {
      fixed: [
        ["排队消息点「edit」后再发送，同一句话会发两遍：取回时 Claude Code 输入框里的文字没有清掉。", "Sending again after “edit” on queued messages sent the same text twice, because the text taken back was left in Claude Code’s input."],
        ["已经被读进去的排队消息（尤其是和别的话连在一起读进去的）仍显示为排队。", "Queued messages that had already been read (especially when read together with other text) still showed as queued."],
        ["向上翻阅时，提问那一行被顶部一行盖住后，顶部仍显示上一个提问；现在显示当前这一问。", "While scrolling back, when a prompt slid under the top row, the top row still showed the previous prompt; it now shows the current one."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.383", items: {
      new: [
        ["Codex 会话按 ← 打开 Codex 自己样式的会话列表：顶部搜索，表格列出更新时间、状态、目录和对话，↑↓ 选择、回车打开，搜不到时回车用这句开新会话；底部 ··· 中可换成 Claude Code 的样式。", "Pressing ← in a Codex session opens a Codex-style session list: search at the top, a table of updated time, status, directory and conversation; ↑↓ to choose, Return to open, and Return with no match starts a new session with your text. Switch to the Claude Code style from the ··· menu at the bottom."],
      ],
      fixed: [
        ["会话列表中当前会话的 Claude / OpenAI 标志显示为空白方块。", "The Claude / OpenAI logo for the current session in the session list showed as an empty box."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.382", items: {
      new: [
        ["提问卡片：会话问你问题而你正在看别的时，在窗口中间弹出问题卡片——上面是它提问前说的话，下面是问题和选项，点按或按数字直接回答，也可以自己写；「打开会话」查看全文，Esc 稍后再答。App 在后台时把窗口切到前面（设置 › 通用 可分别关闭；切到前面需要 App 0.2.1.285 或更新版本）。", "Question cards: when a session asks you something while you’re looking elsewhere, a card appears in the middle of the window — what it said before asking, then the question and options; click or press a number to answer, or type your own; Open Session shows the full context and Esc answers later. When the app is in the background its window comes to the front (each can be turned off in Settings › General; coming to the front requires app 0.2.1.285 or later)."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.381", items: {
      new: [
        ["Vibing Studio 使用手册：帮助 › Vibing Studio 使用手册，按章节的目录、搜索、配图，每篇有「另请参阅」和上一篇 / 下一篇。", "Vibing Studio User Guide: Help › Vibing Studio User Guide, with a chapter outline, search and illustrations; every topic has See also and previous / next links."],
        ["「历史记录」菜单同 Safari：返回、前进、最近关闭、重新打开上次关闭的标签页（⇧⌘T）、今天访问的记录和更早日期的子菜单。", "The History menu works like Safari’s: Back, Forward, Recently Closed, Reopen Last Closed Tab (⇧⌘T), today’s entries and submenus for earlier days."],
        ["清除历史记录时可选择范围：过去一小时、今天、今天和昨天、所有历史记录。", "Clear History lets you choose a range: the last hour, today, today and yesterday, or all history."],
        ["菜单栏图标（设置 › 通用，默认显示）：关闭窗口时 App 继续在后台运行，Agent 和命令不受影响，从菜单栏或程序坞叫回窗口。需要 App 0.2.1.284 或更新版本。", "Menu bar icon (Settings › General, on by default): closing the window keeps the app running in the background without affecting agents or commands; bring the window back from the menu bar or the Dock. Requires app 0.2.1.284 or later."],
      ],
      improved: [
        ["会话提问时：问题、选项和说明按任务翻译显示；选「Type something」后输入框腾出来写回答，原来输入框里的文字答完后放回；底部状态行显示「Waiting for your answer」。", "When a session asks a question: the question, options and descriptions follow task translation; choosing Type something clears the input for your answer and puts your earlier draft back afterwards; the status row shows “Waiting for your answer”."],
        ["「● N awaiting input」放在状态行最右侧，与状态文字不再重叠。", "“● N awaiting input” sits at the far right of the status row and no longer overlaps the status text."],
      ],
      fixed: [
        ["在输入框中点按时光标落点偏左几个字符。", "Clicking in the input field placed the caret several characters to the left."],
        ["点按对话中的文件路径会在内置浏览器中再打开一个 Vibing Studio；现在在右侧打开该文件。", "Clicking a file path in a conversation opened another copy of Vibing Studio in the built-in browser; it now opens the file on the right."],
        ["「重启以更新」有时没有反应，连续点按还可能同时启动多个替换过程；现在同一时间只有一个，旧版 App 退不了时状态栏提示按 ⌘Q。", "Restart to Update sometimes did nothing, and repeated clicks could start several replacements at once; now only one runs, and when an older app can’t quit itself the status bar asks you to press ⌘Q."],
        ["对话中偶尔出现从 Claude Code 屏幕上误抄的几行（数字、分栏的输出）。", "Stray lines copied from the Claude Code screen (numbers, columned output) occasionally appeared in conversations."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.379", items: {
      new: [
        ["Agent 活动改为活动监视器的结构：上方页签（概览、CPU、GPU、内存、磁盘、网络、能耗），中间是会话，底部是固定高度的资源条；系统资源不再单独占一个视图。", "Agent Activity now follows Activity Monitor: tabs on top (Overview, CPU, GPU, Memory, Disk, Network, Energy), sessions in the middle and a fixed-height resource strip at the bottom; system resources no longer need a separate view."],
        ["单击会话就地展开它的进程（命令行、用时、CPU、内存、PID），再次单击收起；右键打开会话。", "Click a session to expand its processes in place (command line, elapsed time, CPU, memory, PID); click again to collapse. Right-click opens the session."],
        ["电池（过去 12 小时）读取系统自己的电量记录。", "Battery (Last 12 Hours) reads the system’s own battery log."],
      ],
      improved: [
        ["数据与活动监视器一致：每秒更新；网络只统计实体网卡（不再把 VPN 隧道的流量计两次），总量按 1000 进位，下载、上传以 kb/秒 表示；大小、速率、百分比统一保留两位小数。", "Numbers match Activity Monitor: updated every second; network counts physical interfaces only (VPN tunnels are no longer counted twice), totals use 1000-based units, download and upload are in kb/s; sizes, rates and percentages all use two decimals."],
        ["状态写作「工作中（思考）」「工作中（输出）」「工作中（python3）」，不再随翻译闪动；合计行显示最长用时和平均上下文。", "Status reads “Working (thinking)”, “Working (output)” or “Working (python3)” and no longer flickers with translation; the totals row shows the longest elapsed time and the average context."],
        ["历史记录：表头在滚动时固定在顶部；除今天、昨天外以及条目较多的日期默认收起；分组名改为「今天访问」「昨天访问」；Codex 会话显示 OpenAI 标志；搜索框不再一直占用焦点（直接打字即可搜索，Esc 离开）。", "History: the column header stays at the top while scrolling; days other than today and yesterday, and days with many entries, start collapsed; groups are named Today and Yesterday; Codex sessions show the OpenAI logo; the search field no longer holds focus (type to search, Esc to leave)."],
      ],
      fixed: [
        ["排队消息的「edit」按 Claude Code 的默认方式取回（↑ 一次取回全部排队消息），不再中途停下并把文字留在 Claude Code 的输入框里。", "“edit” on queued messages works the way Claude Code does by default (↑ takes back all queued messages at once) and no longer stops halfway, leaving text in Claude Code’s input."],
        ["已经并入其他消息发出的排队消息不再一直挂着、点 send now 也没有反应。", "Queued messages that were already sent as part of another message no longer linger with an unresponsive send now."],
        ["排队中的消息始终显示附带的图片，不只在发送中的几秒内显示。", "Queued messages keep showing their attached images, not only during the few seconds while sending."],
        ["/goal 自动排入的「Goal set: …」照常列出，但不显示 send now。", "The “Goal set: …” entry that /goal queues is listed again, without send now."],
        ["向上翻阅时，顶部一行不再与紧接着的提问重复。", "While scrolling back, the top row no longer duplicates the prompt right below it."],
        ["会话名称、「Agent」表头和「合计」对齐。", "Session names, the Agent header and Total now line up."],
      ],
    } },
    { date: "2026-10-06", ver: "0.2.1.372", items: {
      new: [
        ["排队的消息可以取回修改：点「edit」或在空输入框按 ↑（同 Claude Code），排在 Claude Code 队列里的也能取回；「send now」点一次即生效，发送中不能重复点。", "Queued messages can be taken back for editing: click “edit” or press ↑ in an empty input (as in Claude Code), including ones already in Claude Code’s queue; “send now” acts once and can’t be clicked again while sending."],
        ["「run in background」可以直接点，等同按 ctrl+b；点了立即显示进度，失败会写明原因。", "“run in background” is clickable, the same as ctrl+b; it shows progress immediately and explains any failure."],
        ["会话在等待你回答或确认时：标签页图标变蓝，运行状态行右侧显示「awaiting input」，Dock 图标显示数量，未在查看时发送系统通知；不弹窗。", "When a session needs your answer or approval: its tab icon turns blue, the status row shows “awaiting input”, the Dock badge shows the count, and a system notification is sent when you aren’t looking at it. No pop-ups."],
        ["向上翻阅对话时，最上方一行显示当前段落所属的提问，点按跳到该提问（设置 › 高级，默认开）。", "While scrolling back, the top row shows the prompt the visible section belongs to; click it to jump there (Settings › Advanced, on by default)."],
        ["历史记录页改为 Safari 式的表格：按天分组可折叠，网站与地址两列，单击选中、双击打开、Delete 删除。", "The History page is now a Safari-style table: day groups you can collapse, Website and Address columns, click to select, double-click to open, Delete to remove."],
        ["Agent 活动面板加入整机状态：CPU、内存、能耗、磁盘、网络、GPU 六页，数据与图表同活动监视器；面板与任务清单之间的分隔线可以拖动。", "The Agent Activity panel adds whole-system stats in six pages (CPU, Memory, Energy, Disk, Network, GPU), matching Activity Monitor; the divider above it can be dragged."],
        ["App 原生部分有新版本时，状态栏显示「App 有新版本 · 重启以更新」，点按后原地替换并重新打开，旧版本保留在 Application Support 中。", "When a newer native app build is ready, the status bar shows “App update available · Restart to update”; clicking replaces the app in place and reopens it, keeping the previous build in Application Support."],
      ],
      improved: [
        ["附带的图片按 Claude Code 自己的方式发送：图片作为图片附件交给模型，不再只写路径。", "Attached images are sent the way Claude Code does it: as image attachments, not just file paths."],
        ["Claude Code 正在输出的段落实时显示，不必等整段写完。", "The paragraph Claude Code is currently writing appears live instead of only after it finishes."],
        ["Esc、ctrl+b、send now 直接通过后台服务送达，响应从数秒缩短到瞬间。", "Esc, ctrl+b and send now go straight through the background service, responding instantly instead of after several seconds."],
        ["排队中的消息列出附带的图片（[Image #N]，可悬停预览、点按放大），其他会话发来的消息也显示内容。", "Queued messages list their attached images ([Image #N], hover to preview, click to enlarge), and messages from other sessions show their content."],
        ["输入框中的 [Image #N]、[Pasted text …] 作为整体处理，光标不会进入其中。", "[Image #N] and [Pasted text …] chips in the input are treated as single units; the caret can’t land inside them."],
        ["重新打开或重新载入时，标签页直接显示会话名称，界面在字号和对话就绪后才显示。", "On reopen or reload, tabs show session names right away, and the window appears only once font size and conversations are ready."],
        ["拖动标签页时显示插入位置线。", "Dragging a tab shows an insertion line where it will land."],
        ["图片预览增加深浅两层描边，图片边缘与边框颜色相同时也能分辨。", "Image previews get a two-tone outline so edges stay visible even when they match the frame color."],
        ["状态名称改为「工作中 / 等待处理 / 空闲」；时间线配色收敛为同一色系。", "States are now called Working / Needs input / Idle; the timeline uses a restrained palette."],
      ],
      fixed: [
        ["修复开在后台服务中的会话被误判为「开在其他终端」，导致消息无法送达并弹出「接管」提示。", "Fixed sessions running in the background service being treated as open in another terminal, which blocked delivery and showed a “take over” prompt."],
        ["修复「自动化」权限已开启仍提示无法控制 iTerm2（新版 App 补上了所需的授权声明）。", "Fixed “can’t control iTerm2” errors even with Automation allowed (the new app build includes the required entitlement)."],
        ["修复 /goal 等立即生效的命令一直显示为排队中。", "Fixed commands that take effect immediately, such as /goal, staying in the queue."],
        ["修复右侧栏「N 个已结束」展开要等一两秒。", "Fixed the “N finished” rows in the side bar taking a second or two to expand."],
        ["修复重启后字号先按默认值显示再跳变。", "Fixed the font size jumping after relaunch."],
        ["修复 App 退出或重新载入时，正在发送的消息丢失。", "Fixed a message being lost if the app quit or reloaded while it was being sent."],
      ],
    } },
    { date: "2026-10-05", ver: "0.2.1.360", items: {
      new: [
        ["AskUserQuestion 的回答显示为「User answered Claude's questions」。", "Answers to AskUserQuestion appear as “User answered Claude's questions”."],
        ["压缩分隔线写出压缩前后的大小。", "Compaction dividers show the size before and after."],
        ["iPad：打开时显示真实的载入进度和连接步骤，每 12 小时自动续签。", "iPad: real loading progress and connection steps on launch; automatic re-signing every 12 hours."],
      ],
      improved: [
        ["思考提示只把「thinking」几个字逐渐变黄；动词保持原色。", "Only the “thinking” words fade to yellow; the verb keeps its color."],
        ["图片编号接着会话往下编，留在插入的位置。", "Image numbers continue across the session and stay where they were inserted."],
        ["滚动按整行进行（触控板、滚轮、iPad 手指），到顶到底不回弹。", "Scrolling moves line by line (trackpad, wheel, iPad touch) without bouncing at the ends."],
        ["默认字号改为 12（同 iTerm2 Monaco 12）；⌘+ / ⌘- 调过的字号重启后保留。", "Default font size is now 12 (matching iTerm2 Monaco 12); ⌘+ / ⌘- changes persist across restarts."],
        ["搜索当前会话即时出结果，点按精确跳到命中位置并高亮；搜索词重新打开后保留。", "Searching the open conversation is instant; results jump to the exact match and highlight it; the query is kept across restarts."],
        ["界面文字改为专业表述。", "Interface wording rewritten to be precise and professional."],
      ],
      fixed: [
        ["修复中断标记显示在错误的位置。", "Fixed the Interrupted marker appearing in the wrong place."],
        ["修复回退（rewind）后旧分支与新分支重复显示。", "Fixed abandoned branches showing alongside the new one after a rewind."],
        ["修复空闲时发送的消息显示「send now」，以及未发出的消息被高亮。", "Fixed “send now” showing for messages sent while idle, and unsent messages being highlighted."],
        ["修复旋转、改变窗口大小后标签页概览缩略图错位。", "Fixed misplaced tab overview thumbnails after rotating or resizing."],
      ],
    } },
    { date: "2026-09-29", ver: "0.2.1.327", items: {
      new: [
        ["Agent 活动换成活动监视器式的表格：每个会话在做什么、用时、CPU、内存、上下文；右上角的按钮把它挪到右侧栏或底部面板。", "Agent Activity is now an Activity Monitor–style table — what each session is doing, time, CPU, memory and context — and can move to the secondary side bar or the panel."],
        ["回复实时显示：Claude Code 后台会话正在写的话，写的时候就显示，写完换成正式的（设置 › 对话）。", "Live replies: text a Claude Code background session is writing shows up as it is written, then turns into the final reply (Settings › Conversation)."],
        ["设置的配置文件：存一份现在的设置、换成存过的一份、恢复默认（设置 › 高级）。", "Settings profiles: save the current settings, switch to a saved set, or restore the defaults (Settings › Advanced)."],
        ["第一次打开时选外观：Visual Studio Code + 终端界面，或 Claude Desktop。", "Choose a look the first time you open the app: Visual Studio Code with the terminal UI, or Claude Desktop."],
        ["跑完的一组命令：点一下列出每条的标题，再点其中一条只展开它（灰底，点它收起）；在跑的也行。", "Finished command groups open to a list of titles; click one to expand just that item (click its gray block to fold it). Works while running too."],
        ["对话宽度：最大利用 / 效率 / 经典（经典同 Claude Desktop）。", "Conversation width: Full, Efficient or Classic (Classic matches Claude Desktop)."],
      ],
      improved: [
        ["Agent Finder：点 Claude Code、Codex 直接到 `~`；分栏的方向键同访达（← 只退一层）；列表里选中的用强调色；连接器有右键菜单。", "Agent Finder: Claude Code and Codex open at `~`; arrow keys in column view work like Finder (← goes up one level); selections use the accent color; connectors have a context menu."],
        ["⚙ 菜单：设置 › 风格 › 主题；命令面板不再放在这里（`⇧⌘P` 照样能开）。", "⚙ menu: Settings › Style › Theme; the Command Palette entry is gone (`⇧⌘P` still works)."],
        ["夜间配色：你说的话那一条底色更淡，边线更轻。", "Dark theme: lighter prompt bars and softer borders."],
        ["输入框：图多时自动折行；↑↓ 按画出来的行走；附的图接着这个会话的号往下编。", "Input box: image chips wrap; ↑↓ follow the wrapped lines; attached images continue the session's numbering."],
        ["设置开在标签页里时左右居中；通用页放常用的几项。", "Settings opened in a tab are centered; the General page gathers the common options."],
      ],
      fixed: [
        ["修复重新载入后标签页全丢、只剩历史记录的问题；万一又只剩空白页，历史记录页上能一键恢复上次的标签页。", "Fixed tabs being lost after a reload; if it ever happens again, the History page offers to reopen the previous tabs."],
        ["修复右侧栏分组标题突然变得很大。", "Fixed oversized section titles in the secondary side bar."],
        ["修复 TUI 里选中文字后常常没复制上。", "Fixed selected text in the TUI often not being copied."],
        ["修复「n background agents launched」那一块错位、上下没有空行。", "Fixed the misaligned “n background agents launched” block."],
        ["修复子 Agent 标签页里转圈那一行一直是空的。", "Fixed the empty status line in sub-agent tabs."],
        ["Codex：刚发的话不再显示成排队；转圈照样转。", "Codex: just-sent messages no longer show as queued, and the spinner animates."],
      ],
    } },
    { date: "2026-09-28", ver: "0.2.1.1", items: {
      new: [
        ["四种系统风格：VS Code、Claude App、macOS、Pure Terminal，菜单栏「显示」里或 `⌃⌘1`–`⌃⌘4` 随时切换；Agent 显示风格（TUI / GUI）单独选，Claude App 固定 GUI、Pure Terminal 固定 TUI。", "Four OS styles — VS Code, Claude App, macOS and Pure Terminal — switchable any time from the View menu or with `⌃⌘1`–`⌃⌘4`. The agent viewer style (TUI / GUI) is chosen separately; Claude App always uses GUI and Pure Terminal always uses TUI."],
        ["macOS 风格：桌面、墙纸、菜单栏、程序坞和桌面小组件；每个标签页是桌面上的一个窗口，可以拖动、缩放、贴边平铺和最小化。", "macOS style: a desktop with wallpaper, menu bar, Dock and widgets. Every tab is a window you can move, resize, tile and minimize."],
        ["程序坞里最小化的窗口显示它真实的样子。", "Minimized windows show a live thumbnail in the Dock."],
        ["调度中心（`⌃↑`、`F3` 或程序坞里的图标）：每个窗口保持自己的大小比例，同一个 App 的窗口叠成一摞；点一个窗口就回到它。", "Mission Control (`⌃↑`, `F3` or the Dock icon) keeps every window's proportions and stacks windows of the same app; click a window to jump to it."],
        ["新会话页的用量卡片：会话、消息、token、活跃天数、高峰时段、最常用模型，按天的热力图和按模型的用量图（全部 / 30 天 / 7 天）。", "A usage card on the new-session screen: sessions, messages, tokens, active days, peak hour and favorite model, with a daily heatmap and per-model chart (All / 30d / 7d)."],
        ["多窗口：`⇧⌘N` 新建窗口；把标签页拖出窗口，或在标签页上右键「移到新窗口」。", "Multiple windows: `⇧⌘N` opens a new window; drag a tab out of the window or choose Move to New Window."],
        ["访达：图标、列表、分栏、画廊四种视图；按名称、日期、大小、种类排序和分组；右键菜单有打开方式、移到废纸篓、压缩、复制、制作替身和颜色标签。", "Finder: icon, list, column and gallery views; sort and group by name, date, size and kind; the context menu adds Open With, Move to Trash, Compress, Duplicate, Make Alias and color tags."],
        ["设置里新增「账户」：头像、GitHub 账号、余额与用量、退出登录。", "Settings has a new Account page: avatar, GitHub account, balance and usage, and Log out."],
        ["Claude App 风格：侧栏筛选（状态、环境、分组、排序），会话行的 ⋯ 菜单（分屏打开、新窗口、在 VS Code / 访达中打开、置顶、标为未读、重命名、复刻、移到分组、归档、删除），← → 真正能前进后退，新会话在发出第一句话之前不创建。", "Claude App style: sidebar filters (status, environment, grouping, sorting), a ⋯ menu on each session (split view, new window, open in VS Code or Finder, pin, mark unread, rename, fork, move to group, archive, delete), working back and forward arrows, and new sessions that aren't created until the first message."],
        ["对话内容按工具类别显示：读取与搜索、命令、文件更改、网页、子 Agent、任务清单、其他工具，每类可选「完整结果 / 结果预览 / 只看调用 / 隐藏」；出错的结果总是完整显示。", "Conversation content is filtered by tool category — read & search, commands, file changes, web, subagents, to-dos and other tools — each showing the full result, a preview, just the call, or nothing; failed results always show in full."],
        ["Agent 说的话分成「过程说明」（做事中间的旁白）和「最终回复」（对你说的结论），各自可设完整 / 一行 / 隐藏；每个工具都能单独设置；子 Agent 可以分别看任务说明、它的过程和结果。", "Agent text is split into progress notes (narration between steps) and the final reply, each with its own mode; every tool can be set individually; subagent calls show the brief, its steps and its report separately."],
        ["系统错误（余额不足、429、服务器出错、网络断开、已中断……）和运行状态行（✢ … 用时 · token）各自单独筛选：完整 / 一行（简洁）/ 隐藏。", "System errors (out of credit, 429, server errors, network failures, interrupted…) and the working-status row (✢ … time · tokens) now have their own filters: full, one line (compact) or hidden."],
        ["每个 Agent 右上角的 ⋯ 里可以直接切换 TUI / GUI。", "Switch between TUI and GUI from the ⋯ menu of any agent."],
        ["全局助手：辅助侧栏顶上切换「Agent | 全局」，全局那边是一个管理用的 Agent——能看所有 Agent 的状态和最近对话、给它们发消息、新建 / 打断 / 归档，也能看和调整布局（开标签页、分屏、侧栏、面板、界面设置）。Claude App 风格在标题栏的 ✦，macOS 风格在程序坞。", "Studio Assistant: switch the secondary side bar between Agent and Global. The global side is a management agent that can see every agent's state and recent conversation, message, create, interrupt or archive agents, and read or adjust the layout (open tabs, splits, side bars, panel, UI settings). In Claude App style it's the ✦ in the title row; in macOS style it's in the Dock."],
        ["任务清单（TaskCreate / TaskUpdate / TaskList）现在真的能被 Agent 用上。", "Agents can now actually use the task list tools (TaskCreate / TaskUpdate / TaskList)."],
        ["后台任务和子 Agent 跟着 Agent 走：每个 Agent 标签页底部有自己的抽屉；底部面板里是按 Agent 分组的「Agent 活动」。", "Background tasks and subagents now belong to their agent: each agent tab has its own drawer, and the bottom panel shows Agent Activity grouped by agent."],
        ["访达里的 Agent 显示它真实的对话；快速查看从图标放大、按内容定大小；文件、文件夹、空白处的右键菜单各不相同。", "Agents in Finder show their real conversation; Quick Look zooms from the icon and sizes itself to the content; files, folders and empty space each get their own context menu."],
        ["管理员命令 `/admin credit <账号> <金额>`、`/admin allow <账号>` 在终端和图形界面里都能用。", "The admin commands `/admin credit <login> <amount>` and `/admin allow <login>` work in both the TUI and the GUI."],
        ["活动栏大小：正常 / 紧凑。", "Activity bar size: Normal or Compact."],
        ["点头像有「账号设置…」，直接到设置里的账号页。", "The avatar menu has Account Settings…, which opens the Account page in Settings."],
        ["更新内容：就是这里，「帮助 › 更新内容」。", "What's new — this window, under Help › What's New."],
        ["缩略图（minimap）：TUI 里和真实画面一样的颜色，GUI 里也有；对话可以显示每条消息的时间。", "Minimap: the TUI minimap now uses the real on-screen colors, and the GUI has one too. Conversations can show a timestamp on every message."],
        ["Agents 视图像文件管理器一样新建 Agent 和文件夹，Agent 可以放进多层文件夹里。", "Create agents and folders in the Agents view just like files in an explorer, and nest agents in folders."],
        ["Claude Code 和 Codex 的会话都能用 GUI 打开；切换 TUI / GUI 时已经打开的标签页跟着换。", "Claude Code and Codex sessions open in the GUI too, and switching between TUI and GUI re-wraps tabs that are already open."],
        ["GUI 里切换模型是真的：列出连接器真实的模型（包括 `[1m]` 的 1M 上下文版本），从下一条消息起生效，Agent 保持不变；模型标签显示实际在用的模型和 Agent 名字。", "Model switching in the GUI is real: it lists the connector's actual models (including the `[1m]` 1M-context variants), applies from the next message and keeps the agent; the chip shows the model actually in use and the agent's name."],
        ["上下文压缩显示成一条分隔线（「上下文已压缩（原 … token）· 摘要 ▸」），点开能看摘要；TUI 和 GUI 都有。", "Context compaction shows as a divider (\"Context compacted (was … tokens) · summary ▸\") that expands to the summary, in both the TUI and the GUI."],
        ["Agent 之间的消息按 Claude Code 的样子显示：收起时一行「› Message from @…（ctrl+o 展开）」，展开是灰底的消息；另有 Teyvat 风格可选。", "Messages between agents look like Claude Code's: a single \"› Message from @… (ctrl+o to expand)\" line that expands into a grey block, with a Teyvat-style alternative."],
        ["Codex 连接器：侧栏里有 Codex 的会话，用 TUI 或 GUI 打开；设置里新增「连接器」，可开关、看版本和位置、重新检测。", "A Codex connector: Codex sessions appear in the side bar and open in the TUI or GUI. Settings has a new Connectors page to turn connectors on or off, see their version and location, and detect them again."],
        ["Claude Code 会话里排队等着的消息显示出来（同 Claude Code 的样子，GUI 里是小卡片）；做事中间插进去的消息也显示成你说的话。", "Queued messages in Claude Code sessions now show up, styled like Claude Code (as chips in the GUI), and messages absorbed mid-turn show as your own prompts."],
        ["运行状态行的 token 数和用时直接从会话记录读出来，和 Claude Code 里显示的一致；任务清单同 Claude Code 显示在状态行下面。", "The working row's token count and elapsed time are read straight from the transcript and match Claude Code, and the task list sits under it like in Claude Code."],
        ["给在后台运行的 Claude Code 会话发消息：直接送进那个会话里。", "Send messages to Claude Code sessions running in the background — they go straight into that session."],
        ["GUI 里 Agent 运行时也能接着发消息（排队，可「立即发送」或编辑）；停止按钮收进运行状态行，指着才出现，也可以按 Esc。", "In the GUI you can keep sending while the agent works — messages queue up with Send Now and Edit — and Stop moves into the working row, appearing on hover (Esc works too)."],
        ["显示语言默认跟随系统。", "The display language now follows the system by default."],
        ["Agent 标签页内拆分：`⌘D` / `⇧⌘D` 把同一个 Agent 分成几栏，每栏有自己的筛选——先选预设（默认、只看对话、只看工具、调试、精简，或你自己存的），需要时再「编辑…」在右边细调、存成预设；每个筛选都能一键「反选」。", "Split inside an agent tab: `⌘D` / `⇧⌘D` splits the same agent into panes, each with its own filter. Pick a preset first — Default, Conversation Only, Tools Only, Debug, Minimal or your own — then use Edit… to fine-tune it in a side column and save it as a preset. Every filter can be inverted in one click."],
        ["在任意文件夹里新建 Claude Code 或 Codex 会话；Codex 会话能接着发消息。", "Start a new Claude Code or Codex session in any folder, and keep talking to Codex sessions."],
        ["底部面板分「Agent | 全局」两层：Agent 一层就是这个 Agent 的底部——运行状态、子 Agent、输入框、状态行；Agent 标签页里只留对话。全局一层是终端和 Agent 活动。", "The bottom panel has two levels, Agent and Global. The Agent level is the agent's footer — working status, subagents, input and status line — so the agent tab shows only the conversation; the Global level holds the terminal and Agent Activity."],
        ["Claude Code 会话的子 Agent 和后台命令都显示出来了：状态、用时、token、最近几步、最终结果；点开看详情。", "Subagents and background commands of Claude Code sessions now show up with their status, duration, tokens, latest steps and final report; click one for details."],
        ["连接器里可以关掉 Paimon Code。", "Paimon Code can be turned off in Connectors."],
        ["Agent 的底部就在标签页里：运行状态、输入框、状态行，下面同 Claude Code 的「● main」和子 Agent 列表（跑完的收成「✓ n completed」）；上边缘可以拖动调高度，··· 里选显示哪些。底部面板只放全局的：终端、Agent 活动、助手。", "The agent's footer now lives inside its tab — working status, input and status line, then a Claude Code-style \"● main\" subagent list (finished ones fold into \"✓ n completed\"). Drag its top edge to resize, and use ··· to choose what it shows. The bottom panel holds only global views: Terminal, Agent Activity and the Assistant."],
        ["对话筛选新增「Agent 消息」：收到的、发出的、子 Agent 报告各自或一起设置完整 / 一行 / 隐藏。", "A new Agent Messages filter group: set incoming messages, outgoing messages and subagent reports to full, one line or hidden — together or one by one."],
        ["设置窗口是真正的一层：打开时后面的界面都点不到。", "The Settings window is a real layer now — nothing behind it can be clicked while it's open."],
        ["字体分成三种：应用界面字体、Agent 界面字体（任务、子 Agent、GUI 对话这些跟着它）、代码字体；选系统字体时 Agents 树也用系统字体。", "Fonts are now split into three: App Interface Font, Agent Interface Font (tasks, subagents and the GUI conversation follow it) and Code Font — and with a system font the Agents tree uses it too."],
        ["Finder：分栏视图每栏标出种类、栏线封闭，打开最后一级文件夹不再跳走；没选中时预览留空；左右两栏可以拖宽度；Agent 图标换成随深浅色的中性图标；底部一条对齐；路径栏的文件夹图标跟列表一致。", "Finder: column view labels each column and keeps it there when you open the last folder, the preview stays empty until you select something, both side panes resize, agent icons are neutral and follow light/dark, the bottom band lines up, and path bar folders match the list."],
        ["任务翻译：设置 › 对话里打开后，任务清单、后台任务、子 Agent 的描述翻成你选的语言（命令不翻，原文在悬停提示里）；翻过的都缓存起来不再重复翻，用量页能看到翻译花了多少。", "Task translation: turn it on in Settings › Conversation to show task lists, background tasks and subagent descriptions in your chosen language (commands stay as they are; the original is in the tooltip). Translations are cached so nothing is translated twice, and Usage shows what translation costs."],
        ["启动不再闪白：窗口一出来就是 App 自己的底色，界面搭好后淡入；启动也更快。", "No more white flash at launch: the window opens in the app's own background color and the interface fades in once it's ready — and launch is faster."],
        ["每个区域的右键菜单只管这个区域：底部面板、辅助侧栏、对话各有自己的菜单，勾选状态跟实际一致。", "Every region now has its own context menu — the bottom panel, the secondary side bar and the conversation — with checkmarks that match the actual state."],
        ["上下文用量明细：GUI 里点上下文圆环、TUI 里点「Ctx」或输入 `/context`，按系统提示词、工具、MCP、技能、自定义 Agent、记忆文件、消息分开列出各占多少 token；Claude Code 和 Codex 会话按会话记录里真实的数字算。", "Context usage breakdown: click the context ring in the GUI, or \"Ctx\" / `/context` in the TUI, to see how many tokens go to the system prompt, tools, MCP, skills, custom agents, memory files and messages — computed from the real numbers in Claude Code and Codex transcripts."],
      ],
      improved: [
        ["设置只显示通用设置和当前系统风格自己的设置；说明文字只在需要的地方出现；下拉框和分段控件重新设计。", "Settings show only the general settings plus those of the current OS style; descriptions appear only where they help; dropdowns and segmented controls were redesigned."],
        ["设置重新排版：搜索在左边目录上方，右边分两级（比如 连接器 › Claude Code），第二级的标题是路径、点上一级就回去；勾选框换成滑动开关；点任何控件都不会让页面滑动；Claude App 风格里设置是一张毛玻璃浮窗，可以拖动。", "Settings were reorganized: search sits above the sidebar, pages have two levels (for example Connectors › Claude Code) with a clickable breadcrumb to go back up, checkboxes are now switches, clicking a control never scrolls the page, and in Claude App style Settings opens as a draggable frosted-glass window."],
        ["账号 › 个人资料：头像可以切换（GitHub 头像或姓名缩写），可以填全名和「Agent 怎么称呼你」。", "Account › Profile: switch your avatar between your GitHub photo and your initials, and set your full name and what agents should call you."],
        ["分段控件、开关换选项时，选中的那一块会像玻璃一样滑过去；指着的选项有底色提示。", "Segmented controls and switches slide their selection like a piece of glass, and hovered options are highlighted."],
        ["在当前系统风格下用不了的选项（比如 Claude App 下的 TUI）显示为灰色并注明原因，不再直接藏起来。", "Options that don't apply to the current OS style (such as TUI in Claude App) are shown disabled with the reason instead of being hidden."],
        ["滚动到顶部或底部时不再回弹。", "Scroll areas no longer rubber-band at the top and bottom."],
        ["侧栏视图改叫 Agents 和 Files，四个视图的标题行对齐。", "The side bar views are now called Agents and Files, and all four view headers line up."],
        ["底部面板默认只在编辑区下面，不再伸到主侧栏下。", "The bottom panel now sits only under the editor by default instead of extending under the primary side bar."],
        ["仪表盘不再出现在任何菜单和按钮里（要用时在地址栏输入 `dash.local.paimon`）。", "The dashboard is no longer offered in menus or buttons (type `dash.local.paimon` in the address bar if you need it)."],
        ["访达预览栏去掉了「打开」「显示包内容」按钮和最后一句话的摘录，同 macOS。", "The Finder preview pane no longer shows Open / Show Package Contents buttons or the last message, matching macOS."],
        ["macOS 风格的窗口加了一圈细亮边，深色背景上也看得清窗口的边界；开、关窗口有动画。", "macOS-style windows have a thin light edge so they stay distinct on dark backgrounds, and they animate when opening and closing."],
        ["双击标题栏在「填充」和原来的大小之间切换；平铺到半边的窗口双击也能还原，重开 App 后仍然记得。", "Double-clicking a title bar toggles between Fill and the previous size — tiled windows restore too, even after relaunching."],
        ["✻ 菜单只留关于本机、系统风格、Agent 显示风格、重新启动和退出登录。", "The ✻ menu now holds only About This Mac, OS Style, Agent Viewer Style, Restart and Log Out."],
        ["原生右键菜单跟着 App 的深浅色，不再跟着系统。", "Native context menus follow the app's light or dark theme instead of the system's."],
        ["Claude App 风格用回 Claude 原本的深色配色；侧栏更紧凑；主区域没有边框，顶部的消息渐隐进标题行；整个标题行都能拖动窗口。", "Claude App style uses Claude's own dark palette, a more compact sidebar, and a frameless main area where messages fade out under the title row; the whole title row now drags the window."],
        ["布局固定下来：输入框、运行状态、状态行在 Agent 底部，任务类（任务清单、后台任务、子 Agent）在右侧栏。", "A fixed layout: the input, working status and status line sit at the bottom of the agent, and the task family (to-dos, background tasks, subagents) lives in the right side bar."],
        ["右侧栏的 Agent 一层跟着 Agent 走：当前标签页不是 Agent（设置、文件）时显示最近用的那个 Agent，标题上写着是哪个；一个 Agent 都没开时可以直接新建。", "The side bar's Agent level follows your agent: when the current tab isn't an agent (Settings, a file) it shows the most recent one and names it in the header, and with no agent open it offers New Agent."],
        ["macOS 和 Pure Terminal 风格暂停开发：在列表里标注出来，切换过去之前会提醒。", "Development of the macOS and Pure Terminal styles is paused: they're marked as such, and switching to them asks first."],
        ["Agents 视图里「新建 Agent」「新建文件夹」挪到 Paimon Code 那一组的标题旁边，Claude Code、Codex 的标题旁边是「新建会话」。", "In the Agents view, New Agent and New Folder now sit beside the Paimon Code heading, and Claude Code and Codex each get New Session beside theirs."],
        ["任务、后台任务、子 Agent 各组展开收起有动画并记住；运行时间原地走动，不再整块刷新。", "Task, background task and subagent sections animate when expanding or collapsing and remember their state, and running times tick in place instead of redrawing the whole list."],
      ],
      fixed: [
        ["修复余额小组件把金额显示成原始数值（例如 `-52826`）的问题，现在是 `-¥0.05` 这样的金额。", "Fixed the balance widget showing the raw value (for example `-52826`) instead of an amount like `-¥0.05`."],
        ["修复 macOS 风格下桌面一片漆黑、窗口和背景分不清的问题。", "Fixed the macOS-style desktop being pitch black, which made windows hard to tell apart from the background."],
        ["修复程序坞里最小化的窗口只显示成一个空白小图标的问题。", "Fixed minimized windows appearing as a blank tile in the Dock."],
        ["修复设置里切换分区时画面闪烁的问题。", "Fixed settings flickering when switching sections."],
        ["修复右键菜单勾选一项后会关掉再自动弹出来（闪一下）的问题：系统菜单选完就关，自绘菜单原地更新。", "Fixed context menus closing and popping back open after toggling an item: native menus now simply close, drawn menus update in place."],
        ["修复隐藏文件后列表下面还能滚出一大段空行的问题。", "Fixed lists scrolling into a long run of empty rows after hidden files were hidden."],
        ["修复在 macOS、Claude App、Pure Terminal 风格下，Agent 状态信息被送到看不见的状态栏里的问题。", "Fixed agent status info going to the hidden status bar in the macOS, Claude App and Pure Terminal styles."],
        ["修复 Claude Code 会话有时把同一段内容读两遍、显示重复的问题。", "Fixed Claude Code sessions sometimes reading and showing the same content twice."],
        ["修复把压缩后的摘要、命令输出这类系统内容当成你说的话显示的问题。", "Fixed compaction summaries and command output being shown as if you had typed them."],
        ["修复主题选「跟随系统」时读不到 macOS 的深浅色、切换没反应的问题。", "Fixed Follow System not picking up macOS's light or dark appearance."],
        ["修复 Agent Finder 的字号不跟随设置的问题。", "Fixed Agent Finder ignoring the font size setting."],
        ["修复 Claude App 风格下 Agent Finder 等页面顶部被渐隐盖住的问题：只有对话滚动时，消息在标题行下面淡出。", "Fixed the top of Agent Finder and other pages being faded in Claude App style; only scrolled conversation messages fade under the title row now."],
        ["修复图形界面里点别处输入框不失焦的问题。", "Fixed the GUI input keeping focus when you click elsewhere."],
        ["修复换深浅色后分段控件选中块颜色不对的问题；Claude App 风格的分段控件改成 Claude 那种收敛的样子。", "Fixed segmented controls keeping the wrong selection color after switching light/dark, and Claude App style now uses Claude's restrained segmented controls."],
        ["修复 Claude App 侧栏里没有 Claude Code 会话的问题。", "Fixed Claude Code sessions missing from the Claude App sidebar."],
      ],
    } },
    { date: "2026-09-27", ver: "0.2.1.0", items: {
      new: [
        ["改名 Vibing Studio，换了新图标；版本号改成 `x.y.z.构建号`。", "Renamed to Vibing Studio with a new icon; versions are now `x.y.z.build`."],
        ["VS Code 式的工作台：活动栏、侧栏、面板、状态栏，编辑组分屏，每组一条标签栏；标签页可以拖动排序、拖进分屏。", "A VS Code-style workbench: activity bar, side bar, panel and status bar, split editor groups with their own tab bars, and draggable tabs."],
        ["图形界面（GUI）的对话：和 Claude App 一样紧凑好看；和终端界面（TUI）用同一个 agent，随时切换。", "A graphical (GUI) conversation view as compact as the Claude app, sharing the same agent with the terminal (TUI) view."],
        ["原生的右键菜单和菜单栏；内嵌浏览器（`localhost` 调试就在标签页里）；Agent Finder 和 File Finder。", "Native context menus and menu bar, a built-in browser for `localhost` debugging, plus Agent Finder and File Finder."],
        ["键盘快捷方式编辑器、字体设置、状态栏（全局或每个标签页里）。", "A keyboard shortcuts editor, font settings, and a global or per-tab status line."],
      ],
      fixed: [
        ["修复有时打开 App 只有一个空白窗口的问题。", "Fixed the app sometimes opening to a blank window."],
        ["修复重新打开 App（点程序坞图标）时可能崩溃的问题。", "Fixed a crash when reopening the app from the Dock."],
      ],
    } },
  ];
  for (const release of LOG) {
    if (release.items.added) release.items.new = (release.items.new || []).concat(release.items.added);
  }
  function includePublicNotes(version, date) {
    const published = LOG.find(r => r.ver === version && !r.devBuild);
    if (published && !published.includeDevelopment) return;
    const index = LOG.findIndex(r => r.ver === version && r.devBuild);
    if (index < 0) return;
    const items = {new: [], improved: [], fixed: []};
    for (const r of LOG) {
      if (r.ver !== version || !r.devBuild) continue;
      for (const key of Object.keys(items)) items[key].push(...(r.items[key] || []));
    }
    if (published) {
      for (const key of Object.keys(items)) published.items[key] = [...(published.items[key] || []), ...items[key]];
    } else LOG.splice(index, 0, {ver:version, date:date.slice(0, 10), items});
  }
  // A public release can consolidate several daily development series.
  const publishedVersions = new Set(LOG.filter(r => !r.devBuild).flatMap(r => [r.ver, ...(r.includesDevVersions || [])]));
  LOG = LOG.filter(r => !r.devBuild || !publishedVersions.has(r.ver));
  var SECS = [["new", "新增", "New"], ["improved", "改进", "Improved"], ["fixed", "修复", "Fixed"]];
  var ICON = '<i class="st-ico st-i-svg"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1.8l1.5 3.4 3.7.4-2.8 2.5.8 3.6L8 9.9l-3.2 1.8.8-3.6L2.8 5.6l3.7-.4z"/></svg></i>';
  var inline = function (s) { return esc(s).replace(/`([^`]+)`/g, "<code>$1</code>"); };
  function dateOf(day) {
    if (!day || !en()) return day || "";
    return new Date(day + "T12:00:00").toLocaleDateString("en-US", {year:"numeric", month:"long", day:"numeric"});
  }
  // 只写了版本号、没写日期的条目：日期从 builds.json（部署时记的每一版的时间）取
  async function readBuilds() {
    const dir = window.TSU_UI_LOCAL?.dir;
    if (dir && window.TSU_LOCAL?.read) {
      await TSU_LOCAL.ready;
      const bytes = await TSU_LOCAL.read(dir + "/builds.json");
      return JSON.parse(new TextDecoder().decode(new Uint8Array(bytes)));
    }
    const response = await fetch("builds.json", {cache:"no-store"});
    return response.ok ? response.json() : {};
  }
  let buildsLoaded = false;
  const notesReady = readBuilds().then(builds => {
    for (const [version, date] of Object.entries(builds)) {
      if (/^\d+\.\d+\.\d+$/.test(version)) includePublicNotes(version, date);
    }
    for (const release of LOG) {
      const stamp = builds[releaseLabel(release)];
      if (stamp) {
        release.timestamp = Date.parse(stamp);
        if (!release.date) release.date = stamp.slice(0, 10);
      }
    }
  }).catch(() => {}).finally(() => { buildsLoaded = true; });
  function releaseLabel(r) {
    return r.ver + (r.devBuild ? " Dev " + r.devBuild : "");
  }
  const previousReleaseKey = "st-release-notes-previous";
  function historyStart() {
    const current = LOG[0];
    if (!current.devBuild) return 1; // A public release has its own consolidated notes.
    const previous = (localStorage.getItem(previousReleaseKey) || "").split("/")[0];
    const match = previous.match(/^(.+) Dev (\d+)$/);
    if (match && match[1] === current.ver) {
      const index = LOG.findIndex(r => r.ver !== current.ver || r.devBuild <= Number(match[2]));
      return index > 0 ? index : 1;
    }
    const index = LOG.findIndex(r => releaseLabel(r) === previous);
    return index > 0 ? index : 1;
  }
  function releaseDate(release) {
    if (!Number.isFinite(release.timestamp)) return dateOf(release.date);
    const d = new Date(release.timestamp);
    const pad = value => String(value).padStart(2, "0");
    const date = dateOf([d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-"));
    return date + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function divider(i, boundary) {
    if (i < 1) return "";
    if (i !== boundary) return '<hr class="cl-release-divider">';
    const text = tr("本次更新", "This update");
    return '<div class="cl-update-divider" role="separator" aria-label="' + esc(text) + '"><span>' + esc(text) + '</span></div>';
  }
  function releaseHeader(release, i) {
    return '<div class="cl-h"><span class="cl-ver">' + esc(releaseLabel(release)) + '</span><span class="cl-date">' + esc(releaseDate(release)) + '</span></div>';
  }
  function body(boundary) {
    return LOG.map(function (r, i) {
      return divider(i, boundary) + '<section class="cl-rel">' + releaseHeader(r, i) +
        SECS.filter(function (s) { return (r.items[s[0]] || []).length; }).map(function (s) {
          return '<div class="cl-sec">' + esc(tr(s[1], s[2])) + "</div><ul>" + r.items[s[0]].map(function (x) { return "<li>" + inline(en() ? x[1] : x[0]) + "</li>"; }).join("") + "</ul>";
        }).join("") + "</section>";
    }).join("");
  }
  function tuiMode() { return !root.classList.contains("st-gui") && !root.classList.contains("st-os-claude"); }
  function renderContents(host, withTitle) {
    var language = en(), light = window.TSU_TERM.termLight(), tui = tuiMode();
    var boundary = historyStart();
    var key = [LOG.length, language, light, tui, withTitle, boundary, buildsLoaded].join("|");
    if (host.notesKey === key) return;
    host.notesKey = key;
    if (!buildsLoaded) notesReady.then(() => { if (host.isConnected && host.notesKey === key) renderContents(host, withTitle); });
    const title = tr("更新内容", "Release Notes");
    const box = document.createElement("div");
    box.className = tui ? "cl-tui" : withTitle ? "cl cl-page" : "cl cl-scroll";
    box.tabIndex = 0;
    box.setAttribute("aria-label", title);
    box.innerHTML = (withTitle ? '<h1 class="st-page-heading">' + esc(title) + '</h1>' : "") +
      '<div class="cl-list">' + body(boundary) + '</div>';
    host.replaceChildren(box);
  }
  // ---- Claude App、Pure Terminal：盖在窗口上的卡片 ----
  var cur = null, curM = null;
  // Claude App 风格：放进共用的模态层（STUDIO.modal）——底下的 App 标成 inert、焦点关掉时还回去、原生网页被盖住就藏起来；Pure Terminal 照旧
  function close() { if (!cur) return; var w = cur, M = curM; cur = null; curM = null; w.classList.add("out"); setTimeout(function () { if (M && S && S.modal) S.modal.close(M); else w.remove(); }, 160); document.removeEventListener("keydown", onKey, true); }
  function onKey(e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } }
  function modal() {
    if (cur) return;
    cur = document.createElement("div");
    cur.className = "cl-wrap";
    cur.innerHTML = '<div class="cl-modal" role="dialog" aria-modal="true" aria-label="' + esc(tr("更新内容", "What's new")) + '"><div class="cl-top"><b>' + esc(tr("更新内容", "What's new")) +
      '</b><button type="button" class="cl-x" aria-label="' + esc(tr("关闭", "Close")) + '"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button></div><div class="cl-content"></div></div>';
    cur.addEventListener("mousedown", function (e) { if (e.target === cur) close(); });
    cur.querySelector(".cl-x").addEventListener("click", close);
    if (root.classList.contains("st-os-claude") && S && S.modal) curM = S.modal.open(cur, { cls: "cl-layer", onBackdrop: close }); else document.body.appendChild(cur);
    document.addEventListener("keydown", onKey, true);
    renderContents(cur.querySelector(".cl-content"), false);
    cur.querySelector(".cl-x").focus();
  }
  // ---- VS Code：标签页；macOS：窗口 ----
  if (S && S.pages) S.pages.changelog = {
    title: function (version) { return tr("更新内容", "Release Notes") + (version ? " · " + version : ""); },
    address: function () { return "changelog.local.paimon"; },
    icon: function () { return ICON; },
    render: function (host) { renderContents(host, true); },
    detach: function (host) { delete host.notesKey; },
    focus: function (host) { host.querySelector(".cl-tui")?.focus({preventScroll:true}); },
  };
  function open(tw) {
    var T = window.TSU_TERM;
    tw = tw || (T && T.front ? T.front() : null);
    if (root.classList.contains("st-os-vscode") && tw && S && S.openPage) {
      var hit = null;
      tw.ws.all().forEach(function (p) { if (!hit && p.program && p.program.page === "changelog") hit = p; });
      if (hit) tw.ws.show(hit); else S.openPage(tw, "changelog", null);
      return;
    }
    if (root.classList.contains("st-macos") && tw && S && S.showPage) { S.showPage(tw, "changelog", null); return; }
    modal();
  }
  if (S && S.command) S.command("help.whatsNew", { title: "更新内容", run: function (tw) { open(tw); } }); // 英文界面由 i18n 译成 What's New
  async function afterUpdate(tw, returning) {
    const release = await S.loadedRelease;
    if (!release) return;
    const native = window.nadosNative;
    let build = "";
    if (native?.call) {
      try { build = (await native.call("info"))?.build || ""; } catch { /* The UI manifest still identifies this update. */ }
    }
    const revision = release.devBuild ? releaseLabel({ver:release.version, devBuild:release.devBuild}) : [release.version, release.build || "", build].join("/");
    const key = "st-release-notes-seen", previous = localStorage.getItem(key);
    if (previous === revision) return;
    if (previous || returning) {
      const last = (previous || "").split("/")[0];
      // Older releases kept their four-part distribution number in the seen marker.
      const legacy = /^0\.2\.8\.(\d+)$/.exec(last);
      localStorage.setItem(previousReleaseKey, legacy && +legacy[1] <= 13 ? "0.2.9 Dev " + legacy[1] : last);
      const mode = (S && S.getv ? S.getv("afterUpdateChangelog") : null) || "background";
      if (mode !== "off") {
        const version = releaseLabel({ver:release.version, devBuild:release.devBuild});
        const existing = tw.ws.all().find(p => p.program?.page === "changelog");
        const bg = mode === "background";
        const pane = existing || S.openPage(tw, "changelog", version, bg ? { background: true } : undefined);
        if (!pane) return;
        if (existing) {
          existing.program.go(version);
          if (!bg) tw.ws.show(existing);
        }
        pane.program.updateNotice = true;
        pane.program._updateNoticeSeen = !bg;
        tw.ws.syncTitles();
      }
    }
    localStorage.setItem(key, revision);
  }
  window.TSU_CHANGELOG = { afterUpdate, open: open, close: close, latest: LOG[0].ver, entries: LOG };
  document.dispatchEvent(new Event("st-changelog-ready"));
})();
