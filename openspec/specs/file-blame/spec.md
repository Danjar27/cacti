# file-blame Specification

## Purpose
Let users see who last changed each line of a file and when, directly in the Files tab, so they can verify changes without leaving the reader.

## Requirements

### Requirement: Show blame beside file lines
When a file is open in the Files tab and blame is enabled, Cacti SHALL show a column left of the code with the date and author of the commit that last changed each line. Consecutive lines from the same commit SHALL be grouped into one block, with the details on the first line of the block and a tone that distinguishes neighbouring commits.

#### Scenario: Open a tracked file
- **WHEN** the user opens a committed file in the Files tab
- **THEN** each line shows the date and author of its last commit, and runs of lines from one commit form one block

#### Scenario: Uncommitted lines
- **WHEN** a file has lines changed in the working tree but not committed
- **THEN** those lines show as "Uncommitted" in a block distinct from committed blocks

#### Scenario: No history
- **WHEN** the file is untracked, binary or blame cannot be computed
- **THEN** the file opens without the column and without an error dialog

### Requirement: Identify the commit
Hovering a blame block SHALL show the full author, date, short hash and subject of its commit.

#### Scenario: Hover a block
- **WHEN** the user hovers a blame block
- **THEN** a tooltip shows the author, date, short hash and commit subject

### Requirement: Blame is on by default and optional
Blame SHALL be shown by default. Settings SHALL offer an option to hide it, and the choice SHALL persist across launches and apply immediately to open files.

#### Scenario: First launch
- **WHEN** the user opens a file with no saved preference
- **THEN** the blame column is shown

#### Scenario: Turn it off
- **WHEN** the user disables blame in Settings
- **THEN** open and newly opened files show no blame column and no blame is requested
