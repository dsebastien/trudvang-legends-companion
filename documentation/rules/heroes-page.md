# Heroes page

The Heroes page (`#/heroes`, the "Heroes" link of the header) is a read-only table that compares every hero of the roster. It needs no campaign and saves nothing. The numbers come from the card data of the app, not from a tier list. The page is an aid for choosing a hero. It is not a rule of the game. The one rule it uses is the roster itself: a hero has 4 hero feats, a class, a max health and a starting bag (R p.8).

## What it counts

The numbers use the 4 hero feats of each hero at the level chosen on the page: Level I, Level II or Legendary (Level I at the start).

- **Max health**: the max health of the hero card.
- **Rune shares**: the part of each rune type (Wild, Earth, Fire, Water, Wind, Dark) in the starting bag. Every starting bag holds 5 Dark runes of 15, so the Dark column is the same for every hero.
- **Damage**: the sum of the `damage` of the 4 cards. A card that deals its damage several times counts the damage times the number of times. A damage that depends on something (per rune, per status token) counts as its fixed number only: the bonus is not added.
- **Block**: the sum of the `block` of the 4 cards.
- **A card with 2 types** (Demonic Flare is an Attack and a Block) counts its damage and its block. A card whose numbers belong to one alternative of its effect lines adds nothing, unless it has a damage or a block number, and then that number.
- **Fast**: the cards with the Fast flag. A card that only says in its lines that it makes an Attack Fast does not count.
- **Healing**: the cards with a line that gains health. **Chronicle**: the cards with a line that gains Chronicle points. A card counts once for each count, even when 2 of its lines match. One matcher reads the lines, with the standard wordings of the catalog: "gain N health", "+N health", "N more health", "Heal ... by N" for health; "gain N Chronicle points", "and N Chronicle points" (after another gain), "N Chronicle points per ..." (at the start of a line), "+N Chronicle points", "give any 1 hero N Chronicle points", "pays N Chronicle points", "for N Chronicle points" for Chronicle points. A cost ("2 Chronicle points: ..."), a loss ("Lose 1 health") and a token are not a gain: a positive health token is not healing, so a hero who heals through tokens (Omenspeaker's Enthrall) reads 0 healing, and a positive Chronicle token is not a Chronicle point. A test pins the counts of some heroes, so a change of wording in the catalog shows up.

## Role and "Strong at"

- **Scores**: the damage score is the damage sum, the defense score is the block sum plus the max health, the support score is the healing, Chronicle and Fast counts added. Each score is scaled from 0 (the lowest hero of the roster with data) to 1 (the highest). The page shows them as numbers from 0 to 100.
- **Role**: the largest of the 3 scores. A tie goes to damage, then defense, then support. The role can change with the level.
- **Strong at**: the 2 measures where the hero ranks best in the roster, among damage, block, max health, healing, Chronicle and Fast. "Most X" needs the top value, shared by at most 3 heroes. "High X" needs a place in the top quarter of the roster. A measure that the hero shares with more than a quarter of the roster is not named, and neither is a measure at 0. A hero can have fewer than 2 strengths, or none.

## Overall rank

The overall score is a fixed weighted sum of 6 measures, each scaled from 0 (the lowest hero of the roster with data) to 1 (the highest): 2 × damage + 2 × block + 1 × max health + 1 × healing + 1 × Chronicle + 1 × Fast, so from 0 to 8. Damage and block count double, the others once. The weights are listed under the table and cannot be edited. The rune shares are not in the score: no rune type is better or worse. The rank (the "Rank" column, right after Hero) is 1 plus the number of heroes with a higher score, so equal scores share a rank. A hero with no data has no rank. The rank sorts like the other columns, 1 first at the first click. `overallOf` and `OVERALL_WEIGHTS` in `src/domain/hero-stats.ts` give the score to the party combos.

## What it leaves out

- The class feats, which are the same for every hero of a class. The class is a column instead.
- The Ultimates, the items, the Titles, the Companions and the story cards.
- Any hand-made grade or tier.

A hero with no card data (no feats, no max health or no bag) shows "no data" and stays out of the scales and the ranks. Every hero of the roster has its data today.

## Sorting

Each column sorts both ways from the button in its header, and the header says its state (`aria-sort`). A text column goes from A to Z first, a number from high to low. The box sorts in the order of the roster and the role as damage, defense, support. Equal heroes keep the order of the roster, and a hero with no data stays at the end.

## Box filter

A row of chips above the table, one per box (Core box, Lost Stories, Westmark, Wildland, Darkwoods, Muspelheim), all on at the start. The table shows only the heroes of the boxes that are on, for a player who owns some of the boxes. The scaled scores, the role, "Strong at", the overall score and the overall rank use the heroes shown only, so they change with the filter. At least one box stays on: the last chip that is on cannot turn off, and the page says why.

The choice is saved on the device, in one local storage key of its own (`trudvang-legends-companion:heroes-boxes`, with a version). It is never in a campaign, an export file or a share link. A value that is missing, damaged or of another version gives every box.
