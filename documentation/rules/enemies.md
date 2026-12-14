# Enemies

## Enemy stats

Every enemy has 3 stats and up to 2 abilities, from its Enemy card or from a Point of Interest (R p.16).

- Health: the maximum health of each enemy. An enemy starts at full health, with no Damage token (R p.16).
- Attack strength: the attack of each enemy. A non-Boss enemy attacks once per combat (R p.16).
- Defense: the defense of each enemy (R p.16).
- Ability 1 and Ability 2: the left and the right ability slots. An enemy attack card activates them (R p.16, p.17). See [Enemy attack deck](enemy-attack-deck.md).

## Enemy types

- Regular enemies: their stats come from their current Enemy card. The Book of Sagas reveals the cards and replaces them during the campaign (R p.12, p.16).
- Elite enemies: stronger versions of a regular enemy, marked with an Elite token. Their stats come from a Point of Interest (R p.16).
- NPC enemies: one-time enemies on Enemy tokens. Their stats come from a Point of Interest (R p.16).
- Bosses: enemies with the Boss keyword. Their health is multiplied by the number of heroes in the game, and they attack once per hero (R p.16, p.17).

## Damage and defeat

- An enemy tracks its health with Damage tokens: 1 token for each health lost (R p.12).
- A hero attack deals the attack total of the hero minus the defense of the target enemy: 1 Damage token for each point left over (R p.27).
- An enemy is defeated as soon as its Damage tokens reach its health. Its figure or token leaves the map (R p.12, p.27). So the damage above the health left is lost.
- An enemy that gains health removes that many Damage tokens, never above its maximum health (R p.12).

## Enemies in a combat

- In the Engage phase, the heroes of a region fight every enemy in that region, of every type (R p.24).
- A combat ends at once when no enemy is left in the region. Then each hero involved in the combat gains 1 XP (R p.27).
- Enemies that survive stay in the region and fight again in the next Engage phase (R p.27).

## In the app

- Each campaign keeps the enemy kinds that the players type, in the "Enemy kinds" panel of the play page: a name of up to 60 characters, a health from 1 to 99, an attack and a defense from 0 to 99, a few words (up to 40 characters) for Ability 1 and Ability 2, and the Boss and Elite flags. A campaign keeps 50 kinds at most. The app has no catalog of enemies and no card text: the Enemy cards and the Points of Interest are story cards that the campaign reveals and replaces (R p.12, p.16).
- A kind can be edited at any time, for a new Enemy card that replaces the old one. An enemy in a combat takes the new stats at once, with its damage kept. A kind can be removed only when no enemy of a combat uses it.
- A new health at or below the damage of a standing enemy of that kind in a running combat defeats that enemy, and its damage stops at the new health (R p.12). Before "Save", the edit form names those enemies, for example "Saving defeats Draugr 1 (4 damage).". The edit and these defeats are one undo step.
- "Start combat" also picks the enemies of the region: a count for each kind, 20 enemies at most in a combat. Every hero of the combat fights every enemy of it (R p.24). A combat can start with no enemy: the players then track the enemies at the table, as before.
- The combat panel lists each enemy with its health left, its attack and its defense, its abilities and its Boss or Elite tag. With several enemies of one kind, each gets a number: "Draugr 1", "Draugr 2".
- "Attack" on an enemy takes the attack total of the hero, typed by the players. The app shows the damage before it applies it: the total minus the defense of the enemy, at least 0, and only up to the health left (R p.12, p.27). A total that does not pass the defense deals no damage and changes nothing.
- "Attack" also offers the active Attack cards in the hand of the hero: the cards with a rune in every rune slot (R p.19) and a damage in the feat catalog. A tap on a card fills the attack total with the damage of the card at the level it has in the hand, plus the attack statuses that triggered at "Start resolution" (R p.20, FAQ p.1), at least 0. Before "Start resolution", no status counts. Example: Crush (4 damage) with Deal +1 attack fills 5; against defense 2, that deals 3 damage. A card that counts its damage ("2 damage per health lost, up to 3") shows its number and its unit, and fills its base number: the players change the total to fit. A card that hits several times ("2 damage, 3 times") fills one hit, and the form says "3 hits: attack once per hit": each hit is one attack, so the defense comes off each hit (R p.27), and the attack statuses count in each hit (FAQ p.1). Example: Multi-Shot with Deal +1 attack fills 3; against defense 2, each hit deals 1. An Ultimate card whose damage is one option of a choice (Multi-Shot, Charged Shot, Shiv, Charged Strike) is offered too, and its button shows the cost of that option, for example "2 Chronicle points or 3 Earth runes: 6 damage". The app charges nothing: the players pay at the table. The total stays editable for every card, for the effects the app does not compute (costs, conditions, Skills, items). A card with no catalog data, or with no fixed damage (Shield Bash), offers no prefill.
- "Defeat" takes an enemy out of the combat at once, for an effect that defeats an enemy (for example Ranger's Traps). An enemy whose damage reaches its health is defeated too. A defeated enemy shows "Defeated" and takes no more attacks. It leaves the board (R p.27), so it stays defeated for good: an edit that raises the health of its kind does not bring it back.
- While an enemy of the combat stands, the combat panel offers "Combat over" only. When the last enemy falls, it says so and offers "Enemies defeated", the end with 1 XP for each hero, with its confirmation (R p.27). A combat with no enemy in the app offers both ends, as before.
- In resolution, the panel lists the enemy attacks left: 1 for each standing enemy (R p.16), in the order the players choose (R p.27). A defeated enemy makes no attack. "Enemy attack" on an enemy opens its attack: the players choose the defending hero among the heroes of the combat who are not defeated (the hero of the panel first), then take a card of the enemy attack deck of the campaign: in "Record my cards" they tap the kind of the card they revealed (a kind with no card left cannot be tapped), in "Draw in the app" the app draws it among the cards left with "Draw the attack card". The panel shows the attack with the modifier ("Attack 3 + 1 = 4") and the words of the ability the card triggers, or says that the enemy has no ability in that slot, so the modifier alone applies (R p.17). The players type the total defense of the hero, from its Blocks and its defense statuses (0 by default). Before "Resolve the attack", the panel shows the health loss: the attack plus the modifier minus the defense, at least 0 (R p.27). A Miss deals nothing. The app removes that health through the health rules (see [Health, Chronicle points and statuses](health-and-statuses.md)); for a hero with no max health it tracks no health, but the attack and the card still count.
- In "Draw in the app", the drawn card is final: the draw takes it from the deck at once and keeps it on the enemy until its attack is resolved. Cancel, Escape and a reload keep it, the row says "card drawn: +1", the form shows it when it opens again, and no other card is drawn for that enemy. The draw is one undo step, and the resolution another.
- The card, the health loss and the attack of the enemy are one undo step. A card tapped in the "Enemy attack deck" panel is not tied to an enemy: for an enemy attack, use "Enemy attack". When the deck or the combat changes while the form is open (an undo, a card recorded in the deck panel) and the attack can no longer apply, "Resolve the attack" keeps the form open and says why, for example "The deck changed: no +2 card is left. Tap the card you revealed." A standing enemy that has made its attack shows "No attack left".
- A hero at 0 health is defeated: out of the combat (R p.27). The combat panel of that hero says "Defeated: out of this combat", offers no "Attack" on an enemy and no "Use" of an item, and the hero defends no more enemy attacks. The hero still gains the XP of "Enemies defeated" with the other heroes of the combat (R p.27). "Back in the game" during a combat brings the hero back into it; by the rules the players tap it at the start of the next round (R p.33).
- A Boss is a normal enemy for now: its health is not multiplied yet, and it attacks once.
- Each new, edited or removed kind, each attack and each defeat is one undo step. The JSON export and the share link keep the kinds and the enemies of each running combat. Old saves, old export files and share links of format 1 load with no kind and no enemy. On load and import, a damage above the health of the kind becomes that health, and an enemy whose damage reaches that health is defeated. Each enemy keeps the count of its attacks in the combat and the card drawn for its next attack; an enemy saved before enemy attacks has made none and has no card drawn. On load and import, a drawn card that is not a card of the deck, or that sits on a defeated enemy, is dropped.

Not modeled yet: the attacks of a Boss, the enemies that survive a combat, status tokens on enemies (R p.20), the health loss for travel (R p.24), Threat tokens (R p.17) and the map.
