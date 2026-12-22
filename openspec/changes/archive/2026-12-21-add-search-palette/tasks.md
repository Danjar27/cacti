# Tasks

## 1. Backend

- [x] 1.1 Add `search_text` (git grep, optional paths, capped) with a test in `src-tauri/src/git/show.rs`
- [x] 1.2 Add commit message search in `src-tauri/src/git/log.rs` with a test
- [x] 1.3 Add dispatch arms, regenerate bindings with `bun run test:rust`, add wrappers in `src/api.ts`

## 2. Palette

- [x] 2.1 Add the `search` hotkey and open state in `Workspace`
- [x] 2.2 Build `src/search/SearchPalette.tsx`: centred card, scope switch, grouped results, keyboard
- [x] 2.3 Add the list of Settings pages and options

## 3. Open results

- [x] 3.1 Open a file at a line: `jump` target for `FilesTab`, line scroll in `Reader`
- [x] 3.2 Open settings, branches, commits and stashes from a result

## 4. Verify

- [x] 4.1 Run `bun run validate` and `bun run test:rust`; check each scope and tab in the running app
