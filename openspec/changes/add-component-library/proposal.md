## Why

The app's UI is hand-built, and the only way to see a component or one of its states is to run the app and reach it with the right repository. Documenting every component and its variants in Storybook is now a project decision, so it needs to be a written, enforced rule rather than a habit.

## What Changes

- Add Storybook as the component library, run with `bun run storybook`.
- Every UI component has a documentation page and a story for each of its variants.
- Components that read from the backend render against sample data, with no repository needed.
- `bun run validate` fails when a component has no stories.
- `AGENTS.md` states the rule, so new and changed components keep their stories current.

No change to the app itself. Visual regression testing, publishing the library online and redesigning components are out of scope.

## Capabilities

### New Capabilities

- `component-library`: what the Storybook library must document and how it stays complete.

### Modified Capabilities

None.

## Impact

- Dev dependencies: `storybook`, `@storybook/react-vite`, `@storybook/addon-docs`, pinned.
- New: `config/storybook/`, `*.stories.tsx` beside components, a completeness test.
- Changed: `package.json` scripts, `tsconfig.json`, `config/knip.ts`, `.gitignore`, `AGENTS.md`.
