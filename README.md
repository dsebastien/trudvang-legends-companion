# Trudvang Legends Companion

A browser companion for the Trudvang Legends board game. It keeps your campaigns, the rune bag of each hero, and the odds of each draw.

Live version: https://dsebastien.github.io/trudvang-legends-companion/

## Credits

This project is a fork of [Trudvang Legends Rune Draw](https://github.com/paoloiulita/trudvang-legends-rune-draw) by [Paolo Iulita](https://github.com/paoloiulita). The rune draw rules, the roster of characters with their default rune bags, the rune artwork, and the visual design come from his work. Thank you, Paolo.

Trudvang Legends is a board game by CMON. This project is not affiliated with CMON. The class icons are the official icons of the game, taken from the Trudvang Legends rulebook and the Westmark, Wildland and Darkwoods rules by CMON. They belong to CMON and will be removed if CMON asks.

## Features

- Create a campaign: give it a name and pick its characters from the roster. You can also add custom characters.
- Resume a campaign at any time. Each change is saved in the local storage of your browser.
- Export a campaign, or all campaigns, to a JSON file. Import the file on another device or browser.
- Share a campaign with a link or a QR code: "Share" on the campaign page. The campaign travels inside the link, after the `#`, so no server receives it. Anyone with this link can read the campaign, and the link stays in the browser history of each device that opens it. Opening the link shows the campaign and its heroes, and "Import" adds it as a JSON import does. The draw logs and the undo steps stay on the device that shares.
- Switch between the characters of the campaign with one tap or one key. Each character keeps its own bag and its own drawn runes.
- Play a combat as the rulebook does: "Start combat" picks the heroes of the region who fight together, and puts every rune of those heroes back in the bag. Each hero draws 3 runes at a time with no 7-rune limit. Dark runes go to the Miss track by themselves. With feat cards whose rune slots the app knows, you tap each rune drawn onto a free slot it fits, a rune that fits no free slot goes to the Miss track by itself, and a full feat shows "Active". With other cards, a tap moves a rune to the Miss track and back. A full Miss track or "Stop drawing" ends planning. Once every hero of the combat is done, "Start resolution" shows the effect of each Miss track. "Enemies defeated" gives 1 XP to each hero in the combat; "Combat over" gives none.
- Get the 4 feat cards of each hero in a combat: tap the physical cards the players drew, or let the app draw them from a simulated feat deck with its discard pile. The combat panel shows each card with its type, its rune slots and the runes on them, and the chance that the next draw fills it. "Draw 1 more feat" serves the effects that play a feat. "Reset feat deck" puts every card back in the deck.
- Exhaust the hero card in a combat to return the last runes drawn, or with "Forced exhaust" for an effect. "Refresh" flips the card back.
- Run a test: pick the test type (Charisma, Agility, Intelligence or Strength) and the difficulty, read the exact chance of success, draw 7 runes and see the successes and the result. "Exhaust and draw again" uses the hero card to draw 7 more.
- Make a free draw for a card effect: pick how many runes with − and + or type the number, with no 7-rune limit, draw them, then put them back one by one with a tap, or all at once. A free draw waits for the end of a combat or a test.
- See the contents of the bag and the odds for each rune type: the next rune, at least one and at least two in the next draw, and the expected count.
- Keep the starting runes and the gained runes of each hero apart: gain or remove a rune, fix the starting runes, or reset them to the default bag of the roster. "End adventure" removes the gained runes of the whole party.
- Keep notes per character and per campaign, and read the recent draws of each character.
- Undo the last action of the campaign: a combat step, a test step, a free draw, a rune put back, an exhaust, XP, or a change of a bag.
- Tell the app which runes you need, for example 2 Fire and 1 Earth, and read the chance to get all of them in the next draw. An option lets Wild runes count as any type.
- Follow the luck of each hero and of the party: the runes drawn against the counts the bag made likely.
- Keep a campaign journal: sessions with their date and notes, quests and chapters, and story keywords.
- Install the app on a phone or a computer, and use it without a network after the first visit. A switch keeps the screen on during play.

### Keyboard shortcuts

On the campaign page:

| Key         | Action                                                                |
| ----------- | --------------------------------------------------------------------- |
| `1` to `9`  | Select a character                                                    |
| `←` and `→` | Select the previous or the next character                             |
| `C`         | Open the picker of a new combat. `Enter` then starts the combat       |
| `Escape`    | Close the picker of heroes                                            |
| `D`         | In a combat, draw 3 runes. In a test, draw the 7 runes of the test    |
| `S`         | In a combat, stop drawing                                             |
| `E`         | In a combat, exhaust the hero card. In a test, exhaust and draw again |
| `V`         | In a combat, start resolution once every hero of the combat is done   |
| `T`         | Open a test, then draw its 7 runes once the test type is picked       |
| `F`         | Free draw of the chosen number of runes                               |
| `R`         | Put the runes of the free draw back in the bag                        |
| `X`         | Add 1 XP                                                              |
| `U`         | Undo (also `Ctrl+Z` or `Cmd+Z`)                                       |

The keys do nothing while you type in a text field. A held key acts once. While the picker of heroes is open, only `Escape`, `X` and `U` act.

## Development

Use Node.js 24 or newer (see `.nvmrc`).

```sh
npm ci
npm run setup
npm run dev
```

`npm run setup` activates the Git hooks of the repository (Git 2.54 or newer). The pre-commit hook formats the staged files with Prettier. The commit-msg hook checks the message against [Conventional Commits](https://www.conventionalcommits.org/) with commitlint. Use `npm run commit` to write a commit message with a guided prompt.

## Checks

```sh
npm run tsc
npm run lint
npm run format:check
npm test
npm run build
```

`npm run validate` runs the type check, the linter, the format check and the tests in sequence. `npm run format` formats every file. Use `npm run preview` to serve the production build on your computer after `npm run build`.

The type check uses TypeScript 7 with a strict configuration. ESLint uses TypeScript 6 through typescript-eslint, which does not support TypeScript 7 yet.

## Deployment

Each push to `main` runs the checks in GitHub Actions and deploys the build to GitHub Pages. Pull requests run the same checks without a deployment.

The Vite `base` setting is `/trudvang-legends-companion/`. Change it if you deploy under a different URL path.
