# Runes and the rune bag

## Rune types

There are 6 rune types: Water, Fire, Earth, Wind, Dark and Wild (R p.18).

- A Wild rune fits any feat slot (R p.19). It counts as a success in every test (R p.21).
- A Dark rune fits no feat slot, unless a card effect says otherwise (R p.19). It never counts as a success in a test (R p.21). A Dark rune drawn in combat goes to the Miss track (R p.19, p.25).
- Each of the other 4 types belongs to one test type. See [Tests](tests.md).

## The rune bag

Each hero has a personal rune bag. Heroes draw runes from it in combats and in tests (R p.18).

- The starting runes are printed on the hero card. They make up the bag at the start (R p.8, p.18).
- During an adventure, effects add runes to the bag and remove runes from it (R p.18).
- A removal is mandatory. A gain is optional, except for a Dark rune, which the hero must take (R p.18).
- When a gain shows two rune types in one icon, the player chooses one of the two (R p.18).
- When no token of the type is left in the box, the hero does not get the rune (R p.18).

## Titles

A Title is a card that the Book of Sagas gives to a hero or to a party. For a party, one player whose hero is in the party takes it. A Title can give effects and extra runes to its hero (R p.15).

- When a hero gets a Title, the player puts its extra rune, if any, in the bag at once (R p.15).

- A hero has at most 4 active Titles. The players choose them at the start of each adventure. A Title with the keyword "mandatory" must be one of them. The other Titles stay in a deck beside the dashboard (R p.15).
- Only an active Title gives its runes and its effects. An inactive Title still counts when an effect checks for that Title (R p.15).
- From the second adventure on, the runes of the active Titles go in the bag at the setup (R p.10). Example: Maelling's bag holds his starting runes and 1 rune from his Title (R p.25).

## Across an adventure

At the end of an adventure, the players remove every rune that is not a starting rune from the bag. Then they store the bag with the hero (R p.33, "Adventure's end"). The next adventure starts again from the starting runes, plus the runes of the active Titles (R p.10). The bag is not prepared again from the box (R p.33). The XP tokens of the hero are stored in the bag (R p.33).

## In the app

- The default bag of each roster hero of the core box and of Lost Stories is the set of starting runes from the original Rune Draw app. The hero cards confirm them for the 6 core heroes and for Ivor, Snorri, Ketil, Iona, Dora, Tolgjar, Mell, Mordhan, Agnarbork, Hjalmar, Waldkarl, Yrvvi and Valvoja (see [Heroes and classes](heroes-and-classes.md)). Alteric, Dorvid, Jharuk, Morkka and Yollannii (Muspelheim), Vorkal, Ymir and Johrus (Darkwoods), Didre, Lagertha, Njord, Omenspeaker and Luriele (Westmark), Einar, Hjordis and Nanna (Wildland) have no default from the original app: their cards give their bags, which the app holds and which a new Alteric, Dorvid, Jharuk, Morkka, Yollannii, Vorkal, Ymir, Johrus, Didre, Lagertha, Njord, Omenspeaker, Luriele, Einar, Hjordis or Nanna starts with. Morkka's bag is the first with Wild runes (2): they count in the bag, in the odds and at "End adventure" as the Wild runes the players gain do, and they stay when an adventure ends. The other hero of Westmark (Sigge) and the hero of Wildland (Ulf) has no default bag: his bag comes from his card (#88), so a new one starts with an empty bag that the players fill, and has no "Reset to the default bag".
- A hero with no starting runes or no max health shows a setup card on the hero board, above the health: a new hero of these 4 boxes and a custom hero. Every hero of Lost Stories, every hero with a bag from his or her hero card in Muspelheim (Alteric, Dorvid, Jharuk, Morkka and Yollannii), Vorkal, Ymir and Johrus (Darkwoods), Didre, Lagertha, Njord, Omenspeaker and Luriele (Westmark) and Einar, Hjordis and Nanna (Wildland) have both from their hero cards, so none shows the card. The card has a minus and a plus button for each rune type, a max health stepper, the total of runes, and "Save". The rune steppers open with the starting runes of the hero, or with Dark at 5 and the others at 0 for a hero with none, and they reload when the starting runes change through "Edit starting runes". While the card shows, the health panel has no max health button: the card asks for it (see [Health, Chronicle points and statuses](health-and-statuses.md)). The players copy the values from the hero card. "Save" sets the starting runes, not gained runes, so "End adventure" keeps them, and sets the max health, as one undo step ("hero setup"). A change of the starting runes puts every rune back in the bag; the same starting runes leave the bag as it is. "Save" waits while the card holds no rune, and during a combat or a test. The card goes away once the hero has starting runes and a max health; an undo of the setup brings it back. A hero with starting runes and a max health never shows it.
- An empty bag says "No starting runes yet: set them up above." when the hero has no rune of any kind (starting, gained or Title), and "The bag is empty. Put runes back to draw again." otherwise.
- The app keeps three groups of runes apart: the starting runes, the gained runes and the Title runes. "End adventure" removes the gained runes and keeps the other two (decision of the combat grill, 2026-12-12).
- "Remove rune" takes a gained rune of the type first, then a starting rune, then a Title rune. The rune comes out of the bag first, then off the table. A removed Title rune is gone from its Title.
- "End adventure" also puts every rune on the table back in the bag. "Reset to the default bag" sets the starting runes back to the hero card and keeps the gained runes and the Title runes.
- Old saves read their bag contents as starting runes, with no gained rune and no Title.
- Each hero has a list of Titles. The players type the name of a Title and pick its runes (0 or more; when the card shows two rune types for one rune, they pick one). The app has no catalog and no card text. A Title has an active flag and a mandatory flag. The effects of Titles are out of scope: the players apply them at the table.
- The runes of an active Title are the Title runes. They are in the bag and in every odds. The runes of an inactive Title are not.
- A new Title is active when the hero has fewer than 4 active Titles, and its runes go in the bag at once (R p.15). Otherwise it is added inactive. The form has a checkbox "Its rune is already in the bag as a gained rune": when it is checked and the Title is active, a gained rune of each Title rune type, when there is one, becomes the Title rune, so the bag does not count it twice.
- The players turn a Title on or off at any time, in no combat, no test and with no rune on the table. The bag follows at once. At most 4 Titles are active. A mandatory Title cannot be turned off (R p.15).
- Removing a Title asks for a confirmation. An active Title takes its runes out of the bag, under the same conditions as turning it off.
- Each add, toggle and removal is one undo step. Titles are in JSON exports and share links. Files and links with no Title still load.
- Outside a combat and a test, a free draw takes the number of runes a card effect asks for, with no 7-rune limit. The player puts them back with a tap, one by one, or all at once. Combats and tests replace the old free draw mode (Draw 3, Test 7, Exhaust 3, see ADR 0001). Old saves load with the runes of that mode back in the bag. The runes of a saved combat or a saved test stay on the table.
