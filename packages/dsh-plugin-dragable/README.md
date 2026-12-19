<div align="center">
  <img src="docs/poster.svg" alt="Draggable Files — drag files out of DeepSeek Harness" width="100%" />
</div>

# Draggable Files

A plugin for [DeepSeek Harness][dsh] that makes the files it already shows
draggable. Grab a row in the workspace tree, a file card a turn delivered, or a
path printed in a conversation, and drop it into the composer as an attachment or
into another application as a real file.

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

## Features

- **Four surfaces, one gesture.** Workspace tree rows, delivered file cards,
  inline-code file paths in an assistant message, and `@path` mentions in a user
  message all become drag sources.
- **Out of the application.** The desktop's native drag loop carries the real
  file, so dropping on Explorer, Finder, an editor or a chat window works the way
  dragging a file from any other app does.
- **Into the composer.** Dropping on the prompt attaches the file instead of
  pasting a path.
- **Alt-drag moves a file inside the sidebar.** With Alt held, the drag stays in
  the page and the sidebar treats a drop on a directory row as a move, not an
  upload. See [Moving a file](#moving-a-file-inside-the-sidebar).
- **Fails through the Harness's own notice.** No second toast system, no custom
  error UI: a refused file is reported by the localized overlay the Harness
  already ships.
- **Leaves no trace.** The plugin adds a `draggable` attribute and a cursor rule,
  both removed when it unloads. It adds no Host service, no session event and no
  tool.

## Requirements

- **DeepSeek Harness** desktop app (or the Web build). The plugin drives the
  file-transfer service the app already runs, so it needs no separate daemon.
- Nothing else: no build step, no runtime dependency, no configuration.

## Install

The plugin is a local bundle.

1. In the Harness, open **Plugins** → **Add plugin** and pick this directory.
2. Enable **Draggable files** in the plugin list.

From an agent session that has the plugin manager tool:

```text
plugin_manager install_bundle target=<absolute path to this repository>
```

To make Alt-drag moves work, the sidebar that owns the file tree has to accept
the in-page move payload. `dsh-better-sidebar` does (its repository carries the
drop half); the Harness's own tree does not.

## Usage

| You want to | Do this |
| --- | --- |
| Attach a file to the prompt | Drag the row onto the composer |
| Put a file on the desktop / in an editor | Drag the row out of the window |
| Move a file into another workspace folder | Hold **Alt** and drag it onto the directory row |

A plain drag is a native file drag, so every in-page drop of it is treated as an
**external file** by whatever receives it. That is why moving inside the tree is
a separate gesture: the two cannot be the same drag.

## How it works

The Harness owns a file-transfer service (`ctx.fileDrag`, from
`@deepseek-ai/dsh-client-ui-file-drag`) that hands a prepared file to the native
drag loop or to a browser `DownloadURL`. The service only ships a source for
images. This plugin supplies the rest:

1. **Recognize.** A row is identified by a marker the Harness or the sidebar
   already prints — `data-files-path` on the workspace tree, the row title of a
   replaced sidebar, `title` on a file card or an inline-code chip, or
   `data-ref-chip="file"` on a mention.
2. **Resolve.** The Session that authorizes the read is taken from the row's own
   `data-sidebar-right-session` container, or from the Session whose working
   directory contains the absolute path.
3. **Read.** Bytes come from the public `remote.workspaceFiles` service. An
   absolute path outside every workspace is still readable — the workspace API
   only confines directory *listing*.
4. **Drag.** `ctx.fileDrag.actions.prepare()` builds the transfer, and `dragstart`
   starts it. A native drag returns `false` and takes over; the browser path
   carries the bytes.

## Compatibility

- **The Harness's own workspace tree** — recognized through `data-files-path`.
- **`dsh-better-sidebar`** — recognized through the row title, since that
  package draws its own tree.
- **Alt-drag move** requires a sidebar that implements the drop side. This
  repository only publishes the payload (`application/x-dsh-path`).

## Project structure

```
dsh-plugin-dragable/
├── client.js            Browser half: recognition, gestures, Alt-drag payload
├── index.js             Host half (inert; the bundle only needs a row)
├── cordis.patch.yml     Profile bundle layer
├── locale/              Plugin title and description (en, zh)
├── icon.svg             Icon shown in the plugin list
├── docs/poster.svg      README hero image
├── README.md
├── README.zh.md
└── package.json
```

## Limits, by design

- **Folders cannot be dragged out.** The desktop bridge authorizes file
  *content*, and a folder has none. A replaced sidebar that exposes no
  file/folder marker leaves its folder rows looking draggable; dragging one does
  nothing, without a notice.
- **32 MiB per file.** Above the Host's `maxFileBytes` cap, the Harness's own
  notice refuses the transfer.
- **The first drag of a row may be cancelled.** The read starts only after the
  pointer is held for about 100 ms, and `dragstart` fires synchronously, so the
  very first drag can arrive before the read settles. That attempt is dropped
  silently; the prepared file is kept for the next press on the same row.
- **A bare markdown link is not a surface.** Only paths the Harness itself renders
  as file chips are recognized.
- **Web profile.** Without the desktop bridge the browser carries a
  `DownloadURL`, and whether the receiving application accepts it depends on the
  browser.

## License

MIT. See [LICENSE](LICENSE).

[dsh]: https://github.com/deepseek-ai/deepseek-harness
