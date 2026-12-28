## Context

Components live in `frontend/`, shared widgets in `frontend/ui/`. Many feature components fetch through the single Tauri `call` command. A draft of the setup is already on `chore/storybook`, uncommitted: config, a mock backend and about 60 stories. It typechecks, lints and builds, but it has no documentation pages, many components have only a default story, and rendering is not verified.

## Goals / Non-Goals

**Goals:** complete, enforced documentation of components and variants.

**Non-Goals:** visual regression tests, hosting the library, changing how components look or behave.

## Decisions

- **Mock at the IPC boundary** with `mockIPC` from `@tauri-apps/api/mocks`. One table of replies serves every component. The alternative, splitting containers from views, would refactor the app just to document it. A story overrides single replies for its empty and error variants.
- **Docs pages through `addon-docs` autodocs**, with stories drawn in iframes (`docs.story.inline: false`) so overlays and fixed menus stay inside their own preview. Descriptions come from each component's JSDoc.
- **Completeness is a `bun test`** that compares component files with stories files and holds the exemption list. It needs no browser and runs in `validate`. It cannot tell whether every variant is covered; that stays a review rule in `AGENTS.md`.
- **Config in `config/storybook/`**, stories beside their components, matching how `config/knip.ts` is kept.
- **Screens are included** (`App`, the tab views), since they are components too.

## Risks / Trade-offs

- Sample data drifts from the Rust types → it is typed with the generated bindings and typechecked.
- A new command returns `null` in stories → the component's story shows it; `AGENTS.md` says to add the reply.
- Storybook does not load the root Vite config or scan `frontend/` for classes by itself → `main.ts` names the config and `preview.css` names the source folder; a build alone does not catch a miss, so verification includes looking at a rendered story.
