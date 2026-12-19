<div align="center">
  <img src="docs/poster.svg" alt="Draggable Files —— 把文件从 DeepSeek Harness 里拖出去" width="100%" />
</div>

# Draggable Files

[DeepSeek Harness][dsh] 的插件，让界面上已经显示出来的文件变成可拖拽的。
工作区文件树里的一行、回合交付的文件卡片、对话里打印的路径，都可以拖进输入框变成附件，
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

- **四个表面，同一个手势。** 工作区文件树的行、回合交付的文件卡片、助手消息里的行内代码路径、
  用户消息里的 `@路径` 提及，都可以作为拖拽源。
- **拖出应用。** 走桌面端原生拖放，落到资源管理器、访达、编辑器、聊天窗口的效果，
  与从别的应用里拖文件一样。
- **拖进输入框。** 落到输入框时作为附件，而不是贴一条路径。
- **Alt + 拖 在侧栏内移动文件。** 按住 Alt 时拖拽留在页面里，侧栏把"落到目录行上"
  理解为**移动**而不是上传。见[在侧栏内部移动文件](#在侧栏内部移动文件)。
- **失败复用 Harness 自己的提示。** 不另建一套 toast、不自带错误 UI。
- **不留痕迹。** 插件只加一个 `draggable` 属性和一条光标样式，卸载时全部移除；
  不新增 Host 服务、不写会话事件、不增加工具。

## 要求

- **DeepSeek Harness** 桌面版（Web 版也可）。插件驱动应用自带的文件传输服务，不需要额外守护进程。
- 其余都不需要：没有构建步骤、没有运行时依赖、没有配置项。

## 安装

插件是一个本地 bundle。

1. 在 Harness 里打开 **插件** → **添加插件**，选中本仓库目录。
2. 在插件列表里启用 **文件拖拽**。

用带 plugin manager 工具的 agent 会话：

```text
plugin_manager install_bundle target=<本仓库的绝对路径>
```

要让 Alt+拖 的移动生效，拥有文件树的那个侧栏必须接受这种页面内移动载荷。
`dsh-better-sidebar` 接受（它的仓库里有 drop 那一半）；Harness 自带的文件树不接受。

## 用法

| 想做什么 | 怎么做 |
| --- | --- |
| 把文件加进输入框 | 把那一行拖到输入框上 |
| 把文件放到桌面 / 编辑器里 | 把那一行拖出窗口 |
| 把文件移到工作区另一个目录 | 按住 **Alt** 拖到目录行上 |

普通拖拽是**原生文件拖放**，所以它在页面内的任何落点都会被当成"外部文件"。
这正是"侧栏内移动"要单独用一个手势的原因：两者不可能是同一次拖拽。

## 工作原理

Harness 自带文件传输服务（`ctx.fileDrag`，来自 `@deepseek-ai/dsh-client-ui-file-drag`），
负责把准备好的文件交给原生拖放或浏览器 `DownloadURL`。这个服务只为图片提供来源，
本插件补上其余来源：

1. **识别。** 用 Harness 或侧栏自己打印的标记：工作区树的 `data-files-path`、被替换侧栏的行
   `title`、文件卡片与行内代码 chip 的 `title`、提及的 `data-ref-chip="file"`。
2. **归属。** 从行所在的 `data-sidebar-right-session` 容器取会话；绝对路径则由工作目录包含它的
   那个会话来授权。
3. **读取。** 字节来自公开的 `remote.workspaceFiles`。不在任何工作区内的绝对路径同样可读——
   工作区 API 只对目录列举做边界限制。
4. **拖拽。** `ctx.fileDrag.actions.prepare()` 准备传输，`dragstart` 启动它；原生分支返回
   `false` 表示由系统接管，浏览器分支则携带字节。

## 兼容性

- **Harness 自带的文件树** —— 通过 `data-files-path` 识别。
- **`dsh-better-sidebar`** —— 通过行 `title` 识别（这个包自己画树）。
- **Alt+拖 移动** 需要侧栏实现 drop 侧；本仓库只负责发出载荷（`application/x-dsh-path`）。

## 项目结构

```
dsh-plugin-dragable/
├── client.js            浏览器半边：识别、手势、Alt 拖拽载荷
├── index.js             Host 半边（惰性，仅让 bundle 有自己的一行）
├── cordis.patch.yml     profile bundle 补丁层
├── locale/              插件列表里的标题与描述（en、zh）
├── icon.svg             插件列表图标
├── docs/poster.svg      README 头图
├── README.md
├── README.zh.md
└── package.json
```

## 设计上的限制

- **文件夹拖不出。** 桌面桥授权的是文件*内容*，文件夹没有内容。被替换的侧栏如果分不出
  文件与文件夹，它的文件夹行看起来也能拖；拖它不会有任何反应，也不会弹提示。
- **单文件 32 MiB。** 超过 Host `maxFileBytes` 上限时，由 Harness 自己的提示拒绝。
- **某一行第一次拖拽可能被取消。** 读取在指针按住约 100 ms 后才开始，而 `dragstart` 是同步触发的，
  所以第一次拖拽可能早于读取完成而被静默放弃；准备好的文件会保留给下一次按同一行。
- **裸 markdown 链接不算表面。** 只识别 Harness 自己渲染成文件 chip 的路径。
- **Web profile。** 没有桌面桥时浏览器用 `DownloadURL` 承载，接收方是否接受取决于浏览器。

## 许可

MIT，见 [LICENSE](LICENSE)。

[dsh]: https://github.com/deepseek-ai/deepseek-harness
