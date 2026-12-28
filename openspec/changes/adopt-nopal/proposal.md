## Why

Screens draw their own controls, so the app reads as several apps: there are 77 `<button>` elements but only 32 uses of the shared button styles, three different segmented controls, five hand-copied popovers, and selected rows that are blue in some lists and grey in others. The user reviewed five directions and chose Nopal: soft, borderless capsules separated by tone.

## What Changes

- Every screen takes the Nopal look: capsule controls, rows and tags, rounded panels with no outline, and one typeface for the interface.
- One shared component per kind of element (button, field, navigation, row, panel, popover, modal, choice tile, banner). Screens stop styling their own.
- Two states are defined once and used everywhere: *current* (tabs, segments, settings sections, panel toggles) and *selected* (list rows, choice tiles).
- Rows in every list and menu sit 4px apart, so a hovered row never touches a selected one.
- The theme selector keeps its layout, redrawn as Nopal tiles. A slim bar in the theme's colors replaces the round swatches.
- A fourth theme, Deep Dark, keeps today's near-black and blue.
- **BREAKING** (theme files): themes gain a `neutral-container-low` color for fields and wells. The Cacti theme becomes agave green with a prickly-pear accent, replacing near-black and blue, which move to Deep Dark. Dracula and Grove keep their hues with their surfaces spread further apart.
- Lint rejects hand-styled controls outside the shared components.

## Capabilities

### New Capabilities

- `shared-components`: the look and states common to every control, row and floating panel.
- `theme-selector`: choosing the color scheme and theme in Settings.

### Modified Capabilities

- `design-tokens`: one interface typeface in place of a separate heading face, a contrast floor for every theme, and shape by role.

## Impact

`frontend/theme.css`, `frontend/themes/`, `frontend/ui/` and the class names of every view; the commit log's row pitch and graph; `config/biome/`; Storybook stories; `AGENTS.md`. Adds `@fontsource-variable/figtree`; removes `@fontsource-variable/geist` and `@fontsource-variable/space-grotesk`. No backend change and no change to what any control does.
