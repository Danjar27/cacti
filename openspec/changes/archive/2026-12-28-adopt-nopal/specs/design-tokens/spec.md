## MODIFIED Requirements

### Requirement: Type is chosen by role
The UI SHALL use the roles caption, code, body, title, heading and display. Every role except code SHALL use one interface typeface; code SHALL use a monospaced typeface in which `1`, `l` and `I` are distinct.

#### Scenario: A title is drawn
- **WHEN** a component shows a title, heading or display text
- **THEN** it uses the interface typeface, set apart by size and weight

#### Scenario: Code is drawn
- **WHEN** a diff, a hash or a file's content is shown
- **THEN** it uses the monospaced typeface

## ADDED Requirements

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
