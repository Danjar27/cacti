## 1. Setup

- [x] 1.1 Finish the draft config (`config/storybook/`, scripts, `tsconfig.json`, `config/knip.ts`, `.gitignore`); `bun run build-storybook` and `bun run knip` pass
- [ ] 1.2 Add `@storybook/addon-docs` with autodocs and iframe stories; an overlay component's docs page stays usable
- [ ] 1.3 Let a story override backend replies, including a failure

## 2. Stories and variants

- [ ] 2.1 `ui/`: every variant of each widget, `DiffView`/`Reader` with blame and collapsed lines; confirm each in Storybook
- [ ] 2.2 `branches/`: empty, error, filtered, marked and isolated states
- [ ] 2.3 `changes/`, `stashes/`, `files/`: empty, error, loading and binary states
- [ ] 2.4 `repo/`, `search/`, `settings/`, `console/`, `terminal/` and `App`: all variants
- [ ] 2.5 Give each component a JSDoc description where it lacks one

## 3. Enforcement

- [ ] 3.1 Add the completeness test with its named exemptions; it fails when a stories file is removed
- [ ] 3.2 State the rule in `AGENTS.md`

## 4. Verification

- [ ] 4.1 Every story renders without errors, checked from a stable static server
- [ ] 4.2 `bun run validate` passes

## Workflow follow-up

- Archive the change and validate the specs before the PR.
