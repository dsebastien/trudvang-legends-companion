# Combat

A combat happens in the Engage phase when a hero is in a region with enemies. The heroes of that region fight all the enemies there (R p.24). The stats, the damage and the defeat of enemies are in [Enemies](enemies.md). A combat has 2 steps: planning, then resolution (R p.25).

## Planning

All heroes in the combat do these steps at the same time (R p.25):

1. Use items and companions with the Instant keyword, if they want to.
2. Draw 4 feat cards from the feat deck. When the deck is empty, shuffle the feat discard pile to make a new deck. An instant item that says "play a Feat" draws more feat cards, in addition to the 4 (FAQ p.1).
3. Draw 3 runes from the rune bag and place each one:
    - on a matching slot of one of the 4 feats drawn (a Wild rune fits any slot), or
    - on the first free slot of the Miss track, from left to right, when no slot matches or when the rune is a Dark rune.
4. After the 3 runes are placed, choose to draw 3 more or to stop.

A feat with the Instant keyword triggers as soon as all its slots hold runes (R p.25). A rune on a slot stays there until the end of the combat, unless an effect says otherwise (R p.19).

Planning ends for a hero when the hero stops, or when all 5 slots of the Miss track hold runes. When the Miss track is full and some drawn runes fit nowhere, those runes go back to the bag and the hero stops drawing (R p.25, note). Resolution starts when every hero in the combat has stopped or has a full Miss track (R p.25).

The numbers 4 and 3 are the draw power of the hero dashboard, the same for every hero (R p.7). See [Heroes and classes](heroes-and-classes.md). There is no limit of 7 runes in a combat. The number of runes drawn depends on the stops and on the Miss track. The 7-rune count belongs to tests only.

## The Miss track and statuses

The Miss track has 5 slots (R p.20). At the start of resolution, it decides which statuses of the hero trigger (R p.20, FAQ p.1):

| Runes on the Miss track | Effect                                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 3 or fewer (blue area)  | All positive statuses of the hero trigger, including the permanent one of the dashboard.                                                |
| 4 (neutral area)        | Nothing happens.                                                                                                                        |
| 5 (red area)            | All negative statuses of the hero trigger, including the permanent one. When the hero card is exhausted, its Miss effect also triggers. |

Statuses affect 4 things: health, Chronicle points, defense and attack strength (R p.20). The dashboard has 1 permanent positive status, 1 permanent negative status and 3 slots for status tokens. A new status token goes in the leftmost slot and pushes the others to the right. A token pushed out of the track is discarded (R p.20). The status tokens, their effects and when they apply are in [Health, Chronicle points and statuses](health-and-statuses.md).

## Exhaust and refresh

In a combat or a test, a player may exhaust the hero card: flip it to its exhausted side and return the last runes drawn to the bag (R p.19). This return happens only when the player chooses to exhaust. When an effect forces the exhaust, the card flips but the runes do not return (R p.19). An exhausted card flips back only through an effect with the refresh keyword (R p.19).

## Resolution

The steps of resolution are (R p.27, FAQ p.1):

1. Each hero resolves the effect of the Miss track (see the table above).
2. Heroes use Skills and Fast attacks, in the order they choose. For each attack, the damage dealt is the attack total minus the defense of the target.
3. Each enemy attacks. The players choose which hero defends. The enemy attack card adds a modifier and can trigger an enemy ability. The defending hero can use Skills and Blocks. The hero loses 1 health for each point of the enemy attack above the hero's defense. A hero with no health left is defeated.
4. Heroes use their unused Attacks and Skills.
5. Heroes use their active items.

An enemy is defeated as soon as the damage on it reaches its health. A combat ends at once when no enemy is left (R p.27). See [Enemies](enemies.md).

## End of a combat

When the combat is over, the heroes return their runes to the bag and discard the feat cards they drew (R p.27). When the region is free of enemies, each hero in the combat gains 1 XP (R p.27). Enemies that survive stay in the region until the next Engage phase (R p.27).

## Solo game

In a solo game, a hired hand (a second hero) supports the hero. The hired hand's feats get runes from the token pool, not from a bag, and its feats are upgraded once per adventure played (R p.33). The app does not model the hired hand yet.

## In the app

- The app places runes on the rune slots of the feat cards in hand, when the feat catalog gives their slots. A single slot takes one rune type, a dual slot either of its 2 types, a Wild rune any slot, and a Dark rune none (R p.19).
- A drawn Dark rune goes to the Miss track by itself (R p.19, p.25).
- After a draw, each rune that fits a free slot of a card with slot data waits in the "Runes to place" row. The player chooses the slot (R p.25): a tap on a rune, then a tap on a free slot it fits. The first rune to place is chosen by default. Every rune and slot is a button, so the Tab and Enter keys place runes too. "Draw 3" and "Stop drawing" wait until every rune of the draw is placed (R p.25).
- When every card in hand has slot data, a rune that fits no free slot goes to the Miss track by itself (R p.25). The app decides this at the draw. The runes of the draw take the free slots in the order of the draw, with the best placement: a rune goes to the Miss track only when the earlier runes of the draw leave it no free slot. A tap never offers a slot that would leave another rune to place with no slot. So the runes on the Miss track do not depend on the order of the taps.
- A rune of the last draw on a slot can move to another free slot it fits, with a tap on it, then on the slot, until the hero stops or the Miss track is full. A rune of an older draw stays on its slot (R p.19). A rune on a slot never goes to the Miss track. Undo takes a wrong tap back. The taps of one hero in a row are one undo step.
- A feat whose slots all hold runes shows "Active" (R p.19). A feat with the Instant keyword triggers at once (R p.25), but the catalog holds no keywords: the players apply it at the table.
- A card with no slot data (a typed name the catalog does not know, a hero or class the catalog has no cards for) keeps the old flow: the app records its runes as "on a feat". With such a card in hand, a rune that fits no known free slot goes "on a feat" by default, and a tap moves it to the Miss track and back. A rune to place may also go "on a feat with no slot data". With no card in hand yet (pick mode before the taps), every rune that is not a Dark rune goes "on a feat".
- A rune that goes "on a feat" while the hero has no feat card in hand is on no card, so R p.19 does not keep it there. While planning goes on, a tap on it chooses it when it fits a free slot, then a tap on the slot places it, as for a rune to place. A chosen rune may still go to the Miss track with its own button. So the runes drawn before the cards are picked can take their slots later.
- A rune that goes "on a feat" while the hand holds at least one card sits on a card. This is true when it goes there by itself, with a tap "on a feat with no slot data", because its card lost its slot data, or when it comes back from the Miss track. It stays on that card until the end of the combat (R p.19): it never takes a slot later. A tap still moves it to the Miss track and back. The app records this on the rune. A rune of an older save has no record: it may still take a slot.
- A card can lose its slot data in a combat: a typed name the catalog does not know. A level up is not a loss of slot data: the upgraded card goes into the feat deck, not into the hand (R p.32), so a card already in hand keeps the slots, the values and the level it had when it was drawn or picked until the combat ends, and the next combat uses the new level. So a Legendary card that changes a slot type (for example Crippling Shot or Sacrifice) never leaves a rune on a slot that refuses it, and "Active" and the odds stay right. A card with no stored level (a combat saved before it) uses the current level. A rune to place that has no free slot left may then go "on a feat with no slot data", so it never blocks "Draw 3" and "Stop drawing". A rune already on a slot of that card shows "on a feat" and stays where it is: it cannot move to a slot or to the Miss track.
- A picked card that holds a rune cannot be unpicked, and no card can be unpicked while runes wait to be placed.
- When the Miss track is full, the runes of that draw that fit nowhere go back to the bag (R p.25, note). Then a tap on another rune of that draw "on a feat" puts it back in the bag too. Planning ends once every rune of the draw is placed.
- The chance that the next draw fills the Miss track: when every card in hand has slot data, a draw puts on the Miss track the runes that the best placement on the free slots cannot place (the 3 runes minus the largest matching between the runes and the free slots). With a card with no slot data, or no card, only Dark runes count: the other runes go to the Miss track only by the choice of the player.
- Each card with slot data shows the chance that the next draw of 3 runes, from the runes in the bag, fills every empty slot of that card. The app checks every possible draw exactly, with a matching between the runes and the slots, so dual slots count right. Each card counts alone: it ignores the other cards that want the same runes, so 2 cards can each show a high chance that one draw cannot give both. A card with more empty slots than 3 shows "Needs more draws". The chances show while no rune waits to be placed.
- The chance that the next draw fills the Miss track also hides while runes wait to be placed: those runes take free slots first.
- "Exhaust hero card" in planning flips the card and returns the runes of the last group that are still on the table, the runes on the Miss track, on slots and to place included. The slots they held are free again. The runes of that group that already went back to the bag stay there. Planning opens again, also after "Stop drawing" or a full Miss track: the hero may draw again or stop again. The exhaust never returns an older group.
- "Forced exhaust" flips the card with no rune back to the bag, in or out of a combat, for an effect that exhausts the hero. "Refresh" flips the card back. The exhausted card belongs to the hero and stays across combats and reloads until a refresh.
- A combat holds the heroes of one region (R p.24). The app does not model the map: the players decide which heroes share a region when they start a combat. Heroes are not always in the same region, so a campaign can run several combats at the same time, one per region. A hero is in one combat at most. "Start combat" opens a picker for every combat: it picks the heroes of the region among the heroes in no combat, with the active hero picked by default, and Enter starts the combat. It starts a new combat, as one undo step for all its heroes. A hero does not join a combat that has started.
- Each hero of a combat plans on their own. The hero switcher shows, for each hero in a combat, the number of the combat, "Planning" or "Stopped", and the Miss track count. A new combat takes the lowest number that no running combat holds, and keeps it until it ends.
- Resolution can start when every hero of the combat has stopped or has a full Miss track (R p.25). Before that, the combat panel of a hero who is done shows who still plans. Then the combat panel shows "Start resolution": resolution starts only when a player taps it, once for the combat. Until that tap, any hero of the combat may still "Exhaust hero card" after a stop or a full Miss track, which takes the last runes back and opens planning again, as above (R p.19). So the order in which the heroes finish does not matter, and a hero whose last draw filled the Miss track keeps that rescue.
- When resolution starts, the app keeps the effect of each hero's Miss track: the statuses that it triggers, and the Miss effect of the hero card when the card is exhausted and the track is full. It also keeps the sum of the statuses that trigger, from the permanent statuses and the status tokens of each hero at that moment (R p.20), and moves health and Chronicle points at once, within their limits (FAQ p.1, see [Health, Chronicle points and statuses](health-and-statuses.md)). A token added later counts in the next combat. The combat panel shows that effect: the zone, the health and Chronicle points that really moved (and the sum that triggered when a limit stopped it), and the attack and defense modifiers of each Attack and Block for the rest of the combat. "Exhaust hero card" is a planning action: it is no longer offered once resolution has started. A forced exhaust or a refresh still flips the card, but the effect shown does not change. Undo takes "Start resolution" back, as one step for every hero of the combat, health and Chronicle points included. The players resolve feats, items and the attack and defense modifiers at the table, and the enemy attacks in the panel when the combat has enemies in the app (at the table otherwise). The resolution part lists the 5 steps of R p.27 as a reminder: the app forces no order. A combat saved before status tokens shows its zone only.
- Each hero draws 4 feat cards (R p.25). In the picker, each hero chooses how the app knows them. "Pick my cards": the players draw their physical cards, then tap them in the list of the hero's feats at their current level. "Draw in the app": the app draws them at random from the simulated feat deck of the hero. The last choice of each hero is the default of the next combat; a hero with no choice yet picks the cards. The draws are part of the undo step of the start.
- Pick mode never blocks planning: the players tap 0 to 4 cards, before or after they draw runes. A tap on a picked card unpicks it, and each tap is an undo step. Picked cards never touch the simulated deck.
- "Draw 1 more feat" is for an effect that plays a feat on top of the 4 (FAQ p.1): in draw mode the app draws 1 more card from the deck, in pick mode the players may tap 1 more card. The taps and "Draw 1 more feat" stop when resolution starts.
- The combat panel shows the active item of the hero under the feat cards, with "Use": an Instant item in planning, any item after "Start resolution", once per combat, paid with Chronicle points. The used item goes to the bottom of the deck. See [Items](items.md).
- The combat panel shows the feat cards of the hero with their name, type, rune slots and values, from the feat catalog, at the level of each card (the Ultimate card included). A card with no catalog data shows its name only.
- The combats belong to the campaign and are saved with it. "Enemies defeated" ends a combat when its region is free of enemies: each hero of that combat gains 1 XP, and a hero at 3 XP gets the level up prompt. "Combat over" ends it with no XP, for enemies that survive. Both ask for a confirmation, put every rune of the heroes of that combat back in the bag, put the feat cards drawn in the app in the discard pile of the simulated deck (R p.27), and are one undo step for every hero of that combat. Picked cards just clear. The other combats go on. "End adventure" waits for the end of every combat.
- "Start combat" also picks the enemies of the region: enemies still on the map, with their damage, and a count of new enemies for each enemy kind of the campaign. "Combat over" puts the enemies left on the map. The combat panel lists them with their health left, attack and defense, with "Attack" (an attack total, typed or filled from an active Attack card of the hero) and "Defeat". In resolution, each enemy makes its enemy attack on a defending hero, with a card of the enemy attack deck; a hero at 0 health is out of the combat, with no attack and no item use, and still gains the XP: the app reads "each hero involved in the combat" (R p.27) as every hero of the combat, defeated or not, an owner decision (issue #68). While an enemy of the app stands, the panel offers "Combat over" only; when the last one falls, it offers "Enemies defeated". See [Enemies](enemies.md).
