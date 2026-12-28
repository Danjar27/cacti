# shared-components Specification

## Purpose
The look and states that every control, list and floating panel in the app shares, so that no screen feels like a different product.

## Requirements

### Requirement: Controls share one shape
Buttons, fields, dropdowns, segmented controls, tabs, list rows and tags SHALL be capsules. Panels, popovers, dialogs and cards SHALL have rounded corners. None of them SHALL have an outline.

#### Scenario: A button sits beside a field
- **WHEN** a toolbar holds a field and a button
- **THEN** both have the same height and the same corner shape

### Requirement: One selected state
A selected item SHALL look the same in every list: the theme's tint behind it, with its text still readable and status colors kept.

#### Scenario: Selection across screens
- **WHEN** the user selects a branch, a commit, a changed file, a stash or a file history entry
- **THEN** each one shows the same tint

### Requirement: One current state
The current tab, segment, settings section and open bottom panel SHALL share one look, distinct from a selected item.

#### Scenario: The terminal is open
- **WHEN** the user opens the terminal
- **THEN** its toggle looks like the current tab

### Requirement: Rows never touch
Adjacent rows in every list and menu SHALL be 4px apart.

#### Scenario: Pointing beside a selected branch
- **WHEN** the pointer is on the row next to a selected one
- **THEN** a gap is visible between the two highlights

#### Scenario: Pointing in a menu
- **WHEN** the user moves through a context menu
- **THEN** only the row under the pointer is highlighted, and it does not touch its neighbours

#### Scenario: The commit graph
- **WHEN** the log shows several commits
- **THEN** the graph's lines run unbroken across the gaps

### Requirement: Keyboard focus is visible
Every control SHALL show the same focus ring when it is reached by keyboard.

#### Scenario: Tabbing through a toolbar
- **WHEN** the user presses Tab
- **THEN** the focused control has a ring in the accent color

### Requirement: Screens do not style controls
Code outside the shared components SHALL NOT draw its own buttons, inputs, corners, outlines or shadows.

#### Scenario: A screen draws a button by hand
- **WHEN** a view contains a raw button or a corner, outline or shadow style
- **THEN** lint fails
