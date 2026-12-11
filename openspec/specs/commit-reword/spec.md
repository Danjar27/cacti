# commit-reword Specification

## Purpose
Lets users change the message of a commit on the current branch directly from the log.

## Requirements

### Requirement: Reword a commit from the log
The system SHALL let the user edit the full message of a commit on the current branch from the log's commit menu.

#### Scenario: Latest commit
- **WHEN** the user rewords the HEAD commit
- **THEN** only its message changes and staged changes stay staged

#### Scenario: Older commit
- **WHEN** the user rewords an older commit
- **THEN** that commit gets the new message and later commits are replayed unchanged on top

#### Scenario: Commit that cannot be reworded
- **WHEN** the commit is not on the current branch, or merge commits lie between it and HEAD
- **THEN** an error is shown without asking for a message

#### Scenario: Cancelled or unchanged
- **WHEN** the user cancels or leaves the message unchanged
- **THEN** history is not rewritten
