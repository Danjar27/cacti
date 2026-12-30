# Cacti

A desktop Git client: a Tauri 2 shell with a Rust backend that runs the `git` CLI, and a React UI.

## Stack

- **Backend:** Rust (edition 2024) in `backend/`. `ts-rs` generates the TypeScript types.
- **Frontend:** React 19, TypeScript and Vite in `frontend/`, managed with `bun`.
- **Styling:** Tailwind v4. Tokens live in `frontend/theme.css`; each file in `frontend/themes/` is a theme with a dark and a light mode, and `frontend/themes.test.ts` holds their contrast. Each fill pairs with an `on-` text color, type is used by role, radii are named by what they shape (`rounded-row`, `rounded-panel`), and spacing steps are 1, 2, 4, 6, 8, 12 only. `config/biome/design-tokens*.grit` rejects raw colors and fonts.
- **Look:** depth is tonal, never an outline: panels lift off the window, fields and cards sink into panels. Controls and rows are capsules (a row or column of them is fully round only at its two ends), rows keep `--row-gap` between them, labels are sentence case, and colors never animate (`config/biome/color-transitions*.grit`). Views compose the components in `frontend/ui/` (`Pane`, `Row`, `Nav`, `Button`, `Field`, `Popover`, `Modal`…) and never draw controls, corners, borders or shadows themselves; `config/biome/shared-components.grit` rejects it. A few shared class strings are in `frontend/ui/styles.ts`.
- **Class names:** compose with `cn()` from `frontend/ui/cn.ts` (clsx + tailwind-merge). Conditional styles go in one object: `cn('base', { 'on': isOn, 'off': !isOn })`. `config/biome/class-conditions.grit` rejects ternaries, `&&` and a second object.
- **UI libraries:** CodeMirror merge (diffs), TanStack Virtual (long lists), Phosphor (UI icons), `@react-symbols/icons` (file-type icons).
- **Quality:** Biome and `bun test` for TypeScript; rustfmt, Clippy (pedantic) and `cargo test` for Rust.

## Architecture

- Every backend call is one Tauri command, `call`, routed by `dispatch` in `backend/src/commands.rs`. A new backend operation is a match arm there plus a typed wrapper in `frontend/api.ts`.
- Git runs through `backend/src/git/runner.rs`, which records each call in the in-app console.
- `frontend/bindings/` is generated and committed. Change the Rust type, then run `bun run test:rust` to regenerate.
- The UI also runs in a plain browser: `bun run dev` starts Vite and the dev bridge (`bun run bridge -- [repo-path]` runs the bridge alone). `frontend/devShim.ts` routes calls to it.
- Ask for input or confirmation with `ask()` from `frontend/ui/Dialog.tsx`: `window.prompt` fails in Electron-based browsers.

## Commands

Scripts live in `package.json`. `bun run start` runs the app. `bun run validate:frontend` (types, Biome, tests) and `bun run validate:rust` (rustfmt, Clippy, tests) must pass before a PR; the pre-push hook (`lefthook.yml`) runs the ones the pushed files call for. Biome warnings are existing debt, so add no new ones. `bun run storybook` shows the component library (`config/storybook/`); a new component gets a `.stories.tsx` beside it and a JSDoc comment, which becomes its docs page, with any new backend command it reads answered in `config/storybook/backend.ts`. `bun run knip` (`config/knip.ts`) finds unused files, exports and dependencies; tag an export that only tests use `@internal`.

## Changes

- A lint ignore (`biome-ignore`, `#[allow]`) is a last resort: restructure the code, or configure the rule, first. Use one only when strictly necessary, and state why.
- Don't add comments for what the code already makes clear; comment only what a reader can't infer from it.
- Work on a branch and open a PR; PRs are squash-merged into `main`.
- Commit and PR text carries no co-author or AI attribution lines.
- Substantial features go through OpenSpec (`openspec/`). Defects and small gaps need no spec.
- `docs/` holds local, untracked notes.

## Agent files

The repository is agent-agnostic. Shared agent assets live in `.agents/`, and this file is the entry point. If your agent expects its own location, symlink to them locally and keep the links untracked:

```sh
mkdir -p .claude/skills
for s in .agents/skills/*; do ln -sfn "../../$s" ".claude/skills/$(basename "$s")"; done
ln -sfn AGENTS.md CLAUDE.md
```

Harness paths belong in `.gitignore`; edit the originals, never a copy.
