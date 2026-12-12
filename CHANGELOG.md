# Changelog

Notable changes to Trudvang Legends Companion are documented here. Version 1.0.0 is the last release of [Trudvang Legends Rune Draw](https://github.com/paoloiulita/trudvang-legends-rune-draw) by Paolo Iulita, which this project forks.

## [Unreleased]

### Features

- Undo the last rune action of a campaign, with the U key or Ctrl+Z.
- Target odds: the chance to get a set of runes in the next draw, with an option for Wild runes to count as any type.
- Luck per hero and for the party: the runes drawn against the expected counts.
- Campaign journal with sessions, quests and chapters, and story keywords.
- Campaign notes on the play page, below the notes of the hero: the same text as on the Manage page, for the whole party.
- Installable app that works offline after the first visit, and a switch that keeps the screen on.
- The bag contents of each hero show the starting runes and the gained runes apart. Gain rune adds a gained rune, Remove rune takes a gained rune first, and "End adventure" removes every gained rune of the party after a confirmation.
- Combat planning for a hero: "Start combat" puts every rune back in the bag, "Draw 3" draws with no 7-rune limit, Dark runes go to the Miss track by themselves, a tap moves any other rune to the Miss track and back, and the Miss track shows its 5 slots and its zone. A full Miss track ends planning and the runes that fit nowhere go back to the bag. The planning shows the chance of a Dark rune and the chance that the next draw fills the Miss track, and survives a reload. "Combat over" ends the combat with every rune back in the bag.
- Exhaust and refresh the hero card: "Exhaust hero card" in planning returns the last runes drawn to the bag and flips the card, "Forced exhaust" flips it with no rune back, and "Refresh" flips it back. The exhausted card is saved, stays across combats, and shows in the hero switcher.
- The feat list shows the name, the type and the rune slots of the Level I feats of Volgr and Maelling, and of the Warrior and Ranger class feats for any hero of these classes. Dual slots show both runes. Typed names still win.
- Resolution and end of combat: once planning is over, the combat panel shows the effect of the Miss track (positive statuses, nothing, or negative statuses) and the Miss effect of an exhausted hero card on a full track. "Enemies defeated" gives 1 XP to each hero in the combat, and "Combat over" gives none. Both put every rune back in the bag after a short confirmation, and one undo takes the whole end back.
- The official class icon of each hero shows in the hero switcher, the hero header, the class picker and the class feats, the roster, the party list of the Manage page, the luck per hero table of the journal, and the campaign list. A hero with no class, or an expansion class, shows no icon.
- Tests: "Test" asks for the test type (Charisma, Agility, Intelligence or Strength, each with its rune) and the difficulty, and shows the exact chance of success. "Draw 7" draws 7 runes (or every rune when the bag holds fewer), marks the successes (runes of the type and Wild runes, never Dark runes) and shows success or failure. "Exhaust and draw again" flips a ready hero card, returns the runes drawn and draws 7 again. "End test" puts every rune back in the bag. A test survives a reload, waits for the end of a combat, and each step is undoable.
- Party combat: "Start combat" picks the heroes of the region who fight together, with the active hero picked by default. Each hero plans on their own, and the hero switcher shows the combat, the planning state and the Miss track count of each hero. When every hero of the combat has stopped or has a full Miss track, "Start resolution" keeps the effect of each Miss track; until that tap, "Exhaust hero card" still reopens planning, and from then on it is no longer offered. Heroes in other regions fight in their own combat at the same time; each combat ends on its own, with XP and runes back in the bag for its heroes only.

### Changes

- Dev tool for visual checks: `npm run snapshot` seeds a campaign from a named scenario, opens the app in headless Chrome and saves a screenshot of the page or of one region at each width, with a report of horizontal overflow.

## [2.0.0] - 2026-12-12

### Features

- Create, resume, rename and delete campaigns. Pick the characters of a campaign from the roster, or add custom characters.
- Save every campaign in local storage after each change, with the live rune bag of each character.
- Export one campaign or all campaigns to JSON, and import them again.
- Switch between the characters of a campaign with a tap, the number keys or the arrow keys.
- Draw 1, put one drawn rune back, and see the recent draws of each character.
- See the odds of each rune type for the next draw of 1, 2, 3 or 7 runes.
- Keep notes per character and per campaign.

### Changes

- The app uses hash URLs, so a page reload on GitHub Pages no longer returns a 404 error.
- Each push to `main` deploys to GitHub Pages through GitHub Actions.
- Strict TypeScript 7 type check, strict type-aware ESLint rules, Prettier, EditorConfig, Conventional Commits with commitlint and commitizen, Git hooks and Dependabot.

## [1.0.0] - 2026-11-03

### Features

- Browse the roster of 19 characters and view each character's rune bag.
- Draw up to three random runes at a time, or draw seven runes for a test.
- Track runes in the bag and in the current draw, with controls to exhaust three drawn runes or reset a draw.
- Customize each character's rune counts and restore the default bag.
- Save rune bag changes in browser local storage.
- View rune counts and drawn runes with distinct rune artwork.
- Use a responsive, mobile-first interface with a dark visual theme, updated logo, and locally bundled Roboto typography.

### Reliability and accessibility

- Prevent draws from exceeding the seven-rune limit or the available bag contents.
- Validate persisted rune data and safely fall back to default character data.
- Provide accessible labels for rune editing controls and drawn-rune sections.
- Include automated tests, lint checks, and a production build.

### Deployment

- Build for the GitHub Pages project URL and publish with `npm run deploy`.
