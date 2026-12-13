# Items

## The Items deck

Items are weapons and objects that heroes find during the campaign. Each hero starts with the starting item of the class, an item unique to that class. Heroes get more items from the story as the campaign goes on (R p.8, p.14).

- All the items of a hero form a deck, face up in the Items slot of the hero dashboard (R p.7, p.14).
- When a hero or a party gains an item, a player of the party takes the card and puts it at the top or at the bottom of the Items deck of the hero. Once a player takes an item, it is not traded or exchanged for the rest of the campaign (R p.14).
- At the start of each adventure, the players choose the order of the items in each deck (R p.14).
- The top item of the deck is the active item. Only the active item can be used in a combat (R p.14).

## Using an item

- Most items cost Chronicle points: "X Chronicle points:" before an effect. The use is optional, only possible with enough Chronicle points, and only the hero who uses the item pays (R p.12).
- Once the active item is used, it goes face up to the bottom of the deck, and the next item becomes active. A hero can use several items in a combat, but each item only once (R p.14).
- In planning, before the feat cards are drawn, heroes may use items with the Instant keyword (R p.25). An Instant item that says "play a Feat" draws feat cards on top of the 4 (FAQ p.1).
- In resolution, after the Attacks, every hero in the combat may use the active item (R p.27, step 5).
- Attack and defense statuses do not change the effects of items (FAQ p.1).

## The starting items of the core box

Every starting item of the 6 core classes costs 2 Chronicle points. The effects are in numbers and keywords, in our own words.

| Item                   | Class         | Instant | Effect                                                      |
| ---------------------- | ------------- | ------- | ----------------------------------------------------------- |
| Warrior's Weapons      | Warrior       | No      | 3 damage                                                    |
| Ranger's Traps         | Ranger        | No      | Defeat 1 enemy with 3 health or less                        |
| Bard's Instruments     | Bard          | No      | Fast; 1 Attack of any 1 hero deals +3 damage                |
| Rogue's Tools          | Rogue         | Yes     | 1 Attack becomes Fast                                       |
| Dimwalker's Texts      | Dimwalker     | No      | 3 damage; if the target is a Draugr: gain 1 Chronicle point |
| Vitner Weaver's Spells | Vitner Weaver | No      | 1 damage, 2 times                                           |

## In the app

- Each hero has an Items deck, top first. The hero board shows it in the "Items deck" panel: each item with its name, "Active" on the top item, its cost in Chronicle points, "Instant" when it is, and its effect lines.
- The catalog (`src/data/items.ts`) holds the 6 starting items above: name, class, cost, Instant flag and effect lines, never the text of a card. A new hero of a core class starts with the starting item of the class. A custom hero has no class at creation, so it starts with no item; once the players choose a class, "Add <item>" adds its starting item. A change of class does not change the deck. The deck holds the starting item of a class once at most.
- Other items are typed by the players: a name, a cost in Chronicle points from 0 to 12, the Instant flag, and up to 4 short effect lines.
- Outside a combat and a test, the players add an item at the top or the bottom of the deck, move an item up or down, and remove an item after a confirmation (R p.14). In a combat or a test the deck keeps its order.
- In a combat, the combat panel shows the active item and "Use". Before "Start resolution", only an Instant item can be used (R p.25); after it, any active item (R p.27). "Use" pays the cost from the Chronicle points of the hero and is off without enough points (R p.12), with the reason under the button. The used item goes to the bottom of the deck. Each item is used once per combat (R p.14): an item that comes back to the top in the same combat waits for the next combat.
- The app shows the effect lines and computes nothing: the players apply the damage, the defeat of an enemy and the other effects at the table. "Play a Feat" items do not draw feat cards in the app: the players tap "Draw 1 more feat" themselves (see [Combat](combat.md)).
- Items stay across adventures: "End adventure" keeps every deck as it is.
- Each add, move, use and removal is one undo step. The JSON export and the share link hold the Items deck of each hero and the items used in each running combat. Old saves, old export files and share links of format 1 load with the starting item of each hero's class, or no item for a hero with no class or a class with no known starting item.
