# Trudvang Legends Rune Draw

A small browser application for drawing and managing rune bags in the Trudvang Legends board game.

## Features

- Choose a character and draw runes from its bag.
- Draw three runes at a time, or draw seven for a test.
- Exhaust the last three drawn runes back into the bag.
- Edit or reset a character's rune counts.
- Rune count changes are saved in the current browser's local storage.

## Development

Use Node.js 24 or newer.

```sh
npm ci
npm run dev
```

## Checks

```sh
npm test
npm run lint
npm run build
```

Use `npm run preview` to serve the production build locally after building.

## Deployment

The production build is configured for the GitHub Pages project URL
`https://paoloiulita.github.io/trudvang-legends-rune-draw/`.

```sh
npm run deploy
```

The deploy script builds the app and publishes `dist/` with `gh-pages`. Update the Vite `base` setting if deploying under a different URL path.
