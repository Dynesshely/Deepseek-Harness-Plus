# Changelog

All notable changes to dsh-plugin-dragable are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.2] - 2026-12-30

### Fixed

- Windows drive paths written with a leading root slash (for example
  `/D:/dir/file.exe`) are normalized before drag matching, file reads, and the
  Copy file Host request, so drag and copy keep working for Markdown file links.

## [0.1.1] - 2026-12-25

### Added

- File context-menu action **Copy file** on Windows desktop: puts the verified
  workspace file on the system clipboard as a file drop list, so Explorer can
  paste a real copy. It reuses the **Copy file path** icon and is served by an
  authenticated Host route guarded by the Session workspace scope.
- Markdown file links in assistant messages (`fileLink` buttons) are drag sources.
- Conversation anchoring through `data-conversation-session`: an anchored
  relative path is resolved only in its own Session.
- Changed-file cards (`data-changed-files`) are recognized as drag sources.
- Root-level files without extensions (for example `@LICENSE` and `Makefile`)
  are recognized in strongly anchored chat chips.
- Node tests for the drag gestures, the copy-file context menu, and the Host
  copy-file route (`node --test test/*.test.js`).

### Changed

- Drag preparation starts after 3px of pointer travel or about 100ms of hold,
  whichever comes first, instead of always waiting out the hold delay.
- The plugin now declares the DSH context-menu and locale services it uses.
  Copy file and Alt-drag availability are documented more precisely.

### Fixed
