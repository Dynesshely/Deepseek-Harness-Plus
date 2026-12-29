<div align="center">
  <img src="docs/poster.svg" alt="Draggable Files —— 把文件从 DeepSeek Harness 里拖出去" width="100%" />
</div>

# Draggable Files

[DeepSeek Harness][dsh] 的插件，让界面上已经显示出来的文件变成可拖拽的。
工作区文件树里的一行、回合交付或变更的文件卡片、对话里打印的路径，都可以拖进输入框变成附件，
或拖到别的应用里变成真实文件。

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-3da639.svg" /></a>
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-4b5563.svg" />
  <img alt="DeepSeek Harness plugin" src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-4f6bff.svg" />
  <img alt="No dependencies" src="https://img.shields.io/badge/runtime%20dependencies-none-6b7280.svg" />
</p>

<p align="center">
  <img alt="GitHub stars" src="https://img.shields.io/github/stars/Dynesshely/dsh-plugin-dragable?style=flat-square" />
  <img alt="Last commit" src="https://img.shields.io/github/last-commit/Dynesshely/dsh-plugin-dragable?style=flat-square" />
  <img alt="Pull requests welcome" src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square" />
  <img alt="Issues" src="https://img.shields.io/github/issues/Dynesshely/dsh-plugin-dragable?style=flat-square" />
</p>

## 能力

- **六个表面，同一个手势。** 工作区文件树的行、回合交付的文件卡片、回合的变更文件卡片
  （开启代码 diff 显示时）、助手消息里的 Markdown 文件链接与行内代码路径、用户消息里的 `@路径` 提及，都可以作为拖拽源。
- **拖出应用。** 走桌面端原生拖放，落到资源管理器、访达、编辑器、聊天窗口的效果，
  与从别的应用里拖文件一样。
- **拖进输入框。** 落到输入框时作为附件，而不是贴一条路径。
- **复制文件（Windows 桌面）。** 文件右键菜单里多一项 **复制文件**：把真实文件
  （文件拖放列表，不是路径或内容）放进 Windows 系统剪贴板，可在资源管理器里粘贴。
  它只出现在 Harness 已经接入 `file` 右键菜单的表面，并且只在 Host 路由报告支持时出现。
- **Alt + 拖 移动文件（需配套侧栏）。** 按住 Alt 时拖拽留在页面里，只发布路径载荷
  （`application/x-dsh-path`），由实现了 drop 侧的侧栏把文件移到目录而不是上传。
  Harness 自带的文件树与 `dsh-better-sidebar` 0.36.0 都不接受这种载荷，所以用它们时
  这个手势不会有任何效果。
- **失败复用 Harness 自己的提示。** 不另建一套 toast、不自带错误 UI。
- **卸载时自行清理（有一点例外）。** 生效期间，被认领的行会加上 `draggable="true"`、
  一个 `data-dragable` 标记和一条注入的光标样式；卸载时移除它们。这些元素原有的
  `draggable` 值会被覆盖且不会恢复。插件不新增 Host 服务、不写会话事件、不增加工具；
  唯一的 Host 新增是 **复制文件** 使用的一条受 Connection 鉴权的本地路由。

## 要求

- **DeepSeek Harness** 桌面版（Web 版也可）。插件驱动应用自带的文件传输服务，不需要额外守护进程。
- **复制文件** 需要 Windows 桌面版：Host 路由使用 Windows PowerShell 5.1 的 `Set-Clipboard`；
  Web 版与其他平台不显示该项。
- 其余都不需要：没有构建步骤、没有运行时依赖、没有配置项。

## 安装

插件是一个本地 bundle。

1. 在 Harness 里打开 **插件** → **添加插件**，选中本仓库目录。
2. 在插件列表里启用 **文件拖拽**。

用带 plugin manager 工具的 agent 会话：

```text
plugin_manager install_bundle target=<本仓库的绝对路径>
```

Alt+拖 移动只在接受页面内移动载荷（`application/x-dsh-path`）的侧栏里生效。Harness 自带的
文件树和 `dsh-better-sidebar` 0.36.0 都没有实现 drop 那一半——该版本的 drop 处理只响应
原生 `Files`——所以用现在发布的侧栏时，Alt+拖 不会有任何效果。

## 用法

| 想做什么 | 怎么做 |
| --- | --- |
| 把文件加进输入框 | 把那一行拖到输入框上 |
| 把文件放到桌面 / 编辑器里 | 把那一行拖出窗口 |
| 把文件移到工作区另一个目录 | 按住 **Alt** 拖到目录行上（需侧栏接受移动载荷，见安装说明） |
| 把真实文件复制到系统剪贴板 | 右键文件（例如回合交付的文件卡片）→ **复制文件**，再到资源管理器粘贴 |

普通拖拽是**原生文件拖放**，所以它在页面内的任何落点都会被当成"外部文件"。
这正是"侧栏内移动"要单独用一个手势的原因：两者不可能是同一次拖拽。

**复制文件** 是仅 Windows 桌面可用的菜单项。它出现在 Harness 共享的 `file` 右键菜单里——
回合交付的文件卡片、工作区文件树、行内文件 chip、`@文件` 提及、文本预览——前提是 Host 报告支持。
rc.5 的变更文件卡片本身没有右键菜单，所以不会有这一项。剪贴板里是真实文件（文件拖放列表），
不是路径或文件内容。

## 工作原理

Harness 自带文件传输服务（`ctx.fileDrag`，来自 `@deepseek-ai/dsh-client-ui-file-drag`），
负责把准备好的文件交给原生拖放或浏览器 `DownloadURL`。这个服务只为图片提供来源，
本插件补上其余来源：

1. **识别。** 用 Harness 或侧栏自己打印的标记：工作区树的 `data-files-path`、被替换侧栏的行
   `title`、文件卡片与行内代码 chip 的 `title`、提及的 `data-ref-chip="file"`、变更文件卡片
   按钮 `aria-describedby` 指向的隐藏路径，以及 Markdown 文件链接按钮的 `fileLink` 类名片段与 `title`。
2. **归属。** 从行最近的 `data-sidebar-right-session` 或 `data-conversation-session` 容器取会话；
   绝对路径则由工作目录包含它的那个会话来授权。容器已锚定的相对路径只在该会话里解析；
   只有没有锚点的相对路径才会询问所有会话，并在结果有歧义时拒绝。
   Windows 盘符前误带的前导斜杠（例如 Markdown 目标里的 `/D:/dir/file.exe`）会先去掉，
   再用于路径分类、会话匹配、读取或交给 Host。
3. **读取。** 字节来自公开的 `remote.workspaceFiles`。不在任何工作区内的绝对路径同样可读——
   工作区 API 只对目录列举做边界限制。
4. **拖拽。** `ctx.fileDrag.actions.prepare()` 准备传输，`dragstart` 启动它；原生分支返回
   `false` 表示由系统接管，浏览器分支则携带字节。已准备的传输只在行仍指向同一路径、
   同一会话时复用。
5. **复制文件。** `dragable.file` 右键菜单贡献先 `GET /api/dragable.copy-file` 询问 Host 是否支持，
   只有支持时才给出 **复制文件**。执行时 POST `{ sessionId, path }`；Host 通过该会话的工作区
   scope 解析路径、stat 并确认结果位于该会话的工作区根目录内，再把绝对路径交给 Windows
   PowerShell 的 `Set-Clipboard`。路由位于 Connection 的鉴权 fetch 注册表内，响应不回显路径。

## 兼容性

- **Harness 自带的文件树** —— 通过 `data-files-path` 识别。
- **`dsh-better-sidebar`** —— 通过行 `title` 识别（这个包自己画树）。
- **变更文件卡片** —— 通过 Host 给按钮打印的 `aria-describedby` 隐藏路径识别（开启代码 diff 显示时出现）。
- **Alt+拖 移动** 需要侧栏实现 drop 侧；Harness 自带文件树与 `dsh-better-sidebar` 0.36.0 都没有。
  本仓库只负责发出载荷（`application/x-dsh-path`）。
- **复制文件** —— 仅 Windows 桌面，且只在 Host 已绑定 `file` 右键菜单的表面（回合交付文件卡片、
  工作区文件树、行内文件 chip、`@文件` 提及、文本预览）。rc.5 的变更文件卡片没有右键菜单，
  不会出现该项。

## 项目结构

```
dsh-plugin-dragable/
├── client.js            浏览器半边：识别、手势、右键菜单、Alt 拖拽载荷
├── copy-file.js         Host 路由：把已校验的文件复制到 Windows 剪贴板
├── index.js             Host 入口：重新导出 copy-file.js
├── cordis.patch.yml     profile bundle 补丁层
├── locale/              插件列表里的标题与描述（en、zh）
├── icon.svg             插件列表图标
├── docs/poster.svg      README 头图
├── test/                Node 测试：基于假 DOM 的手势检查与测试夹具
├── README.md
├── README.zh.md
└── package.json
```

## 设计上的限制

- **文件夹拖不出。** 桌面桥授权的是文件*内容*，文件夹没有内容。被替换的侧栏如果分不出
  文件与文件夹，它的文件夹行起初仍会被列为可拖；等到 Host 以 `workspace-file/not-regular-file`
  拒绝读取后，插件会在该行仍指向同一绝对路径期间撤掉它的可拖态。所以这种行第一次拖不会有反应，
  之后也不再显示抓手光标。被替换侧栏里损坏符号链接的行，`title` 在路径后会带一段说明；
  插件按完整 title 读取，因此这次拖拽会安全失败，而不是读一条被截断的路径。
- **单文件 32 MiB。** 超过 Host `maxFileBytes` 上限时读取失败，这次尝试由 Harness 的
  file-drag 提示（通用本地化文案）报告。
- **某一行第一次拖拽仍可能被取消。** 读取在按下的指针于该行移动超过 3 px（低于浏览器自身的起拖
  阈值）时开始，或按住不动约 100 ms 后开始，取先到者；抖动不足 3 px 的普通点击不会读取文件。
  `dragstart` 是同步触发的，仍可能早于读取完成（快速甩动、Host 读取较慢）；这次拖拽会被放弃
  （不弹提示）。只有在行内松手时，准备好的文件才保留给同一行的下一次按下——在行外松手或窗口
  失焦会丢弃它，下一次按下会重新读取。如果读取随后失败，会立即通过提示报告。
- **行内代码 chip 按形状识别。** `[data-chat-flow] code > button[title]` 一律当作文件路径。
  当前安装的 Harness 只在对文件提及解析器命中的行内代码 token 上渲染这个按钮；它没有别的标记，
  未来若有同形状的无关按钮，会被当成路径尝试并读取失败。
- **Markdown 文件链接按 CSS Modules 类名片段识别。** 当前 Harness（0.3.0-rc.5）
  把它渲染为 `[data-chat-flow] button[title]`，类名 token 以 `fileLink` 结尾，
  `title` 是解析后的路径；未来构建若改掉该类名，需要同步更新这条规则。
  带预览且不再输出 `title` 的 Markdown 图像链接仍由宿主图片拖拽处理。
- **复制文件仅限 Windows 桌面。** 需要 Host 路由与 Windows PowerShell 5.1（`Set-Clipboard -LiteralPath`）；
  Web 版与其他平台不显示该项。只接受位于该会话工作区根目录内的文件——解析出的路径在工作区外
  会以 403 拒绝。剪贴板里是文件拖放列表，不是路径或字节内容。rc.5 的变更文件卡片没有右键菜单，
  无法提供该项。
- **Web profile。** 没有桌面桥时浏览器用 `DownloadURL` 承载，接收方是否接受取决于浏览器。

## 测试

在本包目录下运行：

```sh
node --test test/*.test.js
```

测试用一棵极小的假 DOM 加载 `client.js`，不需要浏览器或正在运行的 Harness；Host 路由测试注入
假的 workspace 与剪贴板函数，不会调用 PowerShell 或真实剪贴板。`node --check` 各 JS 文件做语法检查。

## 许可

MIT，见 [LICENSE](LICENSE)。

[dsh]: https://github.com/deepseek-ai/deepseek-harness