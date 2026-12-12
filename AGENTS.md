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

## Conventions

- Commit messages follow Conventional Commits. The commit-msg hook and CI check them.
- The pre-commit hook formats staged files with Prettier. Do not fight the formatter.
- The type check uses TypeScript 7 through the `typescript-7` alias package. The `typescript` package stays on version 6 because typescript-eslint needs it.
- Pure logic lives in `src/domain/` and has unit tests. State changes go through the reducer in `src/store/reducer.ts`. Random draws happen outside the reducer, so the reducer stays pure.
- Saved data is validated on load and on import in `src/store/storage.ts`. A change to the shape of the data must keep old saves and old export files readable.
- Each push to `main` deploys to GitHub Pages. Work on a branch and open a pull request.
