# Proposal

## Why

The log's commit menu has no way to edit a commit message. Rewording is only possible for unpushed commits in Changes, or by setting up an interactive rebase by hand.

## What Changes

- Add "Reword commit…" to the commit context menu in the Branches log.

## Capabilities

### New Capabilities
- `commit-reword`: editing the message of a commit on the current branch.

### Modified Capabilities

## Impact

Frontend only; reuses the existing amend and interactive rebase commands.
