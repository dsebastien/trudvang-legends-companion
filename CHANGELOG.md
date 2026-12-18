# Changelog

Notable changes to Trudvang Legends Companion are documented here. Version 1.0.0 is the last release of [Trudvang Legends Rune Draw](https://github.com/paoloiulita/trudvang-legends-rune-draw) by Paolo Iulita, which this project forks.

## [3.12.0] - 2026-12-18

### Features

- Hero strip in the combat panel: in a combat, in planning and in resolution, the combat panel now shows, right under its heading, the health and the Chronicle points of the hero with their − and + buttons, and the status tokens of the hero as small chips. The buttons do the same as in the Health panel, with the same limits and the same undo steps. The full panels stay on the page. In resolution, a token that the Miss track did not trigger is dimmed and struck through, and screen readers hear "not triggered". For example, with a full Miss track only the negative statuses trigger, so a "Deal +1 attack" token is struck through. In resolution, the Miss track effects box has a new line with the attack and block changes of the round from the triggered status tokens, for example "Block −1 (1 status token)" or "Attack +2 (2 status tokens) · Block −1 (1 status token)". The line does not show when nothing changes an attack or a block. The Miss track itself gives no attack or defense number: it only decides which statuses trigger. In resolution, the Health panel and the Statuses panel now come right after the combat panel, before "In the bag". Planning keeps its order. The class panels (Guards, Hexes) and the class token rows do not move.
- Attack and end buttons in a combat: under each enemy in resolution, the attack button of the hero now says "Attack it" (it was "Attack"), and the attack button of the enemy says "It attacks" (it was "Enemy attack"). Under "Enemies defeated" and "Combat over", a line says what each one does: "Defeated: each hero gains 1 XP. Over: no XP, the enemies left stay in the region." While an enemy still stands, only the "Over" part shows, because the app does not offer "Enemies defeated" then. The confirmation questions do not change.
- Fewer controls in a combat: "Draw 3" and "Stop drawing" now disappear once the hero stopped drawing or the Miss track is full. Before, they came back disabled. "Exhaust hero card" stays in planning, greyed out when the hero cannot use it. An exhaust brings "Draw 3" and "Stop drawing" back. In resolution, the heading of the feat cards no longer shows the "N / 4 picked" count. It still says how many cards were discarded, when there are some. The Test row ("No test during a combat") is gone in a combat and comes back after it. The Items deck panel starts folded in a combat, because the combat panel already shows the active item. The players can open it, and it is open again after the combat. The Statuses panel shows only the active tokens and "Add status", with no "Empty" boxes. This applies everywhere, also outside a combat. When "Draw 3" and "Stop drawing" disappear as planning ends, the keyboard focus moves to "Exhaust hero card" when it can be used, else to "Start resolution", else to the combat heading.
- Enemy line under the combat heading: under "Combat N" and its phase, one line now names the enemies still standing, grouped by name with counts, for example "vs Draugr ×2, Draugr chief". Defeated enemies are left out. When none is left, the line says "All enemies defeated". The line does not show when the players picked no enemy in the app. A long list wraps. The app has no region name for a combat, so the line shows no region.
- Room for enemy ability effects: in Enemy kinds, each ability field now takes up to 80 characters (it was 40), in a box of 2 lines. A hint under the fields says "Name and effect, in your own words. Up to 80 characters each." The placeholder gives a made-up example. Enter in an ability field saves the kind. In a combat, the enemy line and the ability line of an enemy attack show the whole text. Old saves, export files and share links load as before. When a campaign is too big for a QR code, the share page says so and the link still works, as before.
- Exhaust controls in the combat panel: in a combat, the hero card row (Ready or Exhausted, "Exhaust hero card" in planning, "Forced exhaust", "Refresh") now sits inside the combat panel, under the draw buttons in planning and after the hero strip in resolution. Outside a combat, it stays above the combat area as before. Each exhaust button has one line with its rule: "Exhaust hero card: your choice, the last runes drawn go back to the bag (R p.19)." and "Forced exhaust: when an effect exhausts the hero, no rune goes back." In planning, after "Exhaust hero card", the focus moves to "Draw 3". When each button is available does not change.

### Changes

- Dev tool for visual checks: a new snapshot scenario, `combat-many-enemies` (6 kinds, 9 enemies), shows the enemy line under the combat heading.

## [3.11.0] - 2026-12-18

### Features

- Folded panels on the play page: seven panels now start folded, at every screen width. On the hero board, they are Odds, Luck, Recent draws and the notes on the hero ("Notes on" and the name of the hero). Under the hero board, for the whole campaign, they are Enemy attack deck, Enemy kinds and Campaign notes. A tap on the title of a panel ("Show ▾" or "Hide ▴") opens or closes it. A folded panel shows only its title row. Each panel remembers whether it is open, on this device only: one setting per panel, the same for every hero and every campaign. This setting is never in a campaign, an export file or a share link. A folded title still shows a short hint: "N of 12 cards left" for Enemy attack deck, "N kinds" for Enemy kinds, "N drawn" for Luck, "N draws" or "No draw yet" for Recent draws, and "Has notes" or "Empty" for the notes on the hero and Campaign notes. Odds has no hint, and its choice of the number of runes to draw (1, 2, 3, 7) is now inside the panel. The Party luck panel of the Journal page, the notes field of the Manage page, the Enemies on the map panel and every other panel do not fold. "Experience and feats" was already folded by default and does not change. Nothing changes in campaigns, saves or share links.
- Rune slots of the feat cards in a combat: in a combat, every rune slot of a feat card in hand now has the same size, a 44 px ring with the rune inside always at the same size. This holds for an empty slot, a filled slot and a slot where the chosen rune can go. A slot that takes one of two rune types is a wider ring with both runes. Before, the size changed with the state of the slot (4 sizes), and only the slots the players could tap were large. The state now shows only by the border: gold when a rune is on the slot (a slot that takes two rune types keeps a gold border), dashed when the chosen rune can go there, a glow when the slot is chosen. A Legendary or Ultimate card with 3 slots still fits on a phone, and a long card name can wrap. The feat lists outside a combat (the hero board, the Heroes page) keep their small slots.
- Discard button of the feat cards in a combat: the "Discard" button of a feat card in hand now sits at the bottom right of the card, under the rune slots. It is small and red, and it no longer takes a row of its own under the card text. The area that takes the tap is at least 44 x 44 px, larger than the visible button, and stays inside the card. When Discard must wait ("Discard waits until every rune you drew is placed."), the button is muted but still readable. Its action does not change.

### Changes

- Tap-target check of the dev tools: the snapshot check `npm run snapshot -- --targets 44` now accepts a small control when an invisible hit area of at least 44 x 44 px contains it and takes taps. A hit area placed away from the control, or one that takes no taps, still fails. The CSS test checks the declared hit area of the Discard button.

## [3.10.0] - 2026-12-16

### Features

- Engage line: on the hero board, under the title of the "Take your turn" block, a short line now gives the Event draw rule of the Engage phase: "Engage: heroes in a region with enemies fight them. Each dry-land region with heroes and no enemies draws 1 Event card, none on a Ship or an Adventure Map." The rule comes from the rulebook, pages 24, 30 and 32. The line hides during a combat, a test and a party test. It is a reminder only: the app does not count the Event cards. Nothing is saved, and campaigns, saves and share links do not change.

### Changes

- Dev tool for visual checks: at each start, `npm run snapshot` now removes the temporary Chrome profiles that older runs left when they were stopped hard (a kill, a timeout). It removes only the folders older than one hour, so a run that goes on at the same time keeps its own.

## [3.9.0] - 2026-12-16

### Features

- House rule: a drawn Wild rune now matches any rune type that the players guess with Omenspeaker's Improvised Sonata and Empathy, Dark included. It is not a printed rule, because the cards do not say. It is the same reading as for Gust Strike, where a Wild rune counts as a Wind rune. Before, a Wild rune matched only a Wild guess. Fear Song does not change.
- Guess odds line: in the combat hand, the "Guess odds" line of Improvised Sonata and Empathy now gives, for each rune type, the chance that the draw matches that guess: the runes of that type plus the Wild runes, divided by all the runes in the bag now. The runes on the table are not in the bag. The Wild entry still shows on its own and counts only the Wild runes. When the bag holds a Wild rune, a rune type with no rune of its own in the bag shows too. The entries then add up to more than 100%, and the line ends with "(a Wild rune matches every type)". With no Wild rune in the bag, the line is the same as before. The app still applies nothing: the players resolve the guess at the table.

## [3.8.0] - 2026-12-15

### Features

- Party combos on the Heroes page: a new section, "Party combos", under the table shows the top 5 parties for 2, 3 and 4 players. It helps the players choose a party. It is not a rule of the game, and the page says so. The section uses only the heroes of the boxes that are on in the box filter, at the level chosen on the page (Level I, Level II, Legendary). The app never picks a hero that the box filter hides. A legal party has no 2 heroes of one class (rulebook p.8), at least 1 hero whose role is damage, and at least 1 hero whose role is defense or support. The roles are the roles of the table, so they change with the level and the filter. Morkka has no fixed class on this page, so Morkka never clashes with another hero. The page ignores the class that the players choose for Morkka in a campaign. The app sorts the parties first by the count of different main rune types, then by the count of different roles, then by the sum of the overall scores. The main rune type of a hero is the largest share of the starting bag that is not Dark. Wild is a type of its own.
- Party lists: a hero shows in at most 2 of the 5 parties of a size, so the 5 parties are not near copies. When the box filter leaves too few heroes for 5 such parties, the best skipped parties fill the list. The first party is always the best legal party. The page says this rule in one line. Each party shows its heroes, with the class icon of each hero that has a class, and a reason line with the 3 numbers, for example "4 rune types, 3 roles, score 14.2". When the box filter leaves fewer heroes than a size needs, that size says "Turn on more boxes: N heroes are needed, N shown." When no legal party exists, it says "No legal party of N among the heroes shown." The page changes nothing and saves nothing new: the parties come from the table, the level picker and the box filter, and the box filter stays saved on the device only.

## [3.7.0] - 2026-12-15

### Features

- Hero card of Sigge, the Warlock of Westmark: he gets the max health of the card (9), the starting bag of the card (Water 3, Wind 3, Earth 1, Fire 3, Dark 5), and the 4 hero feats at Level I, Level II and Legendary, with their rune slots and each effect as a short line. The app shows these effects and does not apply them. Sigge has Selection, Hexes Wall, Dark Light and Dark Power. Hexes Wall is a Block card, and the other 3 are Skill cards. Their effects use the same Hex actions as the Hexes panel: cast, forecast and strengthen. With Sigge, every hero of the app follows its hero card, and the setup card shows only for custom heroes. An old save of Sigge with an empty bag keeps the empty bag, and the setup card shows for him until the players fill it.
- Warlock class: the class feats Immolation (Attack) and Blood Spawn (Skill) at Level I, Level II and Legendary, the Ultimate cards Ultimate Mutation and Ultimate Battlecry, and the starting item Warlock's Staff, which costs 2 Chronicle points to use. Sigge or any hero of the class gets them as a hero of a core class does, Morkka included when the players choose the Warlock class for him. "Attack" fills the base damage of Immolation in the hero attack form. Its consume bonus shows as a line only. With the Warlock, every class of the app has its class feats, Ultimate cards and starting item.
- Battlecry in the Hexes panel: the Hexes panel of a Warlock has a check box "Battlecry: each Hex works twice this round". The players tick it after they play Ultimate Battlecry at the table. The app checks nothing. While it is on, each Hex can be used twice in the round, and each Hex shows its uses ("Used 1 of 2"). The planning and resolution rules of each kind of Hex still apply. A rune Hex used twice adds 2 runes to the next planning draw. "End round" and "End adventure" turn it off. When the players turn it off in the middle of a round, a Hex used once counts as used. Each tap is one undo step. The check box is kept in saves, export files and share links, and old saves, files and share links load with it off.
- Heroes page: a new read-only page, "Heroes", opens from a link in the header and needs no campaign. Its table lists every hero of the app with the class, the box, the max health, the share of each rune type in the starting bag, the damage and block of the 4 hero feats, the counts of Fast, healing and Chronicle point cards, a role (damage, defense or support, with its 3 scores from 0 to 100) and a "Strong at" line. A level picker (Level I, Level II, Legendary) chooses the level of the feat numbers. Every column sorts both ways. The numbers come only from the hero cards in the app: class feats, Ultimate cards, items and story cards do not count. A health token is not healing, and only cards marked Fast count as Fast. On a phone, the table scrolls sideways inside its own area, and the page does not.
- Overall rank on the Heroes page: a weighted sum, with the weights shown under the table: 2 × damage, 2 × block, 1 × max health, 1 × healing, 1 × Chronicle and 1 × Fast, each scaled from 0 to 1. The rune shares are not in it. Equal scores share a rank.
- Box filter on the Heroes page: one chip per box. The table, the scores, the roles, "Strong at" and the rank use only the heroes of the chosen boxes. At least one box stays on. The filter is saved on the device, never in a campaign, an export file or a share link.

## [3.6.0] - 2026-12-15

### Features

- Hero cards of the Wildland heroes Hjordis, Nanna and Ulf: each gets the max health of the card, the starting bag of the card, and the 4 hero feats at Level I, Level II and Legendary, with their rune slots and each effect as a short line. The app shows these effects and does not apply them. Hjordis (Ranger, max health 8) has Wild Senses, Wild Hit, Razor Strike and Analytical Block. Nanna (Rogue, max health 9) has Burden, Thirst Strike, Teeming and Close Strike. Ulf (Warlord, max health 9) has Supply, Combined Speed, Synchronized Swap and Leadership, which all work with his guards; his Guards panel does not change. With them, every Wildland hero follows its hero card. The setup card stays for Sigge (Warlock) of Westmark and for custom heroes.
- Warlord class: the class feats Combined Hit and Safeguard at Level I, Level II and Legendary, the Ultimate cards Ultimate Combo and Ultimate Preparation, and the starting item Warlord's Gear, which costs 2 Chronicle points to use. Ulf or any hero of the class gets them as a hero of a core class does, Morkka included when the players choose the Warlord class for him.
- Discard bonus reminder: when a hero discards a feat card in a combat and the card has a "Discard bonus:" line (the Sentinel cards Thrust and Ultimate Whirlwind, Luriele's Ease and Lead Up), the combat panel lists that line under the discarded cards, in planning and in resolution. A note says that the app applies nothing: the players apply the bonus at the table. Undo takes the line away with the discard.
- Omenspeaker guess odds: in the combat hand, Improvised Sonata and Empathy show the chance of each rune type for a draw of 1 rune from the bag as it is now ("Guess odds: ..."), with a Wild rune as its own entry. Fear Song shows the chance of each modifier of the next Enemy Attack card, and of a Miss, from the deck the app tracks, in both deck modes. The app applies nothing.
- "Attack" fills the base damage of Razor Strike, Thirst Strike, Close Strike, Combined Speed and Combined Hit in the hero attack form, as it does for the other Attack cards. Wild Hit deals damage but is a Skill card, so "Attack" does not offer it.

## [3.5.0] - 2026-12-15

### Features

- Hero cards of the Westmark heroes Didre, Lagertha, Njord, Omenspeaker and Luriele, and of the Wildland hero Einar: each gets the max health of the card, the starting bag of the card, and the 4 hero feats at Level I, Level II and Legendary, with their rune slots and each effect as a short line. The app shows these effects and does not apply them. With them, these heroes no longer ask for the setup card. The setup card stays for Sigge (Warlock) of Westmark, for Ulf (Warlord), Nanna and Hjordis of Wildland, and for custom heroes.
- Sentinel class: the class feats Thrust and Steadiness at Level I, Level II and Legendary, the Ultimate cards Ultimate Skillset and Ultimate Whirlwind, and the starting item Sentinel's Spear, which costs 2 Chronicle points to use. Luriele or any hero of the class gets them as a hero of a core class does, Morkka included when the players choose the Sentinel class for him. Some Sentinel cards, and Luriele's Ease and Lead Up, have a "Discard bonus:" line: the effect of the card when it is discarded.
- Companions: each hero keeps a list of the Companions the players name, each one ready or used. "Use" and "Ready again" work at any time, on the hero board and in the combat panel. "End adventure" makes every Companion ready again. A hero holds 20 Companions at most. Each action is one undo step. The Companions are kept in saves, export files and share links.
- Warlock Hexes: a hero of the Warlock class (Sigge, or a hero set to Warlock) has a Hexes panel with the pool of 12 Hex tokens and the 2 columns of the Hexes card. It has Cast (a random Hex from the pool, or a revealed Hex by choice), Forecast, Consume, Strengthen, Use and End round, and it shows the odds of each kind of Hex for the next cast. A used rune Hex adds 1 rune to the next planning draw, and the draw button, the cap and the odds follow. A used feat Hex points to "Draw 1 more feat". Health, block and damage Hexes show their effect only. Use needs a combat: rune and feat Hexes work while the players still draw runes in combat planning, and health, block and damage Hexes after Start resolution. "End adventure" puts every Hex back in the pool face down. Each action is one undo step. The Hexes are kept in saves, export files and share links.
- Thorn Beast: a campaign setting "Thorn Beast in play", off by default, in the enemy attack deck panel under the deck mode choices. With it on, each hero board has a Thornroot tokens row from 0 to 12, with minus and plus. A row of taps is one undo step. The party holds 12 tokens at most: plus turns off when the party has 12, and the row says how many more the party can take. "End adventure" sets every count to 0. Turning the setting off hides the rows and keeps the counts. The setting and the counts are kept in saves, export files and share links, and old saves, files and share links load with 0 tokens and the setting off.
- The rune slot buttons of combat planning are 44 px high, for taps on a phone. They were 40 px.
- Cards with a misprinted title are listed under the right name and level. Lagertha's "Companionship I", which has Level II values, is Companionship II. Luriele's "Legedary Iteration" is Legendary Iteration. Einar's second "Legendary Opportunity Hit" is Legendary Reflection.

## [3.4.0] - 2026-12-15

### Features

- Hero cards of the Muspelheim heroes Alteric, Dorvid, Jharuk, Morkka and Yollannii, and of the Darkwoods heroes Vorkal, Ymir and Johrus: each gets the max health of the card, the starting bag of the card, and the 4 hero feats at Level I, Level II and Legendary, with their rune slots and each effect as a short line. The app shows these effects and does not apply them. The class feats and Ultimate feats of their class still show. Vorkal's cards use the Hum tokens of his hero board. With them, no Muspelheim or Darkwoods hero asks for the setup card. The setup card stays for the heroes of Westmark and Wildland and for custom heroes.
- Morkka has no class of his own: the players choose any class for him in the class picker of the feats panel, and he gets the class feats, the Ultimate feats and the starting item of that class when the app has them (not for the Warlock, Warlord and Sentinel, which the players type from their cards). The class picker of every hero warns, with no block, when another hero of the campaign already has that class. His starting bag holds 2 Wild runes. He is the first hero who starts with Wild runes.
- Demon Hunter class: the class feats Combustion and Bloodlust, the Ultimate cards Sacrifice by Blood and Hunting, and the starting item Demon Hunter's Axe. Johrus or a custom hero of the class gets them as a hero of a core class does.
- Johrus's Demonic Flare is the first card with two types, Attack and Block. Both tags show, "Attack" fills in its damage, and its block value shows too.
- Dora's hero board has a Sheik stance row with 3 stances: Vulnerable, Aggressive and Defensive. One stance is active. Dora starts on Vulnerable and goes back to it after "End adventure". Each tap is one undo step. The app applies no stance bonus.
- Yrvvi's hero board has a Rot tokens row from 0 to 4, the tokens on her hero card, with the pool of the box beside it. "End adventure" sets it to 0.
- House rule: a Wild rune on the rune slots of Gust Strike (Mell) counts as a Wind rune for its bonus in the hero attack form. The "Attack" button says so, for example "+2 for 1 Wind and 1 Wild rune".
- The text links and the check fields are at least 44 px high, for taps on a phone.
- Cards with a misprinted title (Jharuk's "Legendary Frozen Axe", which is Legendary Frozen Block, and Morkka's "Growth I" and "Protection I", which are Level II cards) are listed by their printed values, under the right level, with a note.

## [3.3.1] - 2026-12-15

### Fixes

- A hero with an empty rune bag who takes a test, alone or in a party test, now has the same saved data in the app, in an export file and in a share link. Before, the copy in a file or a link differed a little from the one in the app. Nothing changes on screen.

## [3.3.0] - 2026-12-14

### Features

- Hero cards of the Lost Stories heroes Tolgjar, Mell, Mordhan, Agnarbork, Hjalmar, Waldkarl, Yrvvi and Valvoja: each gets the max health of the card, a starting bag checked against the card, and the 4 hero feats at Level I, Level II and Legendary, with their rune slots and every effect in numbers and keywords. The app shows these effects and does not apply them, apart from the two attack bonuses below. The class feats and Ultimate feats of their class still show. With them, all 13 Lost Stories heroes follow their hero card and none asks for the setup card. The setup card stays for the heroes of Westmark, Wildland, Darkwoods and Muspelheim and for custom heroes.
- "Attack" fills in two card bonuses in the hero attack form: Gust Strike (Mell) adds its bonus per Wind rune on the rune slots of the card itself, and Weakness Strike (Agnarbork) adds its bonus when the hero has 2 or more negative status tokens. The button says how much the bonus adds and why, or what is missing.
- Cards with a misprinted title (one of Waldkarl's, two of Yrvvi's) are listed by their printed values, under the right level, with a note.

## [3.2.0] - 2026-12-14

### Features

- Hero cards of the Lost Stories heroes Ivor, Snorri, Ketil, Iona and Dora: each gets the max health of the card, a starting bag checked against the card, and the 4 hero feats at Level I, Level II and Legendary, with their rune slots and every effect in numbers and keywords. The app shows these effects and does not apply them: "Attack" fills the base damage of the card. The class feats and Ultimate feats of their class still show.
- Setup card: a hero with no starting runes or no max health (an expansion hero from Westmark, Wildland, Darkwoods or Muspelheim, a Lost Stories hero whose card the app does not have yet, such as Valvoja, or a custom hero) shows a setup card with a stepper per rune type and a max health stepper. Save sets the starting runes and the max health in one undo step, so "End adventure" keeps them.
- Resolution has its own layout: after "Start resolution" the combat panel says "Resolution", hides the planning controls and the odds, folds the feat cards to their name and effects, and shows the Miss track effects, the enemies, the feat cards and the items in that order. Undo brings planning back.
- One-hand controls: every button, stepper and chip of the combat, test and hero board panels is 44 px high at least. The enemy count, the attack total and the defense are steppers, the defending hero and the outcome pair of a party test are chips. Defeat moves into a More menu on the enemy row, next to a new Remove: the enemy leaves the combat without being defeated, and an enemy taken from the map goes back to the map with its damage. Each is one undo step.
- Compact hero switcher: each tab shows the class icon, the name, the health and one short state (Defeated, the Miss track in a combat, Test, or Exhausted), so 4 heroes fit on a phone. The Chronicle points now show only on the hero card. The hero rows of a party test and the names in the "In this combat" line open that hero.
- Undo sits at the right end of the sticky hero switcher.
- Shorter play page: "Experience and feats" is folded to one summary line with "Level up" (the fold is a setting of the device), the Items deck opens its add form on "Add item", and in a combat the combat panel comes right under the hero card.
- Attacker choice in the hero attack form, with the active hero by default; the form keeps the last attacker of each enemy.
- The enemy attack form shows the odds of the next attack card of that enemy: Miss, the expected modifier on a hit, and the chance of each ability of the enemy.
- New campaign says which steps are missing before "Start the campaign" turns on.
- Permanent statuses look apart from the status tokens, with a visible label and their trigger.
- Clearer words, no text under 11 px, and one wording for the next draw of 3 runes in the combat odds ("Next Draw 3").
- The QR code of the Share page opens full screen.
- Free draw: chips to pick the number of runes in one tap, and a count of the drawn runes by type.
- The attack prefill of Frenzy Strike shows the cost of each extra use.
- Shorter share links (format 2): about 40% shorter, with a smaller QR code. Old links keep opening, and a link from a newer version of the app says so.

### Fixes

- The keyboard shortcuts now work after a tap on a check box or a chip. Before, they did nothing while the check box had the focus.

## [3.1.0] - 2026-12-14

### Features

- Expansion heroes: the roster holds the 37 heroes of the core box, Lost Stories, Westmark, Wildland, Darkwoods and Muspelheim, each with its box and class. The hero picker of New campaign and Add characters groups them by box; each box opens and closes, and the core box and every box with a picked hero start open. The heroes of Westmark, Wildland, Darkwoods and Muspelheim start with an empty bag and no max health, which the players set from the hero card. Morkka has no class. A roster hero of a core class, from any box, gets the starting item, the class feats and the Ultimate feats of the class; a saved Lost Stories hero takes the class of the roster, and the Items deck offers its starting item. "Hjalamr" is now "Hjalmar", and old saves, files and share links follow.
- Demon Hunter class (Darkwoods), next to the Warlock, Warlord and Sentinel.
- Official icons of the Warlock, Sentinel, Warlord and Demon Hunter, wherever a class icon shows.
- Hum tokens: Vorkal's hero board has a Hum tokens row from 0 to 6, usable at any time. A row of taps is one undo step, "End adventure" sets it to 0, and old saves, files and share links load with 0.
- Warlord guards: a hero of the Warlord class has a Guards panel with 2 guards, each with health from 0 to 5 and a refreshed or exhausted side. A guard at 0 has fallen and stays exhausted until the players raise its health and refresh it. When a guard has fallen, the panel shows the travel cost in Chronicle points (nothing is charged). "End adventure" sets every guard back to 5 and refreshed. A row of taps on the health of one guard is one undo step, and each flip is one undo step. Old saves, files and share links load with 2 guards at 5.
- Discard a feat card: each card in the combat hand of every hero has "Discard", in planning and in resolution. In "Draw in the app" mode the card goes to the discard pile; in "Pick my cards" mode it leaves the hand and cannot be picked again in that combat. Its runes stay out of the bag until the combat ends. "Discard" waits until every rune of the draw is placed, and says so. Each discard is one undo step.

### Documentation

- The rules of Westmark, Wildland and Darkwoods, summarized from their official rules pages, with what the app models and what it leaves to the players.

## [3.0.0] - 2026-12-14

### Features

- Enemy attack deck on the play page: one deck of 12 cards for each campaign, with the cards left, the cards revealed since the last shuffle and the exact odds of the next card (modifiers, Miss, Ability 1 and Ability 2 triggers, reshuffle, expected modifier). Record the physical card or let the app draw it; a +3 or a Miss, "End adventure" and "Shuffle deck" reshuffle. Each card and shuffle is one undo step.
- Undo the last rune action of a campaign, with the U key or Ctrl+Z.
- Target odds: the chance to get a set of runes in the next draw, with an option for Wild runes to count as any type.
- Luck per hero and for the party: the runes drawn against the expected counts.
- Campaign journal with sessions, quests and chapters, and story keywords.
- Campaign notes on the play page, below the notes of the hero: the same text as on the Manage page, for the whole party.
- Installable app that works offline after the first visit, and a switch that keeps the screen on.
- The bag contents of each hero show the starting runes and the gained runes apart. Gain rune adds a gained rune, Remove rune takes a gained rune first, and "End adventure" removes every gained rune of the party after a confirmation.
- Combat planning for a hero: "Start combat" puts every rune back in the bag, "Draw 3" draws with no 7-rune limit, Dark runes go to the Miss track by themselves, a tap moves any other rune to the Miss track and back, and the Miss track shows its 5 slots and its zone. A full Miss track ends planning and the runes that fit nowhere go back to the bag. The planning shows the chance of a Dark rune and the chance that the next draw fills the Miss track, and survives a reload. "Combat over" ends the combat with every rune back in the bag.
- Exhaust and refresh the hero card: "Exhaust hero card" in planning returns the last runes drawn to the bag and flips the card, "Forced exhaust" flips it with no rune back, and "Refresh" flips it back. The exhausted card is saved, stays across combats, and shows in the hero switcher.
- The feat catalog holds every level of the feats of the 6 heroes of the core box (Volgr, Maelling, Felerion, Briya, Lydana and Kattly), of the class feats of the Warrior, Ranger, Bard, Rogue, Dimwalker and Vitner Weaver for any hero of these classes, and of their Ultimate feats, with the rune slots (3 on 18 Legendary cards and on the Ultimate cards) and every effect of each card as short lines in numbers and keywords: the damage, the block, the damage to the attacker and Fast, then each cost, condition and choice, Skills and both options of the Ultimate cards included. The feat list, the Ultimate choice and the combat panel show the card at the current level; in a combat, runes go on the slots of a Level II, Legendary or Ultimate card, with the odds per card. Dual slots show both runes. Typed names still win.
- Resolution and end of combat: once planning is over, the combat panel shows the effect of the Miss track (positive statuses, nothing, or negative statuses) and the Miss effect of an exhausted hero card on a full track. "Enemies defeated" gives 1 XP to each hero in the combat, and "Combat over" gives none. Both put every rune back in the bag after a short confirmation, and one undo takes the whole end back.
- The official class icon of each hero shows in the hero switcher, the hero header, the class picker and the class feats, the roster, the party list of the Manage page, the luck per hero table of the journal, and the campaign list. A hero with no class, or an expansion class, shows no icon.
- Tests: "Test" asks for the test type (Charisma, Agility, Intelligence or Strength, each with its rune) and the difficulty, and shows the exact chance of success. "Draw 7" draws 7 runes (or every rune when the bag holds fewer), marks the successes (runes of the type and Wild runes, never Dark runes) and shows success or failure. "Exhaust and draw again" flips a ready hero card, returns the runes drawn and draws 7 again. "End test" puts every rune back in the bag. A test survives a reload, waits for the end of a combat, and each step is undoable.
- Party combat: "Start combat" picks the heroes of the region who fight together, with the active hero picked by default. Each hero plans on their own, and the hero switcher shows the combat, the planning state and the Miss track count of each hero. When every hero of the combat has stopped or has a full Miss track, "Start resolution" keeps the effect of each Miss track; until that tap, "Exhaust hero card" still reopens planning, and from then on it is no longer offered. Heroes in other regions fight in their own combat at the same time; each combat ends on its own, with XP and runes back in the bag for its heroes only.
- Free draw for card effects: pick a number of runes with − and + or type it (1 or more, with no 7-rune limit), draw them, and put them back one by one with a tap or all at once. A free draw shows in the recent draws and the luck, is undoable, and waits for the end of a combat or a test. The odds panel follows the number of runes of the free draw.
- Feat cards of a combat: in the picker of "Start combat", each hero gets "Pick my cards" (tap the physical cards drawn) or "Draw in the app" (4 cards at random from a simulated feat deck, with a discard pile that becomes the deck when it runs out). The last choice of each hero is kept. The combat panel shows the cards with their type and rune slots, and "Draw 1 more feat" serves the effects that play a feat. The end of a combat discards the cards drawn in the app, "End adventure" and "Reset feat deck" put every card back, and the Ultimate feat joins the deck. Each step is undoable, and old saves load with a full deck.
- Rune slots in planning: after a draw, each rune that fits a free slot of a feat card with slot data waits in a "Runes to place" row, and a tap on a free slot places it. "Draw 3" and "Stop drawing" wait until every rune is placed. With slot data on every card, a rune that fits no free slot goes to the Miss track by itself; a card with no slot data keeps "on a feat". A rune of the last draw moves between free slots, a full feat shows "Active", and each card shows the exact chance that the next draw fills it. The chance that the next draw fills the Miss track counts the runes that the best placement cannot place. A rune that went "on a feat" while no feat card was in hand, such as a rune drawn before the cards are picked, can take a free slot later. A rune put "on a feat" while a card was in hand stays on that card (R p.19). A rune to place whose card lost its slot data may go "on a feat". Placement taps are undoable, and old saves load with their runes "on a feat". A disabled primary button now looks disabled.
- XP and level ups: each hero tracks XP, the level of each of the 8 feats (Level I, Level II, Legendary) and the history of level ups. At 3 XP the hero levels up one feat, and once every Level I feat is upgraded the hero takes 1 of the 2 Ultimate feats of the class.
- Titles: each hero has a list of Titles, typed by the players, with their runes, an active flag and a mandatory flag. At most 4 Titles are active, the runes of an active Title are in the bag and in every odds, and "End adventure" keeps them. A checkbox turns an existing gained rune into the Title rune.
- Health and Chronicle points: each hero has a minus and a plus button per track, shown as "7 / 9" and "3 / 12", within the limits of the rules. The max health of the core heroes comes from their hero cards, and the players set it for other heroes. At 0 health the hero shows "Defeated" and "Back in the game" returns 6 health. The hero switcher shows both tracks, "End adventure" resets them, a row of taps is one undo step, and old saves load with 0 Chronicle points.
- Status tokens: the hero board shows the 2 permanent statuses and the 3 slots of the status track. "Add status" puts a token of one of 8 sides in the leftmost slot and discards the one pushed out of the third slot; each token has a remove button. At "Start resolution", the statuses that the Miss track triggers move health and Chronicle points within their limits, in the same undo step, and the combat panel shows what really moved and the attack and defense modifiers. "End adventure" clears the tokens, and old saves load with an empty track.
- Keyboard shortcuts for the combat and test flows: C starts a combat, D draws 3 in a combat or draws the test, S stops drawing, E exhausts the hero card (in a test, exhausts and draws again), V starts resolution, T opens a test and draws it, F makes a free draw and R puts it back. C opens the picker of a new combat, Enter starts it, and Escape closes it. A held key acts once. The hint under the board lists them.
- Items: each hero has an Items deck on the hero board, top first, and the top item is the active item. A hero of a core class starts with the starting item of the class (Warrior's Weapons, Ranger's Traps, Bard's Instruments, Rogue's Tools, Dimwalker's Texts, Vitner Weaver's Spells), with its cost, Instant flag and effect lines; the players type other items. Outside a combat and a test, add an item at the top or the bottom, move it up or down, or remove it after a confirmation. In a combat, "Use" on the active item pays its Chronicle points and moves it to the bottom of the deck: an Instant item in planning until the hero's first rune draw, any item after "Start resolution", once per combat. A custom hero gets the starting item of its first class. Items stay across adventures, each change is one undo step, and old saves, files and share links load with the starting item of each hero's class.
- Party tests: "Party test" (shortcut P) picks the heroes of a region in no combat and no test, the test type, the difficulty and the outcome pair (at least 1 succeeds / all fail, all succeed / at least 1 fails, a single hero, or each hero on their own). Each hero draws in their own test panel. The party panel shows the chance of each hero and of each outcome before and during the draws, who succeeded, and the outcome that applies once every hero has drawn. "End test" puts every rune of the party back, as one undo step. Several party tests run at once, one per region; old saves, files and share links load with none.
- Enemies in a combat: each campaign keeps the enemy kinds the players type (name, health, attack, defense, the words of 2 abilities, Boss and Elite), with add, edit and remove (only when no enemy uses the kind). "Start combat" picks the enemies of the region by kind and count. The combat panel shows each enemy with its health left, attack and defense; "Attack" takes a typed attack total and applies the total minus the defense, with the damage above the health left lost, and "Defeat" takes an enemy out at once. When the last enemy falls, the panel offers "Enemies defeated". "Attack" also offers the active Attack cards of the hero: a tap fills the total with the damage of the card at its level in the hand plus the attack statuses that triggered, and the players can change it. Each action is one undo step, and old saves, files and share links load with no kind and no enemy.
- Enemies still on the map: "Combat over" keeps the enemies left, with their damage, in a panel of the play page, and "Start combat" picks them for a later combat. A player removes one after a confirmation, and "End adventure" sends them all back to the box. Each change is one undo step, and old saves, files and share links load with an empty map.
- Enemy attacks and the defeat of a hero: in resolution, each standing enemy makes 1 enemy attack. The players choose the defending hero among the heroes still standing, tap or draw the card of the enemy attack deck (a drawn card is final and stays on the enemy until its attack), see the ability it triggers and type the defense of the hero; the hero loses the attack plus the modifier minus the defense, at least 0, and a Miss deals nothing. Each attack is one undo step. A hero at 0 health is out of the combat, with no Attack and no item use, and still gains the XP of "Enemies defeated". The resolution part lists the 5 steps of the rulebook as a reminder.
- Bosses: a Boss has the health of its kind multiplied by the number of heroes of the campaign, and attacks once per hero, each attack with its own card and undo step (R p.17). Its row in the combat panel shows the sum, for example "Boss: health 10 × 3 heroes = 30, 3 attacks".
- Share a campaign with a link or a QR code, with no file and no server: "Share" on the campaign page makes a link that holds the campaign, compressed after the `#`, and its QR code. Opening the link shows a preview with the campaign name, the heroes and "Anyone with this link can read the campaign. The link stays in the browser history.", and "Import" adds the campaign with the checks of a JSON import. The draw logs and the undo steps stay on the device. A damaged or incomplete link shows an error and imports nothing.

### Changes

- Dev tool for visual checks: `npm run snapshot` seeds a campaign from a named scenario, opens the app in headless Chrome and saves a screenshot of the page or of one region at each width, with a report of horizontal overflow.
- Combat and tests replace the free draw mode (ADR 0001): the Draw 3, Draw 1, Test 7 and Exhaust 3 buttons are gone, with their keys. Old saves and old export files load with the runes of that mode back in the bag. The runes of a saved combat or a saved test stay on the table.
- The board of a hero shows "Start combat" and "Test" as the actions of a turn, and the free draw in its own panel.
- New campaign: "Add" and Enter in the custom character field add the character and keep the page, with the campaign name and the picked heroes. Before, the page reloaded and lost them.
- Every button is readable: "Add item", "Add Title", the starting item button, "Use" on the active item and "Draw the attack card" no longer show light text on a light grey background, and a button with no style of its own gets the dark secondary look.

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
