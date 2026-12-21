# search-palette Specification

## Purpose
Let users find files, text, settings and Git objects of the current project from one palette, reachable from any tab.

## Requirements

### Requirement: Open the palette from anywhere
Cacti SHALL open a search palette, centred in the window over a dimmed backdrop, with ⌘K on every tab. The shortcut SHALL be rebindable in Settings. Escape or a click outside SHALL close it.

#### Scenario: Open from any tab
- **WHEN** the user presses ⌘K on the Branches, Files, Changes or Stashes tab
- **THEN** the palette opens with the input focused

#### Scenario: Close
- **WHEN** the user presses Escape or clicks the backdrop
- **THEN** the palette closes and the previous view is unchanged

### Requirement: Choose what to search
The palette SHALL offer a scope switch with Everywhere, Files, Settings and Git. Tab SHALL cycle the scope. Results SHALL be grouped by kind and the matched text highlighted.

#### Scenario: Files scope
- **WHEN** the scope is Files and the user types a word
- **THEN** results list files whose path matches and lines of files that contain the word

#### Scenario: Settings scope
- **WHEN** the scope is Settings and the user types a word
- **THEN** results list Settings pages and options that match

#### Scenario: Git scope
- **WHEN** the scope is Git and the user types a word
- **THEN** results list matching branches, commits (by message) and stashes

#### Scenario: Everywhere scope
- **WHEN** the scope is Everywhere
- **THEN** results include every kind above

### Requirement: Limited to the current project
Results SHALL come only from the project open in the current tab. Ignored and hidden files SHALL NOT appear.

#### Scenario: Two projects open
- **WHEN** two tabs hold different projects and the user searches in one
- **THEN** no result comes from the other project

### Requirement: Open a result
Arrow keys SHALL move the selection and Enter SHALL open it. A file opens in the Files tab, at the line for a text match. A setting opens its Settings page. A branch or commit opens in the Branches tab. A stash opens in the Stashes tab.

#### Scenario: Open a text match
- **WHEN** the user opens a text result from the Changes tab
- **THEN** the Files tab shows that file scrolled to the matching line and the palette closes
