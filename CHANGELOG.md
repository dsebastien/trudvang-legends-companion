# Changelog

Notable changes to Trudvang Legends Rune Draw are documented here.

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
