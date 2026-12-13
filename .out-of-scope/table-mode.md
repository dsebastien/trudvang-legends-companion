# Table mode

The app has no table mode: no view that puts every hero of the campaign side by side, each with its own draw actions,
on one shared screen.

## Why this is out of scope

Table mode was proposed when the app had one free draw mode per hero (Draw 3, Draw 1, Exhaust 3, Put all back). One
column of buttons per hero fit that model. The app now follows the rules of the game instead (ADR 0001):

- In a combat, each hero plans alone: feat cards drawn or picked, runes placed on rune slots or on the Miss track,
  exhaust, stop. That flow needs the full combat panel, and four of them side by side do not fit a tablet.
- Tests, health, Chronicle points and status tokens add more per-hero controls.
- The hero switcher already shows, for every hero, health, Chronicle points, the combat, "Planning" or "Stopped" and
  the Miss track count. One tap switches to a hero.
- Each player can open the campaign on their own phone through the share link or a JSON export.

A table mode would duplicate every per-hero control for a small gain over the switcher.

## Prior requests

- #4: "Table mode: all heroes on one screen"
