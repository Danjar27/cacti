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
The UI SHALL use the roles caption, code, body, title, heading and display; title, heading and display are set in the heading face.

#### Scenario: A title is drawn
- **WHEN** a component shows a title, heading or display text
- **THEN** it uses the heading face

### Requirement: Spacing is on the grid
Padding, margin and gap SHALL use 4, 8, 16, 24, 32 or 48px.

#### Scenario: A gap is added
- **WHEN** a component spaces its children
- **THEN** it picks one of those steps
