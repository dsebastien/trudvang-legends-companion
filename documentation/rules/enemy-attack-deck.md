# Enemy attack deck

## The deck

Every attack of an enemy reveals one Enemy Attack card (R p.17). One deck of 12 cards serves all enemies (R p.9, p.17). The card changes the attack strength of the enemy, from -2 to +2, and may trigger an ability of the enemy.

A card has 2 parts: a modifier and, on some cards, an ability trigger (R p.17).

- Ability 1 is the left ability slot of an enemy card. Ability 2 is the right slot (R p.16).
- A card with an ability trigger always has a negative or a neutral modifier, never a positive one (R p.17).
- An enemy that has no ability in the slot of the trigger applies the modifier only (R p.17).
- A Boss makes one attack for each hero in the game and reveals 1 card for each attack (R p.17).

## The 12 cards

| Modifier             | Ability trigger | Copies |
| -------------------- | --------------- | ------ |
| -2                   | Ability 2       | 1      |
| -1                   | Ability 1       | 1      |
| -1                   | Ability 2       | 1      |
| +0                   | Ability 1       | 2      |
| +0                   | none            | 2      |
| +1                   | none            | 2      |
| +2                   | none            | 1      |
| +3, then reshuffle   | none            | 1      |
| Miss, then reshuffle | none            | 1      |

Source: the table of R p.17. The rulebook gives the table so that observant players can anticipate the next card (R p.17).

## Reshuffle

A +3 and a Miss force a reshuffle. A Miss means that the attack misses the heroes completely (R p.17).

1. Apply the effect of the card.
2. Take every discarded card, the card just revealed included, and add them to the deck.
3. Shuffle the deck (R p.17).

The deck is full again after a +3 or a Miss. Because the 2 reshuffle cards stay in the deck until one is revealed, the deck never runs out: at least 2 cards are left at any time.

Each adventure starts with the basic setup, so the deck is full at the start of each adventure (R p.9, p.33).

## In the app

- Each campaign has one enemy attack deck, saved with the campaign. It belongs to the campaign, not to a hero or a combat, and it shows on the play page, in a combat or outside one.
- A new campaign, and a campaign saved before the deck, start with a full deck and "Record my cards".
- Each campaign chooses how the app knows the cards. "Record my cards" (default): the players reveal the physical card and tap its kind. "Draw in the app": the app draws a card at random among the cards left, with the same effect as a tap. The choice is saved with the campaign and is not an undo step.
- The panel shows the cards left of each kind, the cards revealed since the last shuffle and the odds of the next card. The odds come from the cards left, without replacement. Each is the number of matching cards out of the cards left, for example 3/12 for an Ability 1 trigger on a full deck.
    - the chance of each modifier, from -2 to +3, and of a Miss;
    - the chance of an Ability 1 trigger and of an Ability 2 trigger;
    - the chance of a reshuffle (a +3 or a Miss);
    - the expected modifier, the average over the cards with a modifier. The Miss is left out of the average and shows apart.
- A kind with no card left cannot be recorded.
- After a +3 or a Miss, the panel shows the card and says the deck was reshuffled. The deck is full.
- "End adventure" shuffles the deck. "Shuffle deck" does it at any time, after a confirmation.
- Each recorded or drawn card and each shuffle is one undo step. The end of an adventure is one undo step with the rest of the party.
- The JSON export and the share link keep the deck. A file or a link made before the deck loads with a full deck.

- In resolution, "Enemy attack" on an enemy of a combat takes its card from this deck, in the mode of the campaign, with the defending hero and the health loss, as one undo step. See [Enemies](enemies.md). A card tapped or drawn in this panel is not tied to an enemy.
- The enemy attack form shows the odds of the next card in one line, above its cards or its draw button: the Miss, the expected modifier on a hit (the Miss left out), and the Ability 1 and Ability 2 triggers that the enemy kind has, in both modes. A form with a card drawn already shows none.
- In "Draw in the app", the card drawn for an enemy attack leaves the deck at the draw, and a +3 or a Miss reshuffles the deck then, not at the resolution. The rulebook reveals the card, applies it, then reshuffles (R p.17); in the app the drawn card is final and already belongs to the enemy, so the reshuffle at the draw changes no outcome, and the deck panel shows at once the cards left for the next draw.

Not modeled: effects that look at the top cards of the deck.
