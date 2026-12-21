# file-blame Specification

## Purpose
Let users see who last changed each line of a file and when, directly in the Files tab, so they can verify changes without leaving the reader.

## Requirements

### Requirement: Show blame beside file lines
When a file is open in the Files tab and blame is enabled, Cacti SHALL show a column left of the code with the author and age of the commit that last changed each line. Consecutive lines from the same commit SHALL form one unbroken block marked by a bar whose strength shows the commit's age, with the author's avatar and the age on the block's first line only. While the user scrolls through a block, its label SHALL stay pinned at the top of the column until the block scrolls away.

#### Scenario: Open a tracked file
- **WHEN** the user opens a committed file in the Files tab
- **THEN** each run of lines from one commit forms one block labelled with the author's avatar and the commit's age

#### Scenario: Scroll through a long block
- **WHEN** the first line of a block scrolls above the viewport while later lines of the block are visible
- **THEN** the block's label stays at the top of the column and slides away as the block ends

#### Scenario: Uncommitted lines
- **WHEN** a file has lines changed in the working tree but not committed
- **THEN** those lines form a block in the warning colour, labelled as not yet committed

#### Scenario: No history
- **WHEN** the file is untracked, binary or blame cannot be computed
- **THEN** the file opens without the column and without an error dialog

### Requirement: Identify the commit
Hovering a blame block SHALL show the full author, date, short hash and subject of its commit.

#### Scenario: Hover a block
- **WHEN** the user hovers a blame block
- **THEN** a tooltip shows the author, date, short hash and commit subject

### Requirement: Open the commit from blame
Clicking a blame label or bar, including the pinned label, SHALL open the Branches tab with that commit selected. Uncommitted blocks SHALL not be clickable.

#### Scenario: Click a block
- **WHEN** the user clicks the blame label or bar of a committed block
- **THEN** the Branches tab opens with that commit selected

#### Scenario: Click uncommitted lines
- **WHEN** the user clicks an uncommitted block
- **THEN** nothing happens

### Requirement: Blame is on by default and optional
Blame SHALL be shown by default. Settings SHALL offer an option to hide it, and the choice SHALL persist across launches and apply immediately to open files.

#### Scenario: First launch
- **WHEN** the user opens a file with no saved preference
- **THEN** the blame column is shown

#### Scenario: Turn it off
- **WHEN** the user disables blame in Settings
- **THEN** open and newly opened files show no blame column and no blame is requested
