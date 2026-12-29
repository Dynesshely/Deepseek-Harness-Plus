<div align="center">
  <img src="docs/poster.svg" alt="Draggable Files — drag files out of DeepSeek Harness" width="100%" />
</div>

# Draggable Files

A plugin for [DeepSeek Harness][dsh] that makes the files it already shows
draggable. Grab a row in the workspace tree, a file card a turn delivered or
changed, or a path printed in a conversation, and drop it into the composer as
an attachment or into another application as a real file.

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

- **Six surfaces, one gesture.** Workspace tree rows, delivered file cards,
  a turn's changed-file cards (when the code-diff display is on), Markdown file
  links and inline-code file paths in an assistant message, and `@path` mentions
  in a user message all become drag sources.
- **Out of the application.** The desktop's native drag loop carries the real
  file, so dropping on Explorer, Finder, an editor or a chat window works the way
  dragging a file from any other app does.
- **Into the composer.** Dropping on the prompt attaches the file instead of
  pasting a path.
- **Copy file (Windows desktop).** A file's context menu gets a **Copy file**
  item that puts the real file on the Windows clipboard (a file drop list, not
  its path or contents), so Explorer can paste a copy. It appears only where the
  Harness already opens a `file` context menu, and only when the Host route
  reports support.
- **Alt-drag move (needs a matching sidebar).** With Alt held, the drag stays in
  the page and publishes the path payload (`application/x-dsh-path`) so a sidebar
  that implements the drop half can move the file instead of uploading it. The
  Harness's own tree and `dsh-better-sidebar` 0.36.0 do not accept that payload,
  so with them the gesture does nothing.
- **Fails through the Harness's own notice.** No second toast system, no custom
  error UI: a refused file is reported by the localized overlay the Harness
  already ships.
- **Cleans up after itself (with one caveat).** While active, claimed rows get
  `draggable="true"`, a `data-dragable` marker and one injected cursor rule; unload
  removes them. A `draggable` value those elements already had is overwritten and
  not restored. It adds no Host service, no session event and no tool; the only
  Host addition is the Connection-authenticated local route used by **Copy file**.

## Requirements

- **DeepSeek Harness** desktop app (or the Web build). The plugin drives the
  file-transfer service the app already runs, so it needs no separate daemon.
- **Copy file** needs the Windows desktop app: the Host route uses Windows
  PowerShell 5.1's `Set-Clipboard`; the Web build and other platforms do not
  show the item.
- Nothing else: no build step, no runtime dependency, no configuration.

## Install

The plugin is a local bundle.

1. In the Harness, open **Plugins** → **Add plugin** and pick this directory.
2. Enable **Draggable files** in the plugin list.

From an agent session that has the plugin manager tool:

```text
plugin_manager install_bundle target=<absolute path to this repository>
```

Alt-drag moves only work in a sidebar that accepts the in-page move payload
(`application/x-dsh-path`). Neither the Harness's own tree nor `dsh-better-sidebar`
0.36.0 implements the drop half — that version's drop handlers only react to
native `Files` drops — so Alt-drag does nothing with the sidebars shipping today.

## Usage

| You want to | Do this |
| --- | --- |
| Attach a file to the prompt | Drag the row onto the composer |
| Put a file on the desktop / in an editor | Drag the row out of the window |
| Move a file into another workspace folder | Hold **Alt** and drag it onto the directory row (only with a sidebar that accepts the move payload; see Install) |
| Copy a real file for Explorer | Right-click a file (for example a delivered file card) → **Copy file**, then paste in Explorer |

A plain drag is a native file drag, so every in-page drop of it is treated as an
**external file** by whatever receives it. That is why moving inside the tree is
a separate gesture: the two cannot be the same drag.

**Copy file** is a Windows-desktop-only menu item. It appears in the Harness's
shared `file` context menu — delivered file cards, workspace tree rows, inline
file chips, `@file` mentions and text previews — when the Host reports support.
The rc.5 changed-file card has no context menu of its own, so it does not get
this item. The clipboard receives the real file (a file drop list), not its path
or contents.

## How it works

The Harness owns a file-transfer service (`ctx.fileDrag`, from
`@deepseek-ai/dsh-client-ui-file-drag`) that hands a prepared file to the native
drag loop or to a browser `DownloadURL`. The service only ships a source for
images. This plugin supplies the rest:

1. **Recognize.** A row is identified by a marker the Harness or the sidebar
   already prints — `data-files-path` on the workspace tree, the row title of a
   replaced sidebar, `title` on a file card or an inline-code chip,
   `data-ref-chip="file"` on a mention, or the `aria-describedby` path of a
   changed-file card.
2. **Resolve.** The Session that authorizes the read is taken from the nearest
   `data-sidebar-right-session` or `data-conversation-session` container, or
   from the Session whose working directory contains the absolute path. A
   relative path inside a Session container is resolved only in that Session;
   only unanchored relative paths ask every Session and refuse an ambiguity.
   A Windows drive path written with a leading root slash (for example
   `/D:/dir/file.exe`, as some Markdown destinations do) has that slash stripped
   before it is classified, matched, read, or sent to the Host.
3. **Read.** Bytes come from the public `remote.workspaceFiles` service. An
   absolute path outside every workspace is still readable — the workspace API
   only confines directory *listing*.
4. **Drag.** `ctx.fileDrag.actions.prepare()` builds the transfer, and `dragstart`
   starts it. A native drag returns `false` and takes over; the browser path
   carries the bytes. A kept preparation is reused only while the row still
   names the same path in the same Session.
5. **Copy file.** The `dragable.file` context-menu contribution asks the Host
   route `GET /api/dragable.copy-file` whether copying is supported, and only
   then offers **Copy file**. Running it POSTs `{ sessionId, path }`; the Host
   resolves the path through the Session's workspace scope, stats it, checks
   that the resolved path is inside the Session's workspace root, and hands the
   resulting absolute path to Windows PowerShell's `Set-Clipboard`. The route
   sits inside Connection's authenticated fetch registry and never echoes the
   path.

## Compatibility

- **The Harness's own workspace tree** — recognized through `data-files-path`.
- **`dsh-better-sidebar`** — recognized through the row title, since that
  package draws its own tree.
- **Changed-file cards** — recognized through the `aria-describedby` path the
  Host prints for their buttons (shown when the code-diff display is on).
- **Alt-drag move** requires a sidebar that implements the drop side; neither the
  Harness's own tree nor `dsh-better-sidebar` 0.36.0 does. This repository only
  publishes the payload (`application/x-dsh-path`).
- **Copy file** — Windows desktop only, and only where the Host already binds a
  `file` context menu (delivered file cards, workspace tree, inline file chips,
  `@file` mentions, text previews). The rc.5 changed-file card has no context
  menu, so the item does not appear there.

## Project structure

```
dsh-plugin-dragable/
├── client.js            Browser half: recognition, gestures, menu, Alt-drag payload
├── copy-file.js         Host route: copy a verified file to the Windows clipboard
├── index.js             Host entry: re-exports copy-file.js
├── cordis.patch.yml     Profile bundle layer
├── locale/              Plugin title and description (en, zh)
├── icon.svg             Icon shown in the plugin list
├── docs/poster.svg      README hero image
├── test/                Node tests: fake-DOM gesture checks and their harness
├── README.md
├── README.zh.md
└── package.json
```

## Limits, by design

- **Folders cannot be dragged out.** The desktop bridge authorizes file
  *content*, and a folder has none. A replaced sidebar that exposes no
  file/folder marker still offers its folder rows at first; once the Host
  refuses the read as `workspace-file/not-regular-file`, the plugin withdraws
  that row's draggable state for as long as it names the same absolute path. The first
  drag of such a row does nothing, and the row stops showing the grab cursor. A
  broken-symlink row's title carries a label after the path; the plugin reads the
  whole title, so that drag fails safely instead of reading a truncated path.
- **32 MiB per file.** Above the Host's `maxFileBytes` cap the read fails; the
  attempt is reported through the Harness's file-drag notice (the generic
  localized message).
- **The first drag of a row may still be cancelled.** The read starts once a
  pointer held on the row has moved more than 3 px (below the browser's own drag
  threshold), or after about 100 ms of holding still, whichever comes first; a
  click whose pointer jitters less than that reads nothing. `dragstart` fires
  synchronously and can still arrive before the read settles (a fast flick, a
  slow Host read). That attempt is dropped. The prepared file is kept for the next
  press only when the pointer was released inside the row — releasing outside the
  row or losing the window drops it, and the next press reads again. If the read
  fails instead, the failure is reported as soon as it arrives.
- **Markdown file links are recognised by a CSS-module class fragment.** The
  installed Harness (0.3.0-rc.5) renders them as `[data-chat-flow] button[title]`
  with a class token ending in `fileLink`, and the title carries the path. A
  future build that renames the class needs this rule updated. Markdown image
  links whose preview omits `title` are still left to the Host image drag.
- **Inline-code chips are recognised by shape.** Any `[data-chat-flow] code >
  button[title]` is read as a file path. The installed Harness renders that button
  only for an inline-code token its file-mention resolver matched; there is no
  other marker, so a future unrelated button of that shape would be tried and fail
  the read.
- **Copy file is Windows desktop only.** It needs the Host route and Windows
  PowerShell 5.1 (`Set-Clipboard -LiteralPath`); the Web build and other
  platforms do not show the item. Only files inside the Session's workspace root
  are accepted — a resolved path outside it is refused with 403. The clipboard
  receives a file drop list, not the path or the bytes. The rc.5 changed-file
  card has no context menu, so it cannot offer the item.
- **Web profile.** Without the desktop bridge the browser carries a
  `DownloadURL`, and whether the receiving application accepts it depends on the
  browser.

## Tests

From this package directory:

```sh
node --test test/*.test.js
```

The suite loads `client.js` against a tiny fake DOM and needs no browser or
running Harness; the Host route tests inject fake workspace and clipboard
functions, so no PowerShell or real clipboard is touched. `node --check` on the
JS files is the syntax check.

## License

MIT. See [LICENSE](LICENSE).

[dsh]: https://github.com/deepseek-ai/deepseek-harness