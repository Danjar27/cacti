# Tasks

## 1. Backend

- [x] 1.1 Add blame parser and `file_blame` in `src-tauri/src/git/` with a test on a repo with two commits and an uncommitted line
- [x] 1.2 Add `get_file_blame` arm in `commands.rs` and regenerate bindings with `bun run test:rust`
- [x] 1.3 Add `api.fileBlame(path)` in `src/api.ts`

## 2. Setting

- [x] 2.1 Add `src/settings/blame.ts` (default on) and a "Show blame in files" checkbox in `SettingsDialog` General

## 3. Reader

- [x] 3.1 Add blame tokens to `src/theme.css` (two alternating tones, uncommitted tone)
- [x] 3.2 Add the blame gutter and hover tooltip to `Reader` in `src/ui/DiffView.tsx`
- [x] 3.3 Load blame in `FilesTab` after the text, skip when disabled, refresh on `cacti:changed`/focus

## 4. Verify

- [ ] 4.1 Run `bun run validate` and `cargo test` (done); check the column, uncommitted lines and the toggle in the running app
