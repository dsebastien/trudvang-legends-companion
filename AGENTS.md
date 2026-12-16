# AGENTS.md

Trudvang Legends Companion is a browser app for the Trudvang Legends board game. Players use it at the table to keep their campaigns, the rune bag of each hero, the runes they draw, and the odds of each draw. It is a React and Vite single-page app with no server: data lives in the local storage of the browser and moves between devices as JSON files. It is a fork of Trudvang Legends Rune Draw by Paolo Iulita.

## Documentation surfaces

- `README.md`: landing page. What this is and how to run it.
- `CHANGELOG.md`: notable changes per version.
- `GLOSSARY.md`: the domain language. Terms only, no implementation details. Created when the first term is settled.
- `documentation/`: technical documentation for contributors and coding agents.
    - `adr/`: architecture decision records, `0001-slug.md`, one short paragraph each.
    - `plans/`: specs and plans.
    - `rules/`: summaries of the game rules that the app models, with page references to the rulebook and the FAQ.

## Commands

- `npm ci`, then `npm run setup` once per clone to turn on the Git hooks.
- `npm run dev`: development server.
- `npm run validate`: type check, lint, format check and tests.
- `npm run build`: type check and production build.
- `npm run snapshot -- --scenario <name> [--region <accessible name>] [--click <accessible name>]... [--widths 390,1440] [--targets 44] [--text 11] [--out <folder>]`: dev tool for visual checks (`tools/ui-snapshot/`). It builds a campaign from a scenario through the domain and the reducer, starts a dev server of this checkout (or takes `--url`), clears the local storage of headless Chrome or Edge before each load and puts the campaign in it, so each width starts from the campaign and no device flags (`CHROME_PATH` sets another browser, `CHROME_FLAGS` adds flags), clicks the controls named by each `--click` in order (to show an open form), and saves a screenshot of the page or of one region at each width, outside the repository, with a report of horizontal overflow (and, with `--targets`, of the controls under that size: the 44 px floor of the panels used with one hand). With `--text`, it lists the text with a computed font size under that size (the 11 px floor of text). Each run uses a temporary Chrome profile (`tlc-snapshot-*` in the temp folder) and removes it at the end; a run stopped hard (a kill, a timeout) leaves it, and the next run removes the profiles older than one hour. `--list` shows the scenarios, `--help` the options. Example: `npm run snapshot -- --scenario combat-full --region "Combat planning" --out /tmp/shots`. A new scenario goes in `tools/ui-snapshot/scenarios.ts`, with a test.

## Conventions

- Commit messages follow Conventional Commits. The commit-msg hook and CI check them.
- The pre-commit hook formats staged files with Prettier. Do not fight the formatter.
- The type check uses TypeScript 7 through the `typescript-7` alias package. The `typescript` package stays on version 6 because typescript-eslint needs it.
- Pure logic lives in `src/domain/` and has unit tests. State changes go through the reducer in `src/store/reducer.ts`. Random draws happen outside the reducer, so the reducer stays pure.
- Saved data is validated on load and on import in `src/store/storage.ts`. A change to the shape of the data must keep old saves and old export files readable.
- Each push to `main` deploys to GitHub Pages. Work on a branch and open a pull request.
