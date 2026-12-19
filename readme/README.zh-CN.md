<div align="center">
  <a href="https://github.com/Dynesshely/Deepseek-Harness-Plus">
    <img src="../docs/assets/hero.png" alt="DeepSeek Harness Plus —— 六个插件，一个维护入口" width="100%">
  </a>
</div>

<h1 align="center">DeepSeek Harness Plus</h1>

<p align="center">
  Dynesshely 自研 <a href="https://github.com/deepseek-ai/deepseek-harness">DeepSeek Harness</a> 插件的 monorepo。
</p>

<!-- languages:start -->
<p align="center">
  <a href="#deepseek-harness-plus"><picture><source media="(prefers-color-scheme: dark)" srcset="../docs/images/languages/zh-CN-active-dark.svg"><img src="../docs/images/languages/zh-CN-active-light.svg" alt="简体中文" height="32"></picture></a>
  <a href="../README.md"><picture><source media="(prefers-color-scheme: dark)" srcset="../docs/images/languages/en-inactive-dark.svg"><img src="../docs/images/languages/en-inactive-light.svg" alt="English" height="32"></picture></a>
</p>
<!-- languages:end -->

<p align="center">
  <a href="https://github.com/Dynesshely/Deepseek-Harness-Plus/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Dynesshely/Deepseek-Harness-Plus/actions/workflows/ci.yml/badge.svg"></a>
  <a href="../LICENSE"><img alt="许可证：MIT" src="https://img.shields.io/badge/license-MIT-3da639?style=flat-square"></a>
  <img alt="Node.js 20+" src="https://img.shields.io/badge/node-20%2B-339933?style=flat-square&logo=node.js&logoColor=white">
  <img alt="pnpm 9" src="https://img.shields.io/badge/pnpm-9-F69220?style=flat-square&logo=pnpm&logoColor=white">
  <img alt="6 个插件" src="https://img.shields.io/badge/plugins-6-4d8dff?style=flat-square">
</p>

> [!NOTE]
> **这不是一个合并后的插件。** 下面的每个包仍然是独立的 DSH bundle 和 plugin row。这个仓库共享的是维护、CI 和代码风格，而不是运行时生命周期。这里没有 `dsh-plugin-plus` 这个 row。

## 插件

| 插件 | 功能 | 安装路径 | 许可证 |
| :--- | :--- | :--- | :--- |
| <img src="../packages/dsh-plugin-wakatime/icon.svg" width="20" alt=""> **[WakaTime](../packages/dsh-plugin-wakatime/README.md)**<br><sub>`dsh-plugin-wakatime`</sub> | 把 AI 编程时间上报到 WakaTime，并提供本地用量页面。 | `packages/dsh-plugin-wakatime` | [MIT](../packages/dsh-plugin-wakatime/LICENSE) |
| <img src="../packages/dsh-plugin-portara/icon.svg" width="20" alt=""> **[Portara](../packages/dsh-plugin-portara/README.md)**<br><sub>`dsh-plugin-portara`</sub> | 直接在对话流中显示每条回复的网关路由。 | `packages/dsh-plugin-portara` | [MIT](../packages/dsh-plugin-portara/LICENSE) |
| <img src="../packages/dsh-plugin-notify/session-notifier/icon.svg" width="20" alt=""> **[Session Notifier](../packages/dsh-plugin-notify/session-notifier/README.md)**<br><sub>`dsh-session-notifier`</sub> | 会话真正需要你时，播放提示音并发送桌面通知。 | `packages/dsh-plugin-notify/session-notifier` | [MIT](../packages/dsh-plugin-notify/LICENSE) |
| <img src="../packages/dsh-plugin-btw/icon.svg" width="20" alt=""> **[BTW](../packages/dsh-plugin-btw/README.md)**<br><sub>`dsh-plugin-btw`</sub> | 用 `/btw` 在右侧栏开启侧线程，不碰主上下文。 | `packages/dsh-plugin-btw` | [MIT](../packages/dsh-plugin-btw/LICENSE) |
| <img src="../packages/dsh-plugin-dragable/icon.svg" width="20" alt=""> **[Draggable Files](../packages/dsh-plugin-dragable/README.md)**<br><sub>`dsh-plugin-dragable`</sub> | 让工作区文件行、文件卡片、对话路径和 `@` 提及都可以拖拽。 | `packages/dsh-plugin-dragable` | [MIT](../packages/dsh-plugin-dragable/LICENSE) |
| <img src="../packages/dsh-plugin-endurance/icon.svg" width="20" alt=""> **[Endurance](../packages/dsh-plugin-endurance/README.md)**<br><sub>`dsh-plugin-endurance`</sub> | 用收敛检查守住长任务，直到真正稳定。 | `packages/dsh-plugin-endurance` | [MIT](../packages/dsh-plugin-endurance/LICENSE) |

## 插件卡片

点击卡片打开对应插件的 README。

<table>
<tr>
<td width="50%" valign="top">
<a href="../packages/dsh-plugin-wakatime/README.md"><img src="../packages/dsh-plugin-wakatime/icon.svg" width="40" height="40" alt="WakaTime 图标"></a><br>
<b><a href="../packages/dsh-plugin-wakatime/README.md">WakaTime</a></b><br>
<sub><code>dsh-plugin-wakatime</code></sub><br><br>
把 AI 编程时间上报到 WakaTime，并提供本地用量页面。<br><br>
<sub><a href="../packages/dsh-plugin-wakatime/LICENSE">MIT</a> · <a href="../packages/dsh-plugin-wakatime/README.md">打开 README →</a></sub>
</td>
<td width="50%" valign="top">
<a href="../packages/dsh-plugin-portara/README.md"><img src="../packages/dsh-plugin-portara/icon.svg" width="40" height="40" alt="Portara 图标"></a><br>
<b><a href="../packages/dsh-plugin-portara/README.md">Portara</a></b><br>
<sub><code>dsh-plugin-portara</code></sub><br><br>
直接在对话流中显示每条回复的网关路由。<br><br>
<sub><a href="../packages/dsh-plugin-portara/LICENSE">MIT</a> · <a href="../packages/dsh-plugin-portara/README.md">打开 README →</a></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="../packages/dsh-plugin-notify/session-notifier/README.md"><img src="../packages/dsh-plugin-notify/session-notifier/icon.svg" width="40" height="40" alt="Session Notifier 图标"></a><br>
<b><a href="../packages/dsh-plugin-notify/session-notifier/README.md">Session Notifier</a></b><br>
<sub><code>dsh-session-notifier</code></sub><br><br>
会话真正需要你时，播放提示音并发送桌面通知。<br><br>
<sub><a href="../packages/dsh-plugin-notify/LICENSE">MIT</a> · <a href="../packages/dsh-plugin-notify/session-notifier/README.md">打开 README →</a></sub>
</td>
<td width="50%" valign="top">
<a href="../packages/dsh-plugin-btw/README.md"><img src="../packages/dsh-plugin-btw/icon.svg" width="40" height="40" alt="BTW 图标"></a><br>
<b><a href="../packages/dsh-plugin-btw/README.md">BTW</a></b><br>
<sub><code>dsh-plugin-btw</code></sub><br><br>
用 <code>/btw</code> 在右侧栏开启侧线程，不碰主上下文。<br><br>
<sub><a href="../packages/dsh-plugin-btw/LICENSE">MIT</a> · <a href="../packages/dsh-plugin-btw/README.md">打开 README →</a></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="../packages/dsh-plugin-dragable/README.md"><img src="../packages/dsh-plugin-dragable/icon.svg" width="40" height="40" alt="Draggable Files 图标"></a><br>
<b><a href="../packages/dsh-plugin-dragable/README.md">Draggable Files</a></b><br>
<sub><code>dsh-plugin-dragable</code></sub><br><br>
让工作区文件行、文件卡片、对话路径和 <code>@</code> 提及都可以拖拽。<br><br>
<sub><a href="../packages/dsh-plugin-dragable/LICENSE">MIT</a> · <a href="../packages/dsh-plugin-dragable/README.md">打开 README →</a></sub>
</td>
<td width="50%" valign="top">
<a href="../packages/dsh-plugin-endurance/README.md"><img src="../packages/dsh-plugin-endurance/icon.svg" width="40" height="40" alt="Endurance 图标"></a><br>
<b><a href="../packages/dsh-plugin-endurance/README.md">Endurance</a></b><br>
<sub><code>dsh-plugin-endurance</code></sub><br><br>
用收敛检查守住长任务，直到真正稳定。<br><br>
<sub><a href="../packages/dsh-plugin-endurance/LICENSE">MIT</a> · <a href="../packages/dsh-plugin-endurance/README.md">打开 README →</a></sub>
</td>
</tr>
</table>

## 为什么采用这个布局

- **一个维护入口** —— 一条 CI workflow、一个 lockfile、一种代码风格、一个审查改动的地方。
- **独立插件** —— 每个包保留自己的 manifest、client 产物、配置、测试和 plugin row。
- **不混合权限** —— host-only 的 Endurance 工具和 client-only 的 Draggable DOM 层永远不会被打进同一个 UI 插件。
- **统一的 banner 规格** —— 所有插件 banner 都使用 1600×600 画布和直角边框。

## 安装

需要 Node.js >= 20 和 pnpm 9。克隆仓库并安装一次 workspace：

```bash
git clone https://github.com/Dynesshely/Deepseek-Harness-Plus.git
cd Deepseek-Harness-Plus
pnpm install
```

然后通过 DeepSeek Harness 的 Plugin Manager（或 `plugin_manager` 的 `install_bundle`）安装需要的包目录。使用上表的 **安装路径** 列。

本地目录安装是链接：DSH 不会替你安装 bundle 的依赖。因此需要先执行上面的 workspace 安装 —— `dsh-plugin-wakatime` 依赖 `@deepseek-ai/schemastery`。

## 仓库结构

```text
packages/
├── dsh-plugin-wakatime/        # WakaTime 心跳 + 用量页面
├── dsh-plugin-portara/         # 对话流里的网关路由卡片
├── dsh-plugin-notify/          # Session Notifier 仓库
│   └── session-notifier/       # 可安装的 dsh-session-notifier bundle
├── dsh-plugin-btw/             # /btw 侧线程
├── dsh-plugin-dragable/        # 把文件拖出 DSH
└── dsh-plugin-endurance/       # 长任务的收敛检查
```

## 开发

```bash
pnpm install
pnpm test      # 每个包的 test 脚本
pnpm check     # 有定义 check 的包执行语法检查
```

CI 会在每次 push 和 pull request 时，用 Node.js 20 和 22 运行相同的命令。

## 迁移

这六个插件原本在独立仓库中。那些仓库已经归档，它们的 README 指向这里。每个原仓库的 Git 历史都保留在这个 monorepo 中。

- `dsh-plugin-remote` 保持独立：它是一个 AGPL-3.0-only 应用，而不是一个小的 MIT 插件包。
- 上游插件的 fork 不在这个 monorepo 中。
- `dsh-plugin-notify` 内的包保留原来的嵌套位置 `session-notifier/`。

## 许可证

[MIT](../LICENSE) © Dynesshely
