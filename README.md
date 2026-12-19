<div align="center">
  <a href="https://github.com/Dynesshely/Deepseek-Harness-Plus">
    <img src="docs/assets/hero.png" alt="DeepSeek Harness Plus — six plugins, one maintenance home" width="100%">
  </a>
</div>

<h1 align="center">DeepSeek Harness Plus</h1>

<p align="center">
  A monorepo for Dynesshely's self-developed <a href="https://github.com/deepseek-ai/deepseek-harness">DeepSeek Harness</a> plugins.
</p>

<!-- languages:start -->
<p align="center">
  <a href="readme/README.zh-CN.md"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/languages/zh-CN-inactive-dark.svg"><img src="docs/images/languages/zh-CN-inactive-light.svg" alt="简体中文" height="32"></picture></a>
  <a href="#deepseek-harness-plus"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/languages/en-active-dark.svg"><img src="docs/images/languages/en-active-light.svg" alt="English" height="32"></picture></a>
</p>
<!-- languages:end -->

<p align="center">
  <a href="https://github.com/Dynesshely/Deepseek-Harness-Plus/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Dynesshely/Deepseek-Harness-Plus/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-3da639?style=flat-square"></a>
  <img alt="Node.js 20+" src="https://img.shields.io/badge/node-20%2B-339933?style=flat-square&logo=node.js&logoColor=white">
  <img alt="pnpm 9" src="https://img.shields.io/badge/pnpm-9-F69220?style=flat-square&logo=pnpm&logoColor=white">
  <img alt="6 plugins" src="https://img.shields.io/badge/plugins-6-4d8dff?style=flat-square">
</p>

> [!NOTE]
> **Not a combined plugin.** Each package below is still an independent DSH bundle and plugin row. This repository shares maintenance, CI, and house style — not runtime lifecycle. There is no `dsh-plugin-plus` row.

## Plugins

| Plugin | What it does | Install path | License |
| :--- | :--- | :--- | :--- |
| <img src="packages/dsh-plugin-wakatime/icon.svg" width="20" alt=""> **[WakaTime](packages/dsh-plugin-wakatime/README.md)**<br><sub>`dsh-plugin-wakatime`</sub> | Reports AI coding time to WakaTime and ships a local usage page. | `packages/dsh-plugin-wakatime` | [MIT](packages/dsh-plugin-wakatime/LICENSE) |
| <img src="packages/dsh-plugin-portara/icon.svg" width="20" alt=""> **[Portara](packages/dsh-plugin-portara/README.md)**<br><sub>`dsh-plugin-portara`</sub> | Shows the gateway route behind each reply, directly in the chat stream. | `packages/dsh-plugin-portara` | [MIT](packages/dsh-plugin-portara/LICENSE) |
| <img src="packages/dsh-plugin-notify/session-notifier/icon.svg" width="20" alt=""> **[Session Notifier](packages/dsh-plugin-notify/session-notifier/README.md)**<br><sub>`dsh-session-notifier`</sub> | Chimes and raises a desktop notification when a session genuinely needs you. | `packages/dsh-plugin-notify/session-notifier` | [MIT](packages/dsh-plugin-notify/LICENSE) |
| <img src="packages/dsh-plugin-btw/icon.svg" width="20" alt=""> **[BTW](packages/dsh-plugin-btw/README.md)**<br><sub>`dsh-plugin-btw`</sub> | Opens `/btw` side questions in a right-sidebar thread without touching the main context. | `packages/dsh-plugin-btw` | [MIT](packages/dsh-plugin-btw/LICENSE) |
| <img src="packages/dsh-plugin-dragable/icon.svg" width="20" alt=""> **[Draggable Files](packages/dsh-plugin-dragable/README.md)**<br><sub>`dsh-plugin-dragable`</sub> | Makes workspace rows, file cards, chat paths, and `@` mentions draggable. | `packages/dsh-plugin-dragable` | [MIT](packages/dsh-plugin-dragable/LICENSE) |
| <img src="packages/dsh-plugin-endurance/icon.svg" width="20" alt=""> **[Endurance](packages/dsh-plugin-endurance/README.md)**<br><sub>`dsh-plugin-endurance`</sub> | Keeps long-running tasks under convergence checks until they truly settle. | `packages/dsh-plugin-endurance` | [MIT](packages/dsh-plugin-endurance/LICENSE) |

## Plugin cards

Click any card to open the plugin README.

<table>
<tr>
<td width="50%" valign="top"><a href="packages/dsh-plugin-wakatime/README.md"><img src="docs/images/plugin-cards/en/wakatime.svg" width="100%" alt="WakaTime — open README"></a></td>
<td width="50%" valign="top"><a href="packages/dsh-plugin-portara/README.md"><img src="docs/images/plugin-cards/en/portara.svg" width="100%" alt="Portara — open README"></a></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="packages/dsh-plugin-notify/session-notifier/README.md"><img src="docs/images/plugin-cards/en/notify.svg" width="100%" alt="Session Notifier — open README"></a></td>
<td width="50%" valign="top"><a href="packages/dsh-plugin-btw/README.md"><img src="docs/images/plugin-cards/en/btw.svg" width="100%" alt="BTW — open README"></a></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="packages/dsh-plugin-dragable/README.md"><img src="docs/images/plugin-cards/en/dragable.svg" width="100%" alt="Draggable Files — open README"></a></td>
<td width="50%" valign="top"><a href="packages/dsh-plugin-endurance/README.md"><img src="docs/images/plugin-cards/en/endurance.svg" width="100%" alt="Endurance — open README"></a></td>
</tr>
</table>

## Why this layout

- **One maintenance surface** — one CI workflow, one lockfile, one house style, one place to review changes.
- **Independent plugins** — every package keeps its own manifest, client artifact, configuration, tests, and plugin row.
- **No permission blending** — the host-only Endurance tools and the client-only Draggable DOM layer are never packed into a UI plugin.
- **One banner system** — every plugin banner uses the same 1600×600 canvas with square corners.

## Install

Requires Node.js >= 20 and pnpm 9. Clone the repository and install the workspace once:

```bash
git clone https://github.com/Dynesshely/Deepseek-Harness-Plus.git
cd Deepseek-Harness-Plus
pnpm install
```

Then install the package directory you need through DeepSeek Harness's Plugin Manager (or `plugin_manager` `install_bundle`). Use the **Install path** column above.

A local directory install is a link: DSH does not install a bundle's dependencies for you. That is why the workspace install above is required — `dsh-plugin-wakatime` depends on `@deepseek-ai/schemastery`.

## Repository layout

```text
packages/
├── dsh-plugin-wakatime/        # WakaTime heartbeats + usage page
├── dsh-plugin-portara/         # gateway route card in the chat stream
├── dsh-plugin-notify/          # session notifier repository
│   └── session-notifier/       # the installable dsh-session-notifier bundle
├── dsh-plugin-btw/             # /btw side threads
├── dsh-plugin-dragable/        # drag files out of DSH
└── dsh-plugin-endurance/       # convergence checks for long tasks
```

## Development

```bash
pnpm install
pnpm test      # every package's test script
pnpm check     # syntax checks where a package defines them
```

CI runs the same commands on Node.js 20 and 22 for every push and pull request.

## Migration

The six plugins used to live in separate repositories. Those repositories are archived and their README files point here. Git history from each original repository is preserved in this monorepo.

- `dsh-plugin-remote` stays separate: it is an AGPL-3.0-only application, not a small MIT plugin package.
- Forks of upstream plugins are not part of this monorepo.
- The package inside `dsh-plugin-notify` keeps its original nested `session-notifier/` location.

## License

[MIT](LICENSE) © Dynesshely
