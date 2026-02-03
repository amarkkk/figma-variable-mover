# Variable Mover

> Move Figma variables between collections while preserving all alias chains and component bindings.

> **⚠️ Development Status**: This plugin is currently in development and not yet published to the Figma Community. Follow the installation instructions below to use it locally.

> **🔒 Privacy**: This plugin operates entirely locally. No data is sent to external servers (`networkAccess: { allowedDomains: ["none"] }`).

## Use Case

Figma currently only supports duplicating variables within the same collection, which breaks all connections. This plugin solves the problem of reorganizing variables (e.g., splitting spacing and radius values from one collection into separate collections) while maintaining all relationships.

**Primary workflow:**
1. Select variables you want to move (by collection, group, or individual)
2. Choose a destination collection
3. Preview the impact (connections to rewire, name conflicts)
4. Execute the move — all alias chains and component bindings are preserved

**Best suited for:**
- Reorganizing design token collections after initial setup
- Splitting large collections into more focused ones
- Moving misplaced variables without losing connections
- Design system maintenance and cleanup

## Features

- **Hierarchical Selection** — Select variables at collection, group, or individual level
- **Shift+Click Range Selection** — Quickly select multiple consecutive variables
- **Search & Filter** — Find variables by name across all collections
- **Preview Impact** — See exactly what will change before moving:
  - Number of upstream/downstream alias connections
  - Component bindings that will be rewired
  - Mode mismatches between collections
  - Name conflicts (auto-resolved with `--imported` suffix)
- **Full Connection Preservation** — Rewires all:
  - Upstream aliases (variables the moved ones reference)
  - Downstream aliases (variables that reference the moved ones)
  - Component bindings across all pages
- **Mode Mapping** — Maps modes by position when source/destination have different mode configurations
- **Related Variables Summary** — Shows which non-moved variables are connected to your selection
- **Progress Indicator** — Visual feedback during operations

## Installation

1. Clone or download this repository
2. Run `npm install` to install dependencies
3. Run `npm run build` to compile TypeScript (or `npm run watch` for development)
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

## How It Works

The move operation:

1. **Creates new variables** in the destination collection with:
   - Same name (or `--imported` suffix if conflict exists)
   - Same description, scopes, and publishing settings
   - Mode values mapped by position

2. **Rewires internal references** — Selected variables that reference other selected variables are updated to point to the new copies

3. **Rewires downstream references** — Variables outside the selection that referenced moved variables are updated to point to the new locations

4. **Updates component bindings** — Scans all pages for nodes with bound variables and rebinds them to the new variable IDs

5. **Deletes originals** — Once all connections are rewired, the original variables are removed

## Known Limitations

- Cannot move variables to library/remote collections (local only)
- Variables referenced by external library variables may show broken references in the library file
- Complex nested alias chains are supported but may take longer to process
- Mode values are mapped by position, not by name (mode 1 → mode 1, etc.)

## Screenshots

<!-- Add screenshots here -->

## License

MIT

## Author

Created by [Márk Andrássy](https://github.com/amarkkk)

Part of a collection of Figma plugins for design token management.
