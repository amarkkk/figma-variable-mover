# Variable Mover

> Move Figma variables between collections while preserving all alias chains and component bindings.

![Status: Stable](https://img.shields.io/badge/status-stable-green)

**Privacy:** This plugin runs entirely locally. No data is sent to external servers (`networkAccess: { allowedDomains: ["none"] }`).

## Features

- **Three-column workflow** - Select variables, choose a destination collection, then review the move before confirming
- **Hierarchical selection** - Select variables at collection, group, or individual level
- **Shift+Click range selection** - Quickly select multiple consecutive variables
- **Search and filter** - Find variables by name across all collections, step through matches, and show selected variables only
- **Immediate destination feedback** - Source collections are disabled, destination modes are visible, and mode mismatches are shown before Preview
- **Preflight review** - See exactly what will change before moving:
  - Number of upstream/downstream alias connections
  - Component bindings that will be rewired
  - Mode mismatches between collections
  - Name conflicts (auto-resolved with `--imported` suffix)
- **Related variables review** - Filter and step through upstream/downstream related variables in the preflight panel
- **Full connection preservation** - Rewires all:
  - Upstream aliases (variables the moved ones reference)
  - Downstream aliases (variables that reference the moved ones)
  - Component bindings across all pages
- **Mode mapping** - Maps modes by position when source/destination have different mode configurations
- **Undo/redo history** - Reverses the latest move while the plugin session remains open
- **Help and About dialogs** - Keeps onboarding and plugin details available without adding noise to the main workflow
- **Progress indicator** - Visual feedback during preview and move operations

## Installation

1. Clone or download this repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Build the plugin:
   ```bash
   npm run build
   ```
4. In Figma Desktop: **Plugins → Development → Import plugin from manifest**
5. Select the `manifest.json` file from this folder

## Usage

1. Open a Figma file with variable collections
2. Run the plugin from **Plugins → Development → Variable Mover**
3. In **Select Variables to Move**, expand collections or search for variables, then select what should move
4. In **Set Destination Collection**, choose the target collection
5. Review the immediate mode compatibility hint in **Preflight Review**
6. Click **Preview** to inspect summary, mode compatibility, related variables, conflicts, and bindings
7. Click **Confirm & Move** to execute

### Tips

- Use **"Expand All"** / **"Collapse All"** to navigate large collections
- Use **"Show selected only"** to keep the current selection in view
- Collections and groups stay expanded while selecting (won't collapse on you)
- The search filter works across all collections simultaneously
- Related variables can be searched separately after Preview

### How It Works

The move operation:

1. **Creates new variables** in the destination collection with same name, description, scopes, and publishing settings (mode values mapped by position)
2. **Rewires internal references** - Selected variables that reference other selected variables are updated to point to the new copies
3. **Rewires downstream references** - Variables outside the selection that referenced moved variables are updated
4. **Updates component bindings** - Scans all pages for nodes with bound variables and rebinds them
5. **Deletes originals** - Once all connections are rewired, the original variables are removed

## Screenshots

<!-- Screenshots will be added in Chapter 11 -->

## Browser Mock Harness

The overhaul harness can run the real plugin UI in a browser with deterministic mock Figma data:

```bash
python3 -m http.server 8765
```

```txt
http://127.0.0.1:8765/_figma-suite-overhaul/test-harness/variable-mover.html?chrome=0
```

This is the preferred target for website or portfolio mockups because it embeds `figma-variable-mover/ui.html` and feeds it the Bark fixture through the mock Figma bridge.

## Known Limitations

- Cannot move variables to library/remote collections (local only)
- Variables referenced by external library variables may show broken references in the library file
- Complex nested alias chains are supported but may take longer to process
- Mode values are mapped by position, not by name (mode 1 → mode 1, etc.)

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for version history and release notes.

## License

[MIT](./LICENSE)

## Author

Created by [Mark Andrassy](https://github.com/amarkkk)

---

**Part of the [Figma Variable Tools](https://github.com/amarkkk) suite:**

| Plugin | Description |
|--------|-------------|
| [Variable to CSS](https://github.com/amarkkk/figma-variable-to-css) | Export variables to fluid CSS with clamp() scaling |
| **Variable Mover** | Move variables between collections preserving aliases |
| [Variable Remapper](https://github.com/amarkkk/figma-variable-remapper) | Bulk find-and-replace variable bindings |
| [Variable Import/Export](https://github.com/amarkkk/figma-variable-import-export) | CSV/JSON export for spreadsheet editing + re-import |
| [Variable Description Manager](https://github.com/amarkkk/figma-variable-description-manager) | Bulk clear/update variable descriptions |
| [Variable Network](https://github.com/amarkkk/figma-variable-network) | Visualize token alias chains and component usage |
