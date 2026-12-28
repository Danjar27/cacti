# design-tokens Specification

## Purpose
The color, type, spacing and radius vocabulary the UI is built from, so themes can restyle it and screens stay consistent.

## Requirements

### Requirement: Colors are named by role
Every theme SHALL define, for dark and light mode, the same color tokens as `frontend/theme.css`.

#### Scenario: A theme is switched
- **WHEN** the user picks another theme or mode
- **THEN** every part of the app takes its colors

### Requirement: No raw colors or fonts
Code outside the token declarations SHALL NOT write a color or a font family literally.

#### Scenario: A hex color is written in a component
- **WHEN** a source file holds a hex, rgb or hsl color, or a font name
- **THEN** lint fails

### Requirement: Type is chosen by role
The UI SHALL use the roles caption, code, body, title, heading and display. Every role except code SHALL use one interface typeface; code SHALL use a monospaced typeface in which `1`, `l` and `I` are distinct.

#### Scenario: A title is drawn
- **WHEN** a component shows a title, heading or display text
- **THEN** it uses the interface typeface, set apart by size and weight

#### Scenario: Code is drawn
- **WHEN** a diff, a hash or a file's content is shown
- **THEN** it uses the monospaced typeface

### Requirement: Spacing is on the grid
Padding, margin and gap SHALL use 4, 8, 16, 24, 32 or 48px.

#### Scenario: A gap is added
- **WHEN** a component spaces its children
- **THEN** it picks one of those steps

### Requirement: Text is readable in every theme
Text and status colors SHALL reach a contrast of at least 4.5:1 against every surface they are drawn on, in dark and light mode of every theme.

#### Scenario: A theme falls short
- **WHEN** a theme file sets a text color under 4.5:1 on one of its surfaces
- **THEN** the test suite fails and names the theme, mode and pair

### Requirement: Panels stand apart by tone
Every theme SHALL set a panel color that is visibly distinct from the window behind it, at a contrast of at least 1.15:1, since panels have no outline.

#### Scenario: Dracula is chosen
- **WHEN** the user picks Dracula in dark mode
- **THEN** each panel's edge is visible against the window
