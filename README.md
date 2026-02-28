# Variable Mover

> Move Figma variables between collections while preserving all alias chains and component bindings.

![Status: Stable](https://img.shields.io/badge/status-stable-green)

**Privacy:** This plugin runs entirely locally. No data is sent to external servers (`networkAccess: { allowedDomains: ["none"] }`).

## Features

- **Hierarchical Selection** - Select variables at collection, group, or individual level
- **Shift+Click Range Selection** - Quickly select multiple consecutive variables
- **Search & Filter** - Find variables by name across all collections
- **Preview Impact** - See exactly what will change before moving:
  - Number of upstream/downstream alias connections
  - Component bindings that will be rewired
  - Mode mismatches between collections
  - Name conflicts (auto-resolved with `--imported` suffix)
- **Full Connection Preservation** - Rewires all:
  - Upstream aliases (variables the moved ones reference)
  - Downstream aliases (variables that reference the moved ones)
  - Component bindings across all pages
- **Mode Mapping** - Maps modes by position when source/destination have different mode configurations
- **Related Variables Summary** - Shows which non-moved variables are connected to your selection
- **Progress Indicator** - Visual feedback during operations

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
3. Expand collections and select variables to move
4. Choose a destination collection from the dropdown
5. Click **"Preview"** to see the impact
6. Click **"Move Variables"** to execute

### Tips

- Use **"Expand All"** / **"Collapse All"** to navigate large collections
- Use **"Show selected"** to jump to and highlight your selected variables
- Collections and groups stay expanded while selecting (won't collapse on you)
- The search filter works across all collections simultaneously

### How It Works

The move operation:

1. **Creates new variables** in the destination collection with same name, description, scopes, and publishing settings (mode values mapped by position)
2. **Rewires internal references** - Selected variables that reference other selected variables are updated to point to the new copies
3. **Rewires downstream references** - Variables outside the selection that referenced moved variables are updated
4. **Updates component bindings** - Scans all pages for nodes with bound variables and rebinds them
5. **Deletes originals** - Once all connections are rewired, the original variables are removed

## Screenshots

<!-- Screenshots will be added in Chapter 11 -->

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
