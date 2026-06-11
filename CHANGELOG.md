# Changelog

All notable changes to Variable Mover are documented in this file.

---

## [Unreleased] - 2026-05-21

### Changed

- Redesigned the plugin into a three-column workflow: Select Variables, Set Destination, and Preflight Review.
- Aligned accordion rhythm, row selection states, badges, footer actions, tooltips, and dark mode details with the Variable to CSS visual baseline.
- Reworked destination selection into a collection list with disabled source collections, visible mode names, counts, and immediate mode compatibility feedback.
- Expanded the Related Variables review into a flexible-height list with sticky Upstream/Downstream subheaders, search, highlights, and result stepping.
- Split Help and About into separate accessible dialogs.
- Added browser harness support for deterministic website/portfolio mockups using Bark fixture data.

### Fixed

- Prevented disabled action tooltips from being clipped by overflow-hidden column panels.
- Fixed search counter text so result summaries remain readable in DOM snapshots.
- Normalized footer divider rendering between column action bars in light and dark mode.

## [1.0.0] - 2026-02-03

### Initial Release

- Hierarchical selection (collection, group, individual level)
- Shift+Click range selection for consecutive variables
- Search and filter across all collections
- Preview impact before moving (alias connections, component bindings, mode mismatches, name conflicts)
- Full connection preservation (upstream aliases, downstream aliases, component bindings)
- Mode mapping by position between collections
- Related variables summary
- Progress indicator during operations
