# Items

## The Items deck

Items are weapons and objects that heroes find during the campaign. Each hero starts with the starting item of the class, an item unique to that class. Heroes get more items from the story as the campaign goes on (R p.8, p.14).

- All the items of a hero form a deck, face up in the Items slot of the hero dashboard (R p.7, p.14). At the setup of the first adventure, the starting item of the class is alone in the Items slot (R p.9); from the second adventure, the other items of the hero join it (R p.10). In a solo game, the starting item of the hired hand also joins the Items deck of the solo hero (R p.33, step 6).
- When a hero or a party gains an item, a player of the party takes the card and puts it at the top or at the bottom of the Items deck of their hero. Once a player takes an item, it is not traded or exchanged for the rest of the campaign (R p.14).
- Items are story cards: a hero cannot refuse or discard one, and gives it back only when the game says to remove it (R p.12).
- At the start of each adventure, the players choose the order of the items in each deck. The deck is not shuffled (R p.10, p.14). From the second adventure, a solo hero takes half of the items (rounded up) into the Items slot and sets the others aside, face up, for the checks of the adventure (R p.33, step 6).
- The top item of the deck is the active item. Only the active item can be used in a combat (R p.14, p.27).

## Using an item

- Most items cost Chronicle points: "X Chronicle points:" before an effect (R p.12, p.14). The use is optional, only possible with enough Chronicle points, and only the hero who uses the item pays (R p.12, p.35).
- Once the active item is used, it goes face up to the bottom of the deck, and the next item becomes active. A hero can use several items in a combat, but each item only once (R p.14).
- In planning, before the feat cards are drawn, heroes may use items with the Instant keyword (R p.25, p.35). An Instant item that says "play a Feat" draws feat cards on top of the 4 (FAQ p.1).
- In resolution, after the Attacks, every hero in the combat may use the active item (R p.27, step 5).
- Attack and defense statuses do not change the effects of items (FAQ p.1).

## The starting items of the core box, the Demon Hunter, the Sentinel, the Warlord and the Warlock

This table comes from the owner's photographs of the 6 starting item cards (Cards, see [Sources](sources.md)). Every starting item of the 6 core classes costs 2 Chronicle points. The starting item of the Demon Hunter (photographed on 2026-12-15, issue #90) has no cost line: it is free. The starting item of the Sentinel (photographed on 2026-12-15, issue #90) also has no cost line, but its effect says to pay 2 Chronicle points, so the app records a cost of 2, as for a core item. The starting item of the Warlord (photographed on 2026-12-15, issue #90) has the same shape: 2 Chronicle points for 2 damage, so a cost of 2. The starting item of the Warlock (photographed on 2026-12-15, issue #90) also has no cost line: its effect says to pay 2 Chronicle points for 2 health if the hero defeated an enemy. The card names no time limit for the defeat, so the app reads it as a defeat in the current combat and records a cost of 2. The effects are in numbers and keywords, in our own words.

| Item                   | Class         | Instant | Effect                                                                       |
| ---------------------- | ------------- | ------- | ---------------------------------------------------------------------------- |
| Warrior's Weapons      | Warrior       | No      | 3 damage                                                                     |
| Ranger's Traps         | Ranger        | No      | Defeat 1 enemy with 3 health or less                                         |
| Bard's Instruments     | Bard          | No      | Fast; 1 Attack of any 1 hero deals +3 damage                                 |
| Rogue's Tools          | Rogue         | Yes     | 1 Attack becomes Fast                                                        |
| Dimwalker's Texts      | Dimwalker     | No      | 3 damage; 1 Chronicle point if the target is a Draugr                        |
| Vitner Weaver's Spells | Vitner Weaver | No      | 1 damage, 2 times                                                            |
| Demon Hunter's Axe     | Demon Hunter  | No      | Lose 2 health; gain 2 Chronicle points (free)                                |
| Sentinel's Spear       | Sentinel      | No      | Discard a feat (cost 2 Chronicle points)                                     |
| Warlord's Gear         | Warlord       | No      | 2 damage (cost 2 Chronicle points); refresh or exhaust 1 guard for +2 damage |
| Warlock's Staff        | Warlock       | No      | Defeated an enemy this combat: gain 2 health (cost 2 Chronicle points)       |

## In the app

- Each hero has an Items deck, top first. The hero board shows it in the "Items deck" panel: each item with its name, "Active" on the top item, its cost in Chronicle points, "Instant" when it is, and its effect lines.
- The catalog (`src/data/items.ts`) holds the starting items above: name, class, cost, Instant flag and effect lines, never the text of a card. A new hero of a core class starts with the starting item of the class. A custom hero has no class at creation, so it starts with no item. When a hero with no class gets its first class, the starting item of that class joins the deck by itself, at the top, as one undo step. A later change of class does not change the deck. A deck that lacks the starting item of the hero's class offers "Add <item>". The deck holds the starting item of a class once at most.
- Other items are typed by the players: a name of up to 80 characters, a cost in Chronicle points from 0 to 12, the Instant flag, and up to 4 effect lines of up to 80 characters each.
- An Items deck holds 30 items at most. With 30 items, the add form is off until the players remove one.
- Outside a combat and a test, the players add an item at the top or the bottom of the deck (R p.14), move an item up or down, and remove an item after a confirmation. In a combat or a test the deck keeps its order. By the rules, the players choose the order only at the start of an adventure (R p.10, p.14); otherwise it changes only when an item is used or a new item comes (R p.14). An item leaves the deck only when the game removes it (R p.12), or, from the second adventure of a solo game, when the hero sets aside half of the items (R p.33). The app does not check when or why: it does not know the story, so the players move and remove items when the rules let them, and to fix a mistake.
- In a combat, the combat panel shows the active item and "Use". Before "Start resolution", only an Instant item can be used, and only until the first rune draw of the hero in that combat; after it, any active item. The rules put items at step 5 of resolution (R p.27); the app forces no order in resolution and shows the steps as a reminder (see [Combat](combat.md)), so "Use" is on during all of resolution. R p.25 puts Instant items at step 1 of planning, before the 4 feat cards are drawn. In "Draw in the app" mode the app draws the feat cards when the combat starts, so the app allows Instant items until the first rune draw instead. After that draw, "Use" is off with the reason. "Use" pays the cost from the Chronicle points of the hero and is off without enough points (R p.12), with the reason under the button. The used item goes to the bottom of the deck. Each item is used once per combat (R p.14): an item that comes back to the top in the same combat waits for the next combat.
- The app shows the effect lines and computes nothing: the players apply the damage, the defeat of an enemy and the other effects at the table. "Play a Feat" items do not draw feat cards in the app: the players tap "Draw 1 more feat" themselves (see [Combat](combat.md)).
- Items stay across adventures: "End adventure" keeps every deck as it is (R p.10, p.33).
- Each add, move, use and removal is one undo step. The JSON export and the share link hold the Items deck of each hero and the items used in each running combat. Old saves, old export files and share links of format 1 load with the starting item of each hero's class, or no item for a hero with no class or a class with no known starting item.
