# Heroes page

The Heroes page (`#/heroes`, the "Heroes" link of the header) is a read-only table that compares every hero of the roster. It needs no campaign and saves nothing. The numbers come from the card data of the app, not from a tier list. The page is an aid for choosing a hero. It is not a rule of the game. The one rule it uses is the roster itself: a hero has 4 hero feats, a class, a max health and a starting bag (R p.8).

## What it counts

The numbers use the 4 hero feats of each hero at the level chosen on the page: Level I, Level II or Legendary (Level I at the start).

- **Max health**: the max health of the hero card.
- **Rune shares**: the part of each rune type (Wild, Earth, Fire, Water, Wind, Dark) in the starting bag.
- **Damage**: the sum of the `damage` of the 4 cards. A card that deals its damage several times counts the damage times the number of times. A damage that depends on something (per rune, per status token) counts as its fixed number only: the bonus is not added.
- **Block**: the sum of the `block` of the 4 cards.
- **A card with 2 types** (Demonic Flare is an Attack and a Block) counts its damage and its block. A card whose numbers belong to one alternative of its effect lines adds nothing, unless it has a damage or a block number, and then that number.
- **Fast**: the cards with the Fast flag.
- **Healing**: the cards with a line that gains health. **Chronicle**: the cards with a line that gains Chronicle points. A card counts once for each count, even when 2 of its lines match. One matcher reads the lines, with the standard wordings of the catalog: "gain N health", "+N health", "N more health", "Heal ... by N" for health; "gain N Chronicle points", "+N Chronicle points", "give any 1 hero N Chronicle points", "pays N Chronicle points", "for N Chronicle points" for Chronicle points. A cost ("2 Chronicle points: ..."), a loss ("Lose 1 health") and a token (a positive Chronicle token, a health token) are not a gain. A test pins the counts of some heroes, so a change of wording in the catalog shows up.

## Role and "Strong at"

- **Scores**: the damage score is the damage sum, the defense score is the block sum plus the max health, the support score is the healing, Chronicle and Fast counts added. Each score is scaled from 0 (the lowest hero of the roster with data) to 1 (the highest). The page shows them as numbers from 0 to 100.
- **Role**: the largest of the 3 scores. A tie goes to damage, then defense, then support. The role can change with the level.
- **Strong at**: the 2 measures where the hero ranks best in the roster, among damage, block, max health, healing, Chronicle and Fast. A hero with the highest value reads "most ..." (a tie counts), another reads "high ...". A measure at 0 is never a strength.

## What it leaves out

- The class feats, which are the same for every hero of a class. The class is a column instead.
- The Ultimates, the items, the Titles, the Companions and the story cards.
- Any hand-made grade or tier.

A hero with no card data (no feats, no max health or no bag) shows "no data" and stays out of the scales and the ranks. Every hero of the roster has its data today.

## Sorting

Each column sorts both ways from the button in its header, and the header says its state (`aria-sort`). A text column goes from A to Z first, a number from high to low. The box sorts in the order of the roster and the role as damage, defense, support. Equal heroes keep the order of the roster, and a hero with no data stays at the end.
