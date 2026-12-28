## Context

See proposal.md for motivation. The reviewed mockup is the visual reference: <https://claude.ai/artifact/Vbh5BJ1zrjPY9ZWxixkQj1>. Its colors are in `palettes.css` beside this file, already in the app's token names.

Shared looks are class strings in `frontend/ui/styles.ts`. Nothing makes a view use them, which is how the copies appeared. Themes are single files in `frontend/themes/`, listed automatically.

## Goals / Non-Goals

**Goals:** one place that decides how things look, enforced; a base that a feature-based folder structure can sit on.

**Non-Goals:**
- Moving folders into `app / features / entities / shared`. That is a follow-up change with no visual effect. This one makes it safe, since features will no longer carry styles.
- Changing behavior, layout of screens, or wording.
- Letting the user pick a shape direction. There is one.

## Decisions

**Components, not class strings.** `Button`, `Field`, `Nav`, `Row`, `Pane`, `Popover`, `Modal`, `Tile` and `Banner` become React components in `frontend/ui/`; `styles.ts` shrinks to layout helpers. A string can be copied and edited; a component with named variants cannot drift, and lint can check for it. `Select`, `ContextMenu`, `Dialog` and `Checkbox` stay and are rebuilt on these.

**Three token layers.** Theme files hold color only. `theme.css` holds shape (`--radius-control`, `--radius-row`, `--radius-panel`, `--radius-popover`, `--radius-card`, `--row-height`, `--row-gap`) and state (`--selected-bg`, `--current-bg`), defined from the color roles. Only `frontend/ui/` reads the shape and state layer. The alternative, component tokens per theme, would make every theme repeat the shape.

**`neutral-container-low` for wells.** Fields and cards need a tone below the panel now that they have no outline. Deriving it with `color-mix` was rejected: it gives too little separation in Dracula.

**Gap belongs to the list.** `--row-gap` is 4px and the row 32px. Ordinary lists use flex `gap`. The virtualized log cannot, so its pitch (`ROW_HEIGHT` in `graphPaths.ts`) becomes 36px: the graph is drawn over the full pitch and stays unbroken, while the 32px capsule sits centered in it.

**Cacti is repainted and stays the default.** Its near-black palette becomes `deep-dark.css`, with panels spread apart so they show without outlines. A saved choice of Cacti is not migrated: the new look is the point of the change.

**A bar, not swatches.** Each tile holds the theme's name, a check when chosen, and a 6px bar: `primary` over `outline`, 55% filled, with the theme and the resolved mode scoped to the bar by its own `data-theme` and `data-mode`.

**Figtree for the interface, Geist Mono for code.** The mockup first used DM Mono, whose `1` and `l` look alike in a diff.

**Lane colors.** Each theme keeps its present lanes, which were picked to differ from one another; Deep Dark takes Cacti's old ones. Cacti gets its own, led by its pink. Deriving lanes from the role colors was tried and rejected: it made two pairs in Grove, and one in Cacti and Deep Dark, nearly equal.

**Tiles are radio groups** built on native radio inputs, for arrow keys and screen readers. Today they are plain buttons.

## Risks / Trade-offs

- The green Cacti ground sits close to "added" → added is a yellower green and removed is orange in that theme.
- Cacti light and Grove light have similar grounds → their accents differ (pink and green); the tile previews show it.
- The log's pitch grows from 32px to 36px, so about 11% fewer commits fit on screen → if that feels loose, a 28px row with the same gap restores today's count.
- Large diff across every view → views move one at a time after the components exist; each step leaves the app working.
- The lint rule fails until the last view moves → it is switched on in the final group.
