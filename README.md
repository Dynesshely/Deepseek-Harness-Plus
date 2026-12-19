# DeepSeek Harness Plus

A monorepo for Dynesshely's self-developed [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) plugins.

Each plugin remains an independent DSH bundle and plugin row. This repository is an umbrella for maintenance: it does **not** ship a combined plugin, and every plugin can be installed, enabled, and disabled on its own.

## Packages

| Directory | Package | Purpose | Former repository |
| --- | --- | --- | --- |
| [`packages/dsh-plugin-wakatime`](packages/dsh-plugin-wakatime) | `dsh-plugin-wakatime` | WakaTime `ai coding` heartbeats and a local usage page | [dsh-plugin-wakatime (archived)](https://github.com/Dynesshely/dsh-plugin-wakatime) |
| [`packages/dsh-plugin-portara`](packages/dsh-plugin-portara) | `dsh-plugin-portara` | Show the Portara gateway route behind each reply | [dsh-plugin-portara (archived)](https://github.com/Dynesshely/dsh-plugin-portara) |
| [`packages/dsh-plugin-notify/session-notifier`](packages/dsh-plugin-notify/session-notifier) | `dsh-session-notifier` | Chime and desktop notification when a session needs you | [dsh-plugin-notify (archived)](https://github.com/Dynesshely/dsh-plugin-notify) |
| [`packages/dsh-plugin-btw`](packages/dsh-plugin-btw) | `dsh-plugin-btw` | `/btw` side questions in a right-sidebar thread | [dsh-plugin-btw (archived)](https://github.com/Dynesshely/dsh-plugin-btw) |
| [`packages/dsh-plugin-dragable`](packages/dsh-plugin-dragable) | `dsh-plugin-dragable` | Drag files out of DSH and drop them into the composer | [dsh-plugin-dragable (archived)](https://github.com/Dynesshely/dsh-plugin-dragable) |
| [`packages/dsh-plugin-endurance`](packages/dsh-plugin-endurance) | `dsh-plugin-endurance` | Keep long-running tasks under convergence checks | [dsh-plugin-endurance (archived)](https://github.com/Dynesshely/dsh-plugin-endurance) |

Not part of this repository: `dsh-plugin-remote` (AGPL-3.0-only, maintained separately) and forks of upstream plugins.

## Install

Each package is a DSH bundle. Install the package directory you need through DeepSeek Harness's Plugin Manager (or `plugin_manager` `install_bundle`):

```text
packages/dsh-plugin-wakatime
packages/dsh-plugin-portara
packages/dsh-plugin-notify/session-notifier
packages/dsh-plugin-btw
packages/dsh-plugin-dragable
packages/dsh-plugin-endurance
```

A local directory install is a link: DSH does not install a bundle's dependencies for you. Run `pnpm install` at the repository root once before installing; this is required for `dsh-plugin-wakatime`'s `@deepseek-ai/schemastery` dependency.

## Development

Requires Node.js >= 20 and pnpm 9.

```bash
pnpm install
pnpm test
pnpm check
```

`pnpm test` runs every package's test script, and `pnpm check` runs the syntax checks where a package defines them.

## Migration

The six plugins above previously lived in separate repositories. Those repositories are archived and their README files point here. This repository preserves each plugin's git history. `dsh-plugin-notify` keeps its package in the nested `session-notifier/` directory, exactly as before.

Planned follow-up: extract the shared session-record bridge used by `dsh-plugin-portara` and `dsh-plugin-endurance` into a package. That refactor is not part of this migration.
