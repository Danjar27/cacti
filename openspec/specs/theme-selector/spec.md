# theme-selector Specification

## Purpose
Choosing how the app is colored, in the Appearance section of Settings.

## Requirements

### Requirement: Deep Dark is available
The app SHALL offer a near-black theme with a blue accent named Deep Dark, beside Cacti, Dracula and Grove.

#### Scenario: Returning to the previous look
- **WHEN** the user picks Deep Dark in dark mode
- **THEN** the window is near-black and the accent is blue

### Requirement: Color scheme and theme are chosen from tiles
Appearance SHALL show a row of tiles for the color scheme (System, Light, Dark) and a row for the theme, one tile per installed theme, with the default theme first.

#### Scenario: Picking a theme
- **WHEN** the user picks a theme tile
- **THEN** the whole app takes its colors at once and the choice is kept for the next launch

#### Scenario: A theme is added
- **WHEN** a new theme file is installed
- **THEN** it has a tile without any other change

### Requirement: A tile previews its theme
Each theme tile SHALL show a slim bar in that theme's own colors: its accent over its outline color, in the light or dark mode now in effect.

#### Scenario: Comparing before choosing
- **WHEN** the user opens Appearance while Cacti is active
- **THEN** the Dracula tile's bar shows Dracula's colors

#### Scenario: The color scheme changes
- **WHEN** the user switches from light to dark
- **THEN** every bar takes its theme's dark colors

### Requirement: The chosen tile is clear
The chosen tile SHALL use the shared selected state, and the theme tile SHALL also show a check, so the choice does not depend on color alone.

#### Scenario: Reading the current choice
- **WHEN** Appearance opens
- **THEN** exactly one tile per row is marked as chosen, visually and to assistive technology
