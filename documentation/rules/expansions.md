# Expansions

This file sums up the rules pages of the expansion books that are online: Westmark (WM), Wildland (WL) and Darkwoods (DW). See [Sources](sources.md). The adventure pages of these books are not online, so this file says nothing about them.

Each rule says what the app does with it: a ticket that will model it, "Not modeled" with the reason, or what the app already does.

The heroes and the new classes of the expansions are in [Heroes and classes](heroes-and-classes.md).

## Westmark (TRD002)

The rules are on printed p.4 to 6 of the book. P.3 is the story of the campaign, with no rule.

- The box adds 6 heroes, 2 classes (Warlock and Sentinel) and a campaign of 5 adventures on its own map board (WM p.4).
- The campaign stands alone: it does not fit between the sessions of another campaign, and no progress of the heroes or of a campaign comes in from an earlier one (WM p.4). Only the sleeved Locations of the Westmark board go out to later campaigns (WM p.6, see the last rule below). Not modeled: the app does not link campaigns; the players start a new campaign in the app.
- The setup of the first adventure is the core one, with these changes: the Westmark board goes to the left of the core map; only 11 core Story cards stay in the game; 4 Westmark Starting Location cards are sleeved; the Westmark Events are shuffled into the core Events; the Westmark Personality tokens and Adventure sheets replace the core ones; of the core enemies, only the Forest Troll and the Draugr play; no Adventure Map and no Cleared or Blocked token (WM p.4). Not modeled: the app has no map, no Story cards and no Events, and the players type the enemies.
- A hero of a core class takes the class feat cards of that class. Still only 1 hero of each class in a game (WM p.4). The page names only the feat cards, not the class item. In the app, a hero of a core class gets the class feats from the catalog (see [Feats and experience](feats-and-experience.md)), and the app gives the class starting item in every campaign (see [Items](items.md)). Not modeled: the app does not check that the classes of a campaign differ.
- The first adventure of the campaign is W1 (WM p.4). Not modeled: the app does not track which adventure the players play.
- From the second adventure, the setup is the core one for an ongoing game (WM p.4). "End adventure" works as in the core box.
- Some Westmark enemies gain generic tokens through an ability. When the count on the enemy reaches the number of the ability, the effect triggers and that many tokens leave the enemy (WM p.4). Not modeled: the app keeps no tokens on an enemy; the players count them at the table.
- Sigge, the Warlock, and Luriele, the Sentinel, play in any campaign. Outside Westmark, a Warlock counts as a Vitner Weaver and a Sentinel as a Ranger for conditions (WM p.5). The app has both classes, with their class feats, Ultimate cards and starting item. Not modeled: the "counts as" rule, because the app does not read story conditions.
- Warlock Hexes (WM p.5). The app has a Hexes panel for any hero of the Warlock class (what it models is listed below).
    - The Warlock keeps a Hexes card with 2 columns next to the hero dashboard, and a pool of 12 Hex tokens face down beside it.
    - Cast X: take X random Hexes from the pool and put them face up in the first column. Any number can be cast, but the Warlock has 12 Hexes at most.
    - A Hex lasts 2 rounds, one in each column. It works once per round, in planning or in resolution, by its kind. A used Hex flips face down.
    - At the end of each round, the Hexes of the second column go back to the pool face down. Then the first column moves to the second, and its used Hexes flip face up again.
    - Consume X: X Hexes go from the card back to the pool, face down.
    - Forecast X: X face-down Hexes of the pool are revealed. A later cast can choose any Hex, the revealed ones too.
    - Strengthen X: X chosen Hexes move from the second column back to the first.
    - Hex kinds, from the picture on the page: +1 rune in a planning draw; +1 feat card in planning; 1 or 2 health at any time in resolution; 1 or 2 block when the Blocks resolve; 1 or 2 damage when the Attacks resolve; 1 damage when the Fast Attacks resolve.
    - The 12 tokens, counted on the owner's box: +1 rune (1), +1 feat card (1), Fast damage 1 (1), damage 1 (2), damage 2 (1), health 1 (2), health 2 (1), block 1 (2), block 2 (1).
    - What the app models:
        - The panel keeps the pool, the 2 columns, each Hex face up or used, and the Hexes a forecast revealed. The pool is every Hex that is on neither column.
        - "Cast N at random" takes N Hexes from the pool at random (the random pick happens outside the reducer, as for rune draws). A revealed Hex has its own "Cast this one" button. A cast cannot go past the 12 Hexes. The odds of each kind for the next random Hex show, and follow the pool.
        - "Forecast N" reveals N random face-down Hexes of the pool. "Consume" and "Strengthen" work on one Hex at a time, with a button on the Hex.
        - "Use" flips a Hex face down, once per round. The rune and feat Hexes work in planning only, the health, block, damage and Fast damage Hexes in resolution only: the button is off in the other step, with the reason next to it (the app does not track the Blocks, Attacks and Fast Attacks steps of resolution apart). The app does not know when a game round ends (it has no round, only combats): the players tap "End round", which does what the rules say at the end of a round.
        - A rune Hex that is used adds 1 rune to the next planning draw of the Warlock: the Draw button and the odds follow. The runes are spent by the next draw, and "End round" drops them. A feat Hex points to "Draw 1 more feat", which the players tap themselves. The health, block, damage and Fast damage Hexes show their effect and change nothing: the app keeps no damage and no block.
        - A "Battlecry: each Hex works twice this round" checkbox sits above the columns. The players tap it after they pay for the Battlecry card at the table: the app checks nothing about the card or its cost. While it is on, "Use" works twice on each Hex and the Hex shows its uses ("Used 1 of 2"); it flips face down at the second use. Each use of the rune Hex adds 1 rune to the next planning draw (2 at most). The kind rules stay (planning or resolution). Turning it off turns face down the Hexes used once. "End round" and "End adventure" turn it off. A save or a share link with no toggle opens with it off.
        - Every action is one undo step. "End adventure" puts every Hex back in the pool, face down, hidden Hexes too: the reading of the owner, as the page does not say.
        - A hero who stops being a Warlock keeps the Hexes, hidden.
- Sentinel feats discard feat cards. Unless the card says otherwise, "discard another feat" takes any feat card: drawn, active or activated (WM p.5). The page does not say whose card it is. In the app, every card in the combat hand of every hero has "Discard", in planning and in resolution (see [Combat](combat.md)). The players decide who may discard what. Where the runes of a discarded card go waits for a photo of the Sentinel cards (#89): until then they stay out of the bag until the combat ends.
- A Sentinel cannot be the hired hand of a solo game, because a hired hand never discards. A Sentinel can be the solo hero (WM p.5). Not modeled: the app has no hired hand.
- At the end of the campaign, the components go back to their boxes as in the core box, but the sleeved Location cards stay. Westmark Story cards start with "WM", core ones with "CS" (WM p.6). Not modeled: the app has no cards and no map.
- The Westmark board can join any other campaign, before or after the Westmark campaign. It adds regions, enemies and Locations (WM p.6). Not modeled: the app has no map. The steps, on top of the usual setup of that campaign (WM p.6):
    - The Westmark board goes to the left of the core map, with its Starting Locations sleeved.
    - The Westmark Events are shuffled into the core Events.
    - Westmark campaign not played: Story cards WM050 and WM051 go at the bottom of the Story tray of the current campaign.
    - Westmark campaign played: its sleeved Locations stay on the board, except the 2 islands. These 2 go at the bottom of the Story tray of the current campaign, from the board or from WM050 and WM051. Nothing else carries over.

## Wildland (TRD003)

The rules are on printed p.4 of the book. P.3 is the story of the campaign, with no rule.

- The box adds 4 heroes, 1 class (Warlord) and a campaign of 5 adventures (WL p.4).
- The campaign stands alone, as for Westmark (WL p.4). Not modeled: the app does not link campaigns.
- The setup of the first adventure is the core one, with these changes: only 11 core Story cards stay in the game; the Wildland Personality tokens and Adventure sheets replace the core ones; of the core enemies, only the Forest Troll and the Garm play; no Adventure Map and no Cleared or Blocked token (WL p.4). Not modeled: the app has no map and no Story cards, and the players type the enemies.
- A hero of a core class takes the class item and the class feat cards of that class. Still only 1 hero of each class in a game (WL p.4). In the app, a hero of a core class gets the starting item and the class feats from the catalog. Not modeled: the app does not check that the classes of a campaign differ.
- The first adventure of the campaign is N1 (WL p.4). Not modeled: the app does not track which adventure the players play.
- From the second adventure, the setup is the core one for an ongoing game (WL p.4). "End adventure" works as in the core box.
- Ulf, the Warlord, plays in any campaign. Outside Wildland, a Warlord counts as a Warrior for conditions (WL p.4). The app has the class, with its class feats, Ultimate cards and starting item. Not modeled: the "counts as" rule, because the app does not read story conditions.
- Warlord guards (WL p.4). The app has a Guards panel for any hero of the Warlord class: 2 guards with health from 0 to 5 and a refreshed or exhausted side, "Fallen" at 0, and 5 health, refreshed, after "End adventure" (see [Health, Chronicle points and statuses](health-and-statuses.md)).
    - The Warlord has 2 guard tokens. They start in the region of the heroes, travel with the Warlord and never leave him.
    - Each guard has a health marker on the Health and Chronicles track of the Warlord's dashboard, and starts at 5 health.
    - When the Warlord gains or loses health, the player may move part or all of it to one guard or to both. The app has no split: a loss or a gain goes to the Warlord, and the players move it to a guard with the buttons of the guard and of the health.
    - A guard is refreshed or exhausted. Some Warlord feats trigger when the player exhausts a guard; with both guards exhausted, these effects are off. Feat effects refresh guards.
    - A guard at 0 health falls and shows its exhausted side. Only a feat that revives brings it back.
    - To travel, the Warlord pays 1 Chronicle point for each fallen guard, when he has them. The app shows this cost when a guard has fallen and charges nothing: it has no map.
- At the end of the campaign, the components go back to their boxes as in the core box. Wildland Story cards start with "WN" (WL p.4). Nothing new for the app.

## Darkwoods (TRD004)

The rules are on printed p.4 of the book. P.3 is the story of the campaign, with no rule.

- The box adds 3 heroes, 1 class (Demon Hunter) and a campaign of 5 adventures (DW p.4).
- The campaign stands alone, as for Westmark (DW p.4). Not modeled: the app does not link campaigns.
- The setup of the first adventure is the core one, with these changes: only 11 core Story cards stay in the game; the Darkwoods Personality tokens and Adventure sheets replace the core ones; the core Events stay; of the core enemies, only the Forest Troll, the Garm and the Draugr play; no Adventure Map and no Cleared or Blocked token (DW p.4). Not modeled: the app has no map, no Story cards and no Events, and the players type the enemies.
- A hero of a core class takes the class feat cards of that class, and Johrus takes those of the Demon Hunter. Still only 1 hero of each class in a game (DW p.4). The page names only the feat cards, not the class item. In the app, a hero of a core class gets the class feats from the catalog, and the app gives the class starting item in every campaign. Not modeled: the app does not check that the classes of a campaign differ.
- The first adventure of the campaign is D1 (DW p.4). Not modeled: the app does not track which adventure the players play.
- From the second adventure, the setup is the core one for an ongoing game (DW p.4). "End adventure" works as in the core box.
- Vorkal's Hum tokens (DW p.4). The app has a Hum tokens row for Vorkal, from 0 to 6, that "End adventure" empties (see [Health, Chronicle points and statuses](health-and-statuses.md)).
    - Only Vorkal gains and uses Hum tokens. His feat cards say when he gains one and when one goes back to the pool.
    - He keeps them next to his hero dashboard. A token leaves only when a feat card says so.
    - He holds 6 at most: a gain above 6 is lost.
    - They do not carry over to the next adventure.
- Johrus, the Demon Hunter, plays in any campaign. Outside Darkwoods, a Demon Hunter counts as a Dimwalker for conditions (DW p.4). The Demon Hunter is in the class list of the app (#98). Not modeled: the "counts as" rule, because the app does not read story conditions.
- At the end of the campaign, the components go back to their boxes as in the core box. Darkwoods Story cards start with "DW" (DW p.4). Nothing new for the app.

## Lost Stories (LS)

The owner's photo of the rules page (printed "Rules 3", 2026-12-15, #93, #153) gives the rules of the box that the app models. Page 3 is the rules of the box: the rest of the book is story content. Everything on that page is now summed up here (#93).

- Yrvvi's Rot tokens (LS p.3). The app has a Rot tokens row for Yrvvi, from 0 to 4, that "End adventure" empties (see [Health, Chronicle points and statuses](health-and-statuses.md)).
    - The box has 4 Rot tokens. At setup, all 4 sit in a pool next to the hero dashboard.
    - A feat card of Yrvvi that says to gain a Rot token moves 1 token from the pool to her hero card. A card that says to discard one moves 1 token from her hero card back to the pool.
    - The tokens are limited: if a card gains one and the pool is empty, nothing happens.
    - The cards that name the Rot token are Rotting Gains, Yrvvi's Cleanse, Corruptive Strike and Wipe Strike. The app applies no card effect: the players tap the row.
- Sheik stance (LS p.3). The app has a "Sheik stance" row on the hero board of Dora, with 3 chips (see [Health, Chronicle points and statuses](health-and-statuses.md)).
    - Sheik has 3 stance tokens: Vulnerable, Aggressive and Defensive.
    - At setup, the 3 tokens are stacked next to the hero dashboard, with Vulnerable on top. Each adventure setup does the same.
    - The token on top is the current stance. Exactly 1 stance is active at all times.
    - Dora's feat cards change the active stance, and give bonus effects when the stance they need is active. Not modeled: the app applies no stance bonus; Dora's cards keep their effect lines and the players apply the bonus at the table.
- What the box adds (LS p.3): 5 Side Quests, the Hunt Contracts and 13 heroes, usable in any expansion.
- Side Quests (LS p.3). They are one-shot adventures, played in any order, between the sessions of any other campaign, core box or expansion. All core rules apply. To play one, follow the core setup of an ongoing game, but pick a Lost Stories adventure instead of the adventure of the campaign. Not modeled: the Side Quests are story content, so the app keeps no catalog of them, and the app does not link campaigns.
- Hunt Contracts (LS p.3). They add special Bosses, with their own rewards.
    - In the core campaign, the players slot the story card of the Hunt Contracts in the stories area of the Adventure board, at any time. It adds special Bosses to the adventures it lists.
    - In an expansion adventure, the players take 1 random card of a range of Hunt Contract cards and slot it in the stories area. They also put a fixed set of other cards at the bottom of the deck of the paper tray of the current expansion.
    - Not modeled: the app has no Adventure board, no story cards and no paper tray, and the players type the enemies.
- Adventure's End (LS p.3). The core steps apply. Cards unlocked during the adventure (items, personalities, locations and so on) stay with the heroes, on their boards, for the rest of the campaign. The components of Lost Stories go back to the box when needed. Its story cards start with "LS". Not modeled: the app has no story cards. "End adventure" works as in the core box.

## Muspelheim (MU p.4)

- Heroes and classes: a hero of a core class takes the class feat cards of that class. Still only 1 hero of each class in a game (MU p.4).
- Morkka has lost his memory and has no class of his own (a wild class icon on his card). The players choose any available class for him and build his deck as usual. He counts as that class for every effect and condition (MU p.4). In the app, Morkka shows "Choose a class" until the players pick one in the class picker of the feats panel, as they do for a custom hero. With a class, he gets the class feats, the Ultimate feats and the starting item of the class in the Items deck, as a hero of the roster does. A later change of class works as for a custom hero. A save, an export file or a share link from before this rule loads Morkka with no class. The app warns, with no block, when another hero of the campaign has the same class (R p.8, MU p.4).
- The box has 5 new heroes and a campaign of 5 adventures with a branching story, in the dwarven kingdom of Muspelheim. It stands alone: no hero or progress comes in from the core box or from another expansion, and it is not played between sessions of another campaign (MU p.4). Not modeled: the app does not link campaigns; the players start a new campaign in the app.
- The setup is the core one for the first adventure, with these changes (MU p.4). Not modeled: the app has no board, no Story cards, no Events and no Adventure sheets.
    - The Muspelheim board sits beside the core Map board.
    - Of the core Story cards, only the World card CS059 and CS154 to CS163 stay in the game; the Muspelheim Story cards join them. CS059 goes in the 5th slot of the Phase track.
    - The Muspelheim Event deck stays apart from the core one. The Book of Sagas tells the players when this deck joins the game. Not modeled: the app has no Event deck (#83).
    - Of the core enemies, only the Forest Troll and the Draugr play, with the Muspelheim enemies.
    - There is no Adventure Map and there are no Cleared or Blocked tokens.
    - The Muspelheim Personality tokens and Adventure sheets replace the core ones.
    - The first adventure to play is M1, Caravan of the Deep (MU p.6).
- From the 2nd adventure, the ongoing game follows the core steps without the core Map board (MU p.4). Not modeled: the app has no map.
- Mist is a Muspelheim mechanic. Mist effects are printed on cards that come up during play; tokens track the spread. The tokens go only in Muspelheim regions, never on the Trudvang board (MU p.4). Not modeled: the app keeps no Mist token and no region.

## Thorn Beast (rules sheet and cards)

The rules sheet is summed up from the owner's photo (2026-12-15, batch 43, #95); the 12 cards are summed up from the owner's photos of the same day (batch 28). All in our own words. The sheet and the cards agree.

Setup (TB sheet):

- The Untamed Thorn Beast World card goes in the stories area of the Adventure board.
- The Thorn Beast Event cards are shuffled into the Event deck of the campaign, so there is one deck.
- The Thorn Beast Enemy card is revealed.
- All 12 Thornroot tokens start in a shared pool that every player can reach.

Not modeled: the app has no World card and no Event deck (#83). The Boss support of the app covers the Enemy card.

Rules (TB sheet):

- The beast starts as an Enemy. Taming takes two steps: wear its health down, then feed it Thornroot tokens. Once tamed, it is a Companion and a mount.
- New Event cards put Thornroot tokens in regions. Tokens are picked up with no action: whoever stands in a region with a token (the beast included) gets it, whether it arrived there or the token was placed there.
- Each hero's tokens sit beside that hero's dashboard. The beast's own tokens sit on its Enemy card.
- While the beast is an Enemy, the heroes pay tokens to tame it and receive its Companion card; after that, tokens power the Companion's abilities.
- One hero alone becomes the rider and owns the Companion card. When the rider uses the beast's travel ability, every hero in the beast's region can go one region further along with the rider.
- The beast reverts to wild when the rider has no tokens and no other hero is able to tame it. Flip the World card back and restore its health to the maximum.

Not modeled: the map and the token spawns. The app tracks Companions (#213), so the rider can hold the Thorn Beast Companion card in the app. The Boss uses the Boss support. The app counts the Thornroot tokens of each hero (#228): see below. It does not track the tokens of the beast on its Enemy card.

Thornroot tokens in the app (#228):

- A campaign setting, "Thorn Beast in play", is off by default and sits next to the deck mode choices of the enemy attack deck. Only with it on, each hero board shows a Thornroot tokens row.
- The row is a count from 0 to 12 with minus and plus buttons, like the Rot tokens of Yrvvi. The taps in a row on one hero are 1 undo step.
- The box has 12 tokens for the whole party. The plus button is off once the party holds 12, and the row says in text how many more tokens the party can take (the tokens of the beast are not counted).
- "End adventure" sets every count to 0, in its single undo step (the core end of an adventure returns all tokens to the box, R p.33).
- The counts and the setting are saved, exported and shared. An old save, export file or link loads with 0 and the setting off.

Cards:

- 9 Growing Roots Events, one for each region (Arkland, Visentia, Sylvan, Hellack, Samia, Manjord, Dranvelt, Wildland, Ejdland). Each puts 1 Thornroot token in its region, moves the beast 1 region toward the closest Thornroot token if the beast is untamed, and draws another Event. Not modeled: the app has no Event deck, no map (#83, #84). The tokens a hero holds are counted by hand (#228).
- The Untamed Thorn Beast card sets up the beast 3 regions from the starting region of the heroes. The beast eats 1 Thornroot token of its region. When at least half of its health is gone, the players can tame it for 2 Thornroot tokens and flip the card. Not modeled: the app has no map and no tamed side. It counts the Thornroot tokens of each hero (#228).
- The Thorn Beast Enemy card is a Boss with health 10 for each hero, attack 2 for each hero and defense 0. It takes 1 more damage for each Thornroot token on the card. The 2 ability icons share one text; which slot the text belongs to is not known. The app already tracks a Boss with these stats: health multiplied by the heroes, one attack per hero (see [Enemies](enemies.md)). Not modeled: the extra damage per Thornroot token; the players apply it at the table.
- The Thorn Beast Companion card spends Thornroot tokens: 1 token deals 5 damage to 1 enemy in the region of the hero; 2 tokens add 1 region of travel in the next Travel phase, with any heroes of the party. Not modeled: the app tracks Companions (#213) and the Thornroot tokens of each hero (#228), but spends none of them by itself; the Companion's effects are applied at the table.

## Expansions with no rules online

- Lost Stories: the rules page of the box, p.3, is known from the owner's photo and summed up (see the Lost Stories section). The rest of the book is story content (#93).
- Muspelheim: only page 4 of its rules is known, from the owner's photo (see the Muspelheim section). The adventure pages are not online.

The 2019 Kickstarter updates on these boxes show the design intent, not the final rules (see [Sources](sources.md)).

## In the app

- The class list holds the Warlock, the Warlord, the Sentinel and the Demon Hunter.
- The expansion classes show their official icon (WM p.5, WL p.4, DW p.4). Every class of the list has its class feats, Ultimate cards and starting item in the app. The app computes none of the Sentinel discards and discard effects, none of the Warlord guard costs and gains, nor Safeguard's guard soak, and none of the Warlock Hex costs, gains and swaps, nor the health loss of Blood Spawn: the players apply them at the table. The Hexes panel has a Battlecry toggle for the second use of each Hex (see Warlock Hexes above), and no swap for Ultimate Mutation.
- The Warlock has a Hexes panel (see Warlock Hexes above), and Immolation, Blood Spawn and the Warlock Ultimates cast, forecast and consume Hexes.
