# file-tabs Specification

## Purpose
Let users keep several files open in tabs in the Files tab.

## Requirements

### Requirement: Open files in tabs
The Files tab SHALL show open files as tabs above the reader. A single click on a file SHALL show it in the preview tab, replacing the previous preview tab, or opening one if none exists. A double click SHALL pin the file's tab, so a later click opens a new tab. The preview tab SHALL be shown in italics.

#### Scenario: Single click replaces the preview
- **WHEN** the user clicks one file, then another
- **THEN** one preview tab is open and it shows the second file

#### Scenario: Double click pins
- **WHEN** the user double-clicks a file, then clicks another file
- **THEN** the first file stays open in a pinned tab and the second opens in a new preview tab

#### Scenario: Already open
- **WHEN** the user clicks a file that already has a tab
- **THEN** that tab becomes active and no tab is added

### Requirement: Close a file tab
Each tab SHALL have a close button, and ⌘W SHALL close the active file tab on the Files tab. The shortcut SHALL be listed in Settings as "Close file" and be rebindable. Closing the active tab SHALL activate its neighbour; closing the last tab SHALL leave the empty reader.

#### Scenario: Close with the shortcut
- **WHEN** the Files tab has several tabs and the user presses ⌘W
- **THEN** the active tab closes and the next tab, or else the previous one, becomes active

#### Scenario: No tabs
- **WHEN** no file tab is open and the user presses ⌘W
- **THEN** nothing happens

### Requirement: Tabs belong to a project
Open file tabs SHALL be discarded when the project changes.

#### Scenario: Switch project
- **WHEN** the user switches to another project
- **THEN** the Files tab starts with no open file tabs
