# Feats and experience

## Feats

Feat cards are the abilities of a hero. Heroes use them in combat only (R p.19).

- A feat has rune slots. A single slot takes one rune type. A dual slot takes either of 2 types (R p.19).
- A feat is active when every slot holds a rune. A feat with an empty slot cannot be used, unless an effect makes it active (R p.19).
- Some feats also cost tokens, health or Chronicle points. When the effects are separated by "OR", the player picks one (R p.19).
- There are 3 feat types (R p.19):
    - Skill: a support effect, usable at any time during resolution.
    - Attack: usable after the enemy attack, except a Fast attack. An attack targets 1 enemy. Damage above that enemy's health is lost, unless the card says otherwise.
    - Block: a defense in answer to an enemy attack.
    - A card can carry 2 types. Demonic Flare of Johrus is an Attack and a Block: the player uses it as one or the other. The app keeps a second type on the card (data of the catalog, not saved state). Both types show wherever the type of a card shows (the feat list, the Ultimate line, the combat hand), as "Attack and Block", and the line of numbers reads "2 damage or Block 2". The "Attack" prefill counts the damage of a card with the Attack type. Every other card has 1 type.
- A modifier on a feat applies only to the hero's other feats, unless it says otherwise (FAQ p.1).
- Some feats carry a mark for the solo game (R p.19).

## Feat levels

There are 4 kinds of feat cards (R p.19, FAQ p.1):

| Kind      | What it is                                                                                   |
| --------- | -------------------------------------------------------------------------------------------- |
| Level I   | The 8 starting feats: 4 of the hero (with the hero's name at the bottom) and 4 of the class. |
| Level II  | The upgraded versions of the Level I feats.                                                  |
| Ultimate  | 2 bonus feats per class.                                                                     |
| Legendary | The upgraded versions of the Level II feats.                                                 |

At the start, each hero has 8 Level I feats and 16 upgraded cards: the Level II and Legendary versions of the 4 hero feats and of the 4 class feats. Each hero also has the 2 Ultimate feats of the class (FAQ p.1).

## Setup of the feat decks

At the first adventure, each hero puts the shuffled Level I feats in the feat deck slot. The shuffled Level II feats go in the upgrade slot, with the 2 Ultimate feats face down at the bottom (R p.9). From the second adventure on, the feat deck holds the feats of the hero's current level, and the upgrade slot holds the feats of the next level. The Ultimate feats go back to the bottom only if the hero has not taken one yet (R p.10).

## XP and level up

- A hero gains 1 XP when a combat frees the region of enemies (R p.27). Other effects can grant XP. A CMON Kickstarter update says that completing an adventure gives XP, but the rulebook does not say it.
- When a hero has 3 XP, the hero must level up (R p.32, FAQ p.1):
    1. Discard the 3 XP and draw the top 3 cards of the upgrade deck.
    2. Choose 1 of the 3 cards. Remove its lower version from the feat deck, return that card to the box, and put the new card in the feat deck. Shuffle the feat deck.
    3. Of the 2 other cards, put 1 on top of the upgrade deck and 1 at the bottom, above the Ultimate feats if they are still there.
- A level up always goes one level higher: Level I to Level II, or Level II to Legendary (FAQ p.1). The upgrade deck holds the next level only. So Legendary versions come after every Level I feat is at Level II (R p.10, p.33).
- When every Level I feat of the hero is upgraded, the hero adds 1 of the 2 Ultimate feats to the feat deck. The other Ultimate feat leaves the game. The feat deck grows from 8 to 9 cards (R p.32, FAQ p.1).

Example from the rulebook: Maelling has 3 XP and draws Dodge II, Crippling Shot II and Mighty Shot II. He upgrades Mighty Shot I to Mighty Shot II, puts Dodge II on top of the upgrade deck and Crippling Shot II at the bottom (R p.32).

## Wyrd cards

A defeated hero adds a Wyrd card to the feat deck. A Wyrd card has 3 rune slots. It leaves the deck when the hero defeats an enemy in a combat where the card is active (R p.33). It stays in the deck across adventures until then (FAQ p.1).

## In the app

- The app tracks XP, the level of each of the 8 feats, the Ultimate feat and the history of level ups. The level of a hero is 1 plus the number of feat upgrades.
- The app does not draw upgrade cards. Players use their physical upgrade decks, then record the upgrade in the app.
- In a combat, the app can draw the feat cards of a hero from a simulated feat deck, or the players pick their physical cards in the app. See [Combat](combat.md).
- The simulated feat deck holds the 8 feats of the hero, and the Ultimate feat once the hero takes it (R p.32). A card is a feat of the hero, not a level: it shows the feat at its current level, so a level up changes no card.
- The deck and the discard pile have no order: a draw takes cards at random from the deck. When the deck holds fewer cards than the draw, every card of the deck is drawn, the discard pile becomes the new deck and the rest comes from it (R p.25).
- The end of a combat puts the cards drawn in the app in the discard pile (R p.27). "End adventure" puts every card of every hero back in the deck (R p.10). "Reset feat deck" does the same for one hero, out of a combat, after a confirmation. Both are undoable.
- A save from before the simulated deck loads with every card in the deck. The app does not model Wyrd cards. It tracks the defeat of a hero: see [Health, Chronicle points and statuses](health-and-statuses.md).
- In a combat, the runes drawn go on the rune slots of the feat cards in hand, and a feat with every slot filled shows "Active" (R p.19). Each card shows the chance that the next draw fills it. See [Combat](combat.md).
- The catalog holds one card per feat and level: Level I, Level II and Legendary, named "<feat>", "<feat> II" and "Legendary <feat>", plus the 2 Ultimate cards of each class, named "Ultimate <name>". It knows the feats of the 6 heroes of the core box (Volgr, Maelling, Felerion, Briya, Lydana and Kattly) and of Ivor, Snorri, Ketil, Iona, Dora, Tolgjar, Mell, Mordhan, Agnarbork, Hjalmar, Waldkarl, Yrvvi and Valvoja (Lost Stories) and of Alteric, Dorvid, Jharuk, Morkka and Yollannii (Muspelheim) and of Vorkal, Ymir and Johrus (Darkwoods) and of Didre, Lagertha, Njord, Omenspeaker, Luriele and Sigge (Westmark) and of Einar, Hjordis, Nanna and Ulf (Wildland), and the class feats and Ultimate feats of the Warrior, the Ranger, the Bard, the Rogue, the Dimwalker, the Vitner Weaver, the Demon Hunter, the Sentinel, the Warlord and the Warlock, for any hero of these classes. A card holds its name, type, rune slots, fixed numbers and effect lines in our own words, never its text. See [Heroes and classes](heroes-and-classes.md).
- The feat list, the Ultimate line, the Ultimate choice and the combat hand show the type, the rune slots and the effect lines of the card at the current level of the feat, so a level up changes them for the next combat. In a combat, a card in hand keeps the level it had when it was drawn or picked until the combat ends: the upgraded card goes into the feat deck, not into the hand (R p.32). See [Combat](combat.md). The effect lines show every effect of the card in numbers and keywords, one short line each, in our own words: first the fixed numbers (Fast, the damage with its unit, the block, the damage to the attacker), then each cost ("2 Chronicle points: use again"), condition ("If exhausted: +3 damage") and choice (a line that starts with "Or"). An Ultimate card shows its 2 options. A long line wraps on a phone. See [Heroes and classes](heroes-and-classes.md) for how the lines read; the lines of each card are in `src/data/feats.ts`. For the other feats (expansion heroes, custom heroes), players type the names from their cards, and a typed name always wins over the catalog: if it matches a feat of the catalog (with or without a level, or "Legendary" in front), the card of the current level shows.
- Skills show their effects too: health, Chronicle points, attack and block bonuses, status tokens, refresh. The app shows the effects and does not compute them: the players apply them at the table.
