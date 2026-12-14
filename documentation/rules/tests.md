# Tests

Heroes perform tests from the Book of Sagas and from Event cards (R p.21).

## Test types

Each test type has one rune (R p.21, read from the rune icons of the page):

| Test type    | Rune  |
| ------------ | ----- |
| Charisma     | Wind  |
| Agility      | Earth |
| Intelligence | Water |
| Strength     | Fire  |

## How a test works

1. Each hero who takes part draws 7 runes from the rune bag (R p.21). The number 7 is the draw power of the hero dashboard, the same for every hero (R p.7).
2. Each rune of the test type counts as 1 success. A Wild rune always counts as a success. A Dark rune never counts, unless an effect says otherwise (R p.21).
3. The hero succeeds when the successes reach the difficulty of the test (R p.21).
4. After every hero has drawn, the players check which outcome applies and follow it (R p.21).

A player can exhaust the hero card during a test to return the runes drawn to the bag (R p.19). See [Combat](combat.md).

## Who takes part

The wording of the test tells who takes part and which outcome applies (R p.21):

- "Each hero in the party may" or "must": every hero in the region.
- "Any hero in the party may": at least 1 hero.
- "A single hero in the party may" or "must": 1 hero only.
- Outcomes come in pairs, for example "If at least 1 hero succeeds" or "If all heroes fail".

Event tests are always mandatory for all heroes in the region (R p.21).

## Example

Volgr draws 7 runes for a Strength 3 test. He needs 3 runes that are Fire or Wild (R p.30, example).

## Chance of success

The app computes the exact chance of success before the draw. The draw takes 7 runes without replacement from the bag, and a success is a rune of the test type or a Wild rune. When the bag holds fewer than 7 runes, the hero draws every rune in it.

## In the app

- A test of one hero: "Test" opens the panel of the hero, with the test type, the difficulty and the chance of success, then "Draw 7". "Exhaust and draw again" flips the hero card and draws 7 more (R p.19). "End test" puts every rune back in the bag.
- A hero whose bag is empty draws every rune left, so the draw is a draw of 0 runes ("Draw 0", R p.21): the hero has drawn, with 0 successes, and fails. In a party test, the outcome still comes once every hero has drawn.
- A party test is a test that several heroes of one region take together (R p.21). "Party test" opens a picker like the one of "Start combat": the heroes of the region, the test type, the difficulty and the outcome pair (a row of chips: a tap chooses one). The active hero is picked by default. The picker offers only the heroes in no combat and no test: a hero takes part in one test at most, and is never in a test and a combat at the same time. Heroes are not always in the same region, so a campaign can run several party tests at the same time, one per region. The party test is saved with the campaign.
- The 4 outcome pairs (R p.21): "at least 1 succeeds / all fail", "all succeed / at least 1 fails", "a single hero: succeeds / fails" (exactly 1 hero) and "each hero on their own". The app has no mandatory flag: the players choose who takes part, also for an Event test.
- Each hero of a party test draws in their own test panel, as for a test of one hero, with the type and the difficulty of the party test. "Exhaust and draw again" works as for a test of one hero. The test of a hero in a party test does not end alone.
- The party panel shows the chance of success of each hero before the draw, and the chance of each outcome of the party. The bags are separate, so the draws are independent: the chance that at least 1 hero succeeds is 1 minus the product of the chances to fail, and the chance that all heroes succeed is the product of the chances. A hero who has drawn counts as succeeded or failed, so the chances follow the draws.
- The party panel shows who has drawn and who succeeded. Once every hero has drawn, it shows the outcome that applies, or for "each hero on their own" that each hero follows their own result. The players apply the outcome at the table: the app applies no effect.
- "End test" in the party panel ends the party test and puts every rune of its heroes back in their bags, as one undo step. The start, each draw and each exhaust are their own undo steps. The end of the adventure ends every party test too.
- The tab of each hero in the hero switcher shows "Test" while that hero still has to draw in a party test; its accessible name says the number of the party test and "drawn" or "to draw". Each hero row of the party panel is a button that shows that hero.
- A save, an export file or a share link from before party tests loads with no party test.
