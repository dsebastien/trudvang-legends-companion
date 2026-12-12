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
