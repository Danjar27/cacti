## Why

The theme had 38 color tokens whose names mixed looks and jobs (`fg`, `subtle`, `muted`, `dim`), five near-equal text sizes and about a dozen spacing steps, so two screens could express the same thing differently.

## What Changes

- **BREAKING** (theme files): color tokens are named by role, each fill paired with the color that sits on it.
- Type is chosen by role, with Space Grotesk for titles over Geist.
- Spacing follows an 8px grid with one half step; three radii.

## Capabilities

### New Capabilities

- `design-tokens`: the color, type, spacing and radius vocabulary the UI is built from.

### Modified Capabilities

None.

## Impact

`frontend/theme.css`, every file in `frontend/themes/`, class names across components, the log row height, and the `@fontsource-variable/space-grotesk` dependency.
