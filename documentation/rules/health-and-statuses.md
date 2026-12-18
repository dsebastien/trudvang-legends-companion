# Health, Chronicle points and statuses

## Health

The hero card shows the initial and maximum health of the hero (R p.8).

- At the setup of each adventure, the Health marker goes on the space of the health of the hero card (R p.9). Each adventure starts with this basic setup (R p.33).
- A gain moves the Health marker 1 space to the right for each health gained. Health never goes above the health of the hero card, even with more gains (R p.12).
- A loss moves the Health marker 1 space to the left for each health lost. Health never goes below 0 (R p.12).
- When the Health marker reaches 0, the hero is defeated (R p.12). See "Defeat" below.

Enemies track their health with Damage tokens. The stats of an enemy give its maximum health (R p.12, p.16). An enemy is defeated when its Damage tokens reach its health. An enemy that gains health removes that many Damage tokens, never above its maximum health (R p.12).

## Chronicle points

Chronicle points are the currency of the game. Heroes gain them when they succeed and when they do heroic acts. They spend them on items, feats and locations (R p.12).

- At the setup of each adventure, the Chronicle Points marker goes on the 0 space (R p.9, p.33).
- Chronicle points go from 0 to 12. A gain or a loss stops at these limits (R p.12).
- An effect that shows "X Chronicle points:" costs X Chronicle points. The activation is optional, and only possible with enough Chronicle points (R p.12).
- Only the hero who uses the effect pays. Heroes cannot lend Chronicle points to each other, even in a party. When a location asks for Chronicle points, each hero in the region decides alone (R p.12).
- A Wyrd card gives a Chronicle point when the hero uses it (R p.33).

## Defeat

A hero is defeated when the health of the hero reaches 0 (R p.33).

1. The defeated hero takes no further part in the current round.
2. At the start of the next round, the hero comes back with 6 health, whatever the maximum health of the hero card.
3. If the feat deck of the hero holds no Wyrd card, the hero adds 1 Wyrd card at random to the feat deck and shuffles it. See [Feats and experience](feats-and-experience.md).
4. If no Darkness card (a World card) is in the stories area of the Adventure board, the players sleeve card CS156 there.

A hero defeated in a combat leaves that combat and the current round, and resolves the Defeat card of the stories area (R p.27). That card is in place from the first adventure (R p.9).

## Statuses

Statuses are modifiers that change a hero in a combat, for better or for worse. Failed tests, enemy abilities and bad decisions often give negative statuses (red). Feats, items and passed tests often give positive statuses (blue) (R p.20).

A status changes 1 of 4 things: health, Chronicle points, defense or attack strength (R p.20).

### The status track

The status track of the hero dashboard has 2 permanent statuses and 3 slots for status tokens (R p.7, p.20).

- The permanent positive status is "Gain 1 Chronicle point". The permanent negative status is "Lose 2 health". Nothing replaces or removes them (R p.20).
- A status token has 2 sides: a positive side and a negative side of the same thing (R p.20):

| Thing            | Positive side (blue) | Negative side (red) |
| ---------------- | -------------------- | ------------------- |
| Health           | Gain 1 health        | Lose 1 health       |
| Chronicle points | Gain 1               | Lose 1              |
| Attack strength  | Deal +1              | Deal -1             |
| Defense          | Gain +1 defense      | Lose 1 defense      |

- A new status token goes in the leftmost slot and pushes the other tokens 1 slot to the right. A token pushed out of the third slot is discarded (R p.20).
- When a hero gets several status tokens at once, the player chooses the order, unless the effect gives one (R p.20).

Example (R p.20): Maelling has a negative defense token and a positive defense token. He gets a negative attack token: it goes in the leftmost slot and pushes the 2 others right. Later, a positive health token pushes the positive defense token out of the track, and it is discarded.

### When statuses trigger

At the start of resolution, the Miss track of each hero decides which statuses trigger (R p.20, p.27, FAQ p.1). See the table in [Combat](combat.md).

- 3 runes or fewer on the Miss track: every positive status triggers, the permanent one and the tokens on their positive side.
- 4 runes: nothing happens.
- 5 runes: every negative status triggers, the permanent one and the tokens on their negative side. The Miss effect of the hero card also triggers when the hero card is exhausted.

The effects (FAQ p.1):

- A health or Chronicle point effect moves the marker at once.
- An attack or defense effect changes each Attack or Block of the hero for the rest of the combat. It does not change the effects of Personalities, Companions and Items.
- The statuses count first in resolution, so every later modifier takes them into account (FAQ p.1).

Other cards can change a status. For example, a Title can keep a hero from losing health to the permanent negative status (R p.27, example).

### Enemies

Some effects give status tokens to enemies, for attack strength or defense. A token on an Enemy card or on a Point of Interest changes the stats of those enemies while they are in play (R p.20).

### Across an adventure

At the end of an adventure, the players return every remaining token to the box (R p.33). So the next adventure starts with empty status slots.

## In the app

- Each hero has a max health. The catalog of the app gives the max health of the core heroes from their hero cards (R p.8): Lydana 8, Kattly 9, Felerion 10, Briya 10, Maelling 10, Volgr 11, and the max health of Ivor, Snorri, Ketil, Iona, Dora, Tolgjar, Mell, Mordhan, Agnarbork, Hjalmar, Waldkarl, Yrvvi, Valvoja (Lost Stories), Alteric, Dorvid, Jharuk, Morkka and Yollannii (Muspelheim), Vorkal, Ymir and Johrus (Darkwoods), Didre, Lagertha, Njord, Omenspeaker, Luriele and Sigge (Westmark), Einar, Hjordis, Nanna and Ulf (Wildland) from their cards: Ivor 10, Snorri 9, Ketil 8, Iona 9, Dora 9, Tolgjar 8, Mell 9, Mordhan 9, Agnarbork 9, Hjalmar 11, Waldkarl 10, Yrvvi 10, Valvoja 9, Alteric 9, Dorvid 8, Jharuk 10, Morkka 9, Yollannii 9, Vorkal 8, Ymir 9, Johrus 10, Didre 11, Lagertha 9, Njord 9, Omenspeaker 10, Luriele 10, Sigge 9, Einar 9, Hjordis 8, Nanna 9, Ulf 9. For a custom hero, the players set it with the max health stepper of the setup card (from 1 to 12, starting at 10), which saves the starting runes in the same undo step (see [Runes and the rune bag](runes-and-bag.md)). Then "Change max health" changes it. A value the players set always wins over the catalog. The max health goes from 1 to 12, the top of the Health and Chronicles track (R p.7).
- A hero with no max health shows "Max health not set" and the setup card, and the app tracks no health until a value is set. Chronicle points track from the start.
- The hero board shows a minus and a plus button for each track, with the value as "7 / 9" for health and "3 / 12" for Chronicle points. A gain or a loss stops at the limits: 0 to the max health, 0 to 12 (R p.12). The app has no "spend X" shortcut: the players tap minus X times.
- A new hero starts at max health (once it is known) and with 0 Chronicle points (R p.9). A lower max health brings the health down to it. A hero at max health (who has lost no health, or gained it all back) follows a higher max health.
- At 0 health, the hero shows "Defeated" and gains no health: the plus button waits. A "Back in the game" button sets health to 6, whatever the max health (R p.33). So a hero whose max health is under 6 comes back above it; the plus button then waits until the health is under the max again. The players tap it at the start of the next round.
- The app does not model Wyrd cards, the Darkness card or the Defeat card: the players apply them at the table.
- An enemy attack removes its health loss at once, as that many taps of the minus button: the loss stops at 0 (R p.12, p.27). A hero at 0 health in a combat is defeated: out of that combat (R p.27). Its combat panel says "Defeated: out of this combat", with no "Attack it" on an enemy and no "Use" of an item, and the hero defends no more enemy attacks. The hero still gains the XP of "Enemies defeated" with the others. The rulebook gives the XP to each hero involved in the combat and also says that a defeated hero no longer takes part in it (R p.27); the app reads "involved" as every hero of the combat, defeated or not. This reading is an owner decision (issue #68). "Back in the game" during a combat brings the hero back into it; by the rules the players tap it at the start of the next round (R p.33). See [Enemies](enemies.md).
- The tab of each hero in the hero switcher shows the health, such as "♥ 7/9" (a dash with no max health), and "Defeated" for a defeated hero, in place of any other mark. Chronicle points show on the hero board only.
- "End adventure" puts health back to the max and Chronicle points to 0 for every hero (R p.9, p.33), in its single undo step.
- The taps in a row on one track of one hero are one undo step, as rune placement taps are. "Change max health" and "Back in the game" are undo steps too.
- Vorkal, the Darkwoods hero of the roster, has a "Hum tokens" row on the hero board, with a minus and a plus button and the value as "2 / 6": from 0 to 6, so a gain above 6 is lost (DW p.4). No other hero has the row, not even a custom hero with his name. The players tap it when a feat card of Vorkal says so, at any time and in a combat too: the app computes no gain and no spend. The taps in a row are one undo step. "End adventure" sets it to 0 in its single undo step, because the tokens do not carry over (DW p.4). A save, an export file or a share link from before Hum tokens loads with 0; on load, a value out of range comes into 0 to 6.
- Dora, the Lost Stories hero of the roster, has a "Sheik stance" row on the hero board: 3 chips, Vulnerable, Aggressive and Defensive, in a radio group where exactly 1 is active (LS p.3). No other hero has the row, not even a custom hero with her name. A new or loaded Dora starts on Vulnerable. The players tap a chip when a feat card of Dora says so, at any time and in a combat too: the app applies no stance bonus. Each tap that changes the stance is one undo step. "End adventure" puts it back on Vulnerable in its single undo step, because each adventure setup stacks Vulnerable on top (LS p.3). A save, an export file or a share link from before the stance loads on Vulnerable; on load, an unknown value comes to Vulnerable. A share link in format 2 holds the stance under the key `sheikStance`, appended to the key table (ADR 0003).
- Yrvvi, the Lost Stories hero of the roster, has a "Rot tokens" row on the hero board, with a minus and a plus button, the value as "2 / 4" (the tokens on her hero card) and the pool as "Pool: 2" (4 minus that number): from 0 to 4, so a gain with no token left in the pool does nothing (LS p.3). No other hero has the row, not even a custom hero with her name. The players tap it when a feat card of Yrvvi says so, at any time and in a combat too: the app computes no gain and no discard. The taps in a row are one undo step. "End adventure" sets it to 0 in its single undo step: the setup of the next adventure puts all 4 tokens in the pool. A save, an export file or a share link from before Rot tokens loads with 0; on load, a value out of range comes into 0 to 4.
- A hero of the Warlord class (Ulf of the roster, or a hero whose class the players set to Warlord) has a "Guards" panel on the hero board, under the health: 2 guards, each with a minus and a plus button, the health as "3 / 5", and its side, refreshed or exhausted, with a button to flip it (WL p.4). No hero of another class has the panel. At 0 health a guard shows "Fallen" and is exhausted: it cannot flip. The plus button still works from 0, for a feat that revives; the guard stays exhausted until the players refresh it. The app has no split of a health change: an enemy attack still hits the Warlord (see [Enemies](enemies.md)), and the players move health to a guard with the buttons. When a guard has fallen, a line says that travel costs 1 Chronicle point per fallen guard (WL p.4); the app has no map and charges nothing. The taps in a row on one guard are one undo step; each flip is one, named after its guard. "End adventure" sets both guards to 5 health and refreshed, in its single undo step: WL p.4 does not say, this is the reading of the owner (issue #102). A hero who stops being a Warlord keeps the guards, hidden, and shows them again as a Warlord. "End adventure" also brings hidden guards back to 5 health and refreshed, so a hero who is a Warlord again shows no damage from an earlier adventure. A save, an export file or a share link from before guards loads with 2 guards at 5 health, refreshed; on load, a guard health out of range comes into 0 to 5, and a guard at 0 is exhausted.
- A save or an export file from before health tracking loads with no max health of its own (the catalog still gives the max health of the core heroes, Ivor, Snorri, Ketil, Iona, Dora, Tolgjar, Mell, Mordhan, Agnarbork, Hjalmar, Waldkarl, Yrvvi, Valvoja, Alteric, Dorvid, Jharuk, Morkka, Yollannii, Vorkal, Ymir, Johrus, Didre, Lagertha, Njord, Omenspeaker, Luriele, Sigge, Einar, Hjordis, Nanna and Ulf), at max health, and with 0 Chronicle points. On load, health and Chronicle points out of range come into range: health from 0 to the max health (or to 6 under a max health below 6), Chronicle points from 0 to 12.
- The hero board shows the status track: the 2 permanent statuses and the status tokens, up to 3 (R p.20); free slots show no placeholder. The permanent statuses are lines of text, apart from the token pills, under the label "Always on the dashboard, at Start resolution:", and each shows its trigger in visible text: "Gain 1 Chronicle point at 3 runes or fewer on the Miss track", "Lose 2 health at 5 runes on the Miss track". "Add status" picks the thing and the side of a token: it goes in the leftmost slot and pushes the others right, and the token pushed out of the third slot is discarded. Before the choice, the app names the token a full track discards. Each token has a remove button, for an effect that removes a token. When a hero gets several tokens at once, the players add them one by one, in the order they choose (R p.20). Each add and each removal is an undo step.
- At the start of resolution, the app applies the statuses that the Miss track triggers (see [Combat](combat.md)): with 3 runes or fewer, the permanent "Gain 1 Chronicle point" and every token on its positive side; with 4, nothing; with 5, the permanent "Lose 2 health" and every token on its negative side (R p.20, FAQ p.1). It moves health and Chronicle points at once (FAQ p.1), within the limits above: a defeated hero gains no health, and a hero with no max health known gains or loses no health, but the Chronicle points still move. The tokens stay on the track after they trigger. The combat panel shows what really moved: when a limit stops part of a sum, it shows both (for example "Lose 1 health (lose 3 health triggered, stopped at the limit)"), and when nothing moved it says so. Amounts past a limit are ignored (R p.35, "Lose X").
- The combat panel shows the attack and defense statuses that triggered as modifiers of each Attack and Block of the hero for the rest of the combat. The players apply them at the table; they do not change Personalities, Companions or Items (FAQ p.1).
- During a combat, the hero strip at the top of the combat panel shows health, Chronicle points and the status tokens as chips, and changes health and Chronicle points like the Health and Chronicle panel (same limits, same undo steps). In resolution, the Miss track effects box sums the attack and defense statuses in one line, and the Health and Statuses panels come before "In the bag".
- "End adventure" clears every status token (R p.33), in its single undo step.
- The app does not model cards that change a status, such as a Title that keeps a hero from losing health to the permanent negative status (R p.27, example), nor status tokens on enemies: the players apply them at the table. When such a card cancels a status, the app has already applied it at Start resolution: the players give the health or Chronicle points back with the + and - buttons.
- The app does not model the effect that triggers the negative statuses of a hero, and the Miss effect of an exhausted hero card, outside the Miss track (R p.35, glossary icon): the players apply it at the table with the + and - buttons.
- A save or an export file from before status tokens loads with an empty status track. On import, a token that is not one of the 8 sides is dropped, and the track keeps 3 tokens at most.
