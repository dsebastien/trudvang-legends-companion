import { describe, expect, it } from 'vitest'
import { describeValues } from '../domain/feat-values'
import { CLASS_FEATS, HERO_FEATS, type FeatCard, type FeatLevels } from './feats'

/** Every card of the catalog: the 3 levels of each feat, and the Ultimate cards. */
const allCards = (): FeatCard[] => {
    const feats = [
        ...Object.values(HERO_FEATS).flatMap((hero) => hero.feats),
        ...Object.values(CLASS_FEATS).flatMap((cls) => cls?.feats ?? [])
    ].filter((item): item is FeatLevels => item !== null)
    const ultimates = Object.values(CLASS_FEATS)
        .flatMap((cls) => cls?.ultimates ?? [])
        .filter((item): item is FeatCard => item !== null)
    return [...feats.flatMap((feat) => [feat.I, feat.II, feat.Legendary]), ...ultimates]
}

const linesOf = (key: string): string[] => {
    // "Hero/Card name" looks the card up among the hero feats of that hero only.
    const [hero, name] = key.includes('/') ? key.split('/') : [undefined, key]
    const pool = hero
        ? (Object.entries(HERO_FEATS).find(([name]) => name === hero)?.[1].feats ?? [])
              .filter((item): item is FeatLevels => item !== null)
              .flatMap((feat) => [feat.I, feat.II, feat.Legendary])
        : allCards()
    const card = pool.find((item) => item.name === name)
    if (!card) throw new Error(`No card named ${name}`)
    return describeValues(card.values, card.alsoType !== undefined)
}

/**
 * The effect lines of a sample of cards: at least 1 card of each of the 36 heroes and of each of
 * the 10 classes, Levels I, II and Legendary mixed, and Ultimate cards. The expected lines come from
 * the batches 1 to 14 on issue #30 and batches 15 to 42 and 44 to 49 on issue #89 (and the owner's
 * Level I photos for Crippling Shot), written here by hand, not copied from the catalog.
 */
const SAMPLE: Record<string, string[]> = {
    // Volgr (batch 2; Level I from the photos).
    'Legendary Sacrifice': [
        '3 damage per health lost, up to 5',
        'Gain 1 health per enemy defeated by it'
    ],
    'Shield Bash II': [
        'Damage = the amount blocked by 1 feat card',
        '2 Chronicle points: use again'
    ],
    'Sacrifice': ['2 damage per health lost, up to 3'],
    // Maelling (batch 1; Level I from the photos: a blue token is a positive status, R p.7).
    'Crippling Shot': ['3 damage', 'If you discard 1 positive status token: +3 damage'],
    'Crippling Shot II': ['4 damage', 'If you discard 1 negative status token: +3 damage'],
    // Legendary Focus: a half blue, half red token on the card is a token of either side.
    'Legendary Focus': [
        'Gain 1 positive attack token and 1 negative defense token',
        'If a game effect makes you discard 1 status token (positive or negative) this combat: gain 2 Chronicle points'
    ],
    'Focus II': [
        'Gain 1 positive attack token and 1 negative defense token',
        'If a game effect makes you discard 1 negative status token this combat: gain 1 Chronicle point'
    ],
    'Legendary Tracking': ['Foretell 2 Enemy Attack cards', 'Gain 2 Chronicle points'],
    // Felerion (batch 4).
    'Mocking Song': ['1 enemy attack -2', 'Or 3 Chronicle points: each enemy attack -2'],
    // Brave Ballad Level I: each of the 2 heroes chooses alone (owner's photo).
    'Brave Ballad': ['You and another hero each: refresh, or discard 1 negative status token'],
    'Legendary Sweet Melody': ['You and another hero gain 3 Chronicle points'],
    // Briya (batches 6 to 8).
    'Shadowstep II': ['Fast · 3 damage', 'If exhausted: +3 damage'],
    'Legendary Evasion': [
        'Block 4',
        'Exhaust: +4 block',
        'If already exhausted: gain 1 Chronicle point'
    ],
    'Energy': ['1 Attack: +2 damage', '1 Chronicle point: refresh'],
    // Lydana (batches 11 and 12).
    'Hand of Death II': [
        '4 damage',
        'If the target is left with 2 health or less: defeated, gain 1 Chronicle point'
    ],
    "Troll's Strength": ['1 Attack of any hero: +2 damage', 'Or 1 Chronicle point: +3 damage'],
    "Legendary Lindwurm's Blood": [
        'Gain 3 Chronicle points',
        'Or 2 Chronicle points: each hero gains 1 positive health token'
    ],
    // Kattly (batches 13 and 14).
    // Dark Tendrils: the Chronicle points buy 1 more hit, not a bonus to each hit.
    'Dark Tendrils': ['1 damage, 2 times', '2 Chronicle points: 1 more damage'],
    'Legendary Dark Tendrils': ['3 damage, 2 times', '2 Chronicle points: 3 more damage'],
    'True Sight II': [
        'Gain 2 Chronicle points',
        '1 Chronicle point: 1 discarded feat card to the top of the deck'
    ],
    'Ghost Voices II': ['Gain 1 positive Chronicle token', 'Lose 2 Chronicle points or 2 health'],
    // Ivor (batch 15 on #89): the effects that wait for a later Block or read the feat deck.
    'Quiver Deflect II': [
        'Next Block +1 block',
        'Top card of the feat deck to the discard pile: if a Block, gain 1 positive defense token and 1 Chronicle point'
    ],
    'Legendary Defensive Shot': [
        '6 damage',
        'In this Attack, each positive defense token also works as a positive attack token'
    ],
    'Legendary Barrier': ['Gain 2 Chronicle points', 'Next Block +3 block'],
    'Defensive Stance': ['Block 2', '1 Chronicle point: if all damage is blocked, gain 2 health'],
    // Snorri (batch 16 on #89): tokens that count double, the 2nd Attack of a round, a paid repeat.
    'Manipulate II': [
        'This round, double the effect of your positive attack tokens',
        '2 Chronicle points: gain 1 positive attack token'
    ],
    'Legendary Bloodlust': [
        '5 damage',
        'As your 2nd Attack card this round: gain 2 Chronicle points'
    ],
    'Advantage II': ['Gain 2 Chronicle points', 'Or 1 positive attack token'],
    'Frenzy Strike': ['1 damage', '1 Chronicle point: use again, with no limit'],
    // Ketil (batch 17 on #89): a health cost, a bonus under a health threshold, Instant, the Miss
    // track, a token for every hero.
    'Drive': ['Gain 1 positive Chronicle token', 'Lose 2 health'],
    'Legendary Drive': ['Gain 1 positive Chronicle token'],
    'Fire Strike II': ['4 damage', 'At 5 health or fewer: +2 damage'],
    'Legendary Fire Strike': ['4 damage', 'At 6 health or fewer: +3 damage'],
    'Recharge II': ['Gain 3 Chronicle points', 'Lose 2 health'],
    'Gloom': [
        'Instant',
        '1 rune from the bag to your Miss track',
        'Each hero gains 1 positive health token'
    ],
    'Gloom II': [
        'Instant',
        '1 rune from the bag to your Miss track',
        'Each hero picks 1 positive health or defense token'
    ],
    'Legendary Gloom': [
        'Instant',
        '1 rune from the bag to your Miss track',
        'Each hero picks 1 positive status token of any type'
    ],
    // Iona (batch 18 on #89): a paid alternative that cancels an Attack, a damage choice for a
    // cost (the blue token of Vitner Charge is a positive status token, R p.7).
    'Legendary Water Barrier': [
        'Gain 1 positive defense token',
        '1 Chronicle point: 1 more positive defense token'
    ],
    'Untouchable II': [
        'Block 2',
        'Or 2 Chronicle points, or 1 positive defense token: cancel the whole Attack'
    ],
    'Vitner Charge': ['Gain 2 Chronicle points', 'Remove 1 of your positive status tokens'],
    'Legendary Discharge': ['4 damage', 'Or all your Chronicle points: 8 damage instead'],
    // Dora (batch 19 on #89): the stance of Sheik, her companion, in the lines only.
    'Stance Swap': [
        '1 Chronicle point: Sheik turns defensive or aggressive',
        'Not active at resolution: Sheik turns vulnerable'
    ],
    'Squeal Attack II': ['4 damage', 'Sheik aggressive: +2 damage, then Sheik turns defensive'],
    'Legendary Shriek Block': ['Block 3', 'Sheik defensive: +2 block, then Sheik turns aggressive'],
    'Duet II': [
        'Gain 2 Chronicle points',
        'Sheik aggressive: any 1 hero gains 1 positive attack token',
        'Sheik defensive: any 1 hero gains 1 positive defense token'
    ],
    // Tolgjar (batch 21 on #89): counts of active feats and Attacks, a paid defense skip.
    'Offense II': ['Foretell Enemy Attack cards: 1 per active feat, +1'],
    'Legendary Hysterical Attack': [
        '6 damage',
        '1 Chronicle point: enemy defense ignored, negative attack tokens left out'
    ],
    'Outrage II': ['Gain 1 Chronicle point', 'Per active Attack: +1 Chronicle point'],
    'Legendary Outrage': ['Per active Attack: gain 2 Chronicle points'],
    'Vitner Punch': [
        '3 damage',
        '1 Chronicle point and 1 positive status token (discarded): +3 damage'
    ],
    // Mell (batch 20 on #89): Instant, Dark runes out, a defeat in place of a block, a rune bonus.
    'Legendary Diplomatic': ['Instant', 'Up to 2 Dark runes discarded by each hero'],
    'Intimidation II': [
        'Block 3',
        'Or 2 Chronicle points: the only enemy in the combat is defeated, unless a Boss'
    ],
    'Influence': [
        'Gain 1 Chronicle point',
        'Or 1 of your positive status tokens to the discard: 1 positive token of that type to each other hero'
    ],
    'Legendary Gust Strike': [
        '3 damage',
        '+2 damage per Wind rune on its slots (a Wild rune counts)'
    ],
    // Mordhan (batch 22 on #89): effects on another hero, the order of the status track, a feat
    // card back on the deck (the half blue, half red tokens are status tokens of either side).
    'Command II': ['Any 1 hero gains 2 Chronicle points and may reorder their status tokens'],
    'Legendary Brave Song': ['Each Attack of any 1 hero: +3 damage'],
    'Legendary Shuffle': [
        'Any 2 heroes each gain 3 health and may put 1 discarded feat card on top of their feat deck'
    ],
    'Bounce': ['Block 2', '1 Chronicle point: any 1 hero discards their rightmost status token'],
    'Legendary Bounce': [
        'Block 4',
        '1 Chronicle point: any 2 heroes each discard their rightmost status token'
    ],
    // Agnarbork (batch 23 on #89): negative status tokens gained, and effects that need 2 or more
    // of them (red on the card, R p.7).
    'Agnarbork/Selection II': [
        'Gain 1 negative status token of a type you lack',
        'Next Attack: Fast, +1 damage'
    ],
    'Legendary Weakness Strike': ['5 damage', 'With 2 or more negative status tokens: +3 damage'],
    'Legendary Resting Mind': [
        'With 2 or more negative status tokens: gain 3 health',
        '1 Chronicle point: +2 health'
    ],
    'Chamber Dream': [
        'No Blocks this round',
        'Gain 2 Chronicle points per Block in your hand',
        '4 Chronicle points: defeat 1 non-Boss enemy'
    ],
    // Hjalmar (batch 24 on #89): the Dark runes of the Miss track, a rune off it, the Instant
    // keyword, a stop of the draw.
    'Inner Force II': [
        'Gain 2 Chronicle points',
        'If 3 or more Dark runes on your Miss track: +1 Chronicle point'
    ],
    'Legendary Reaction': [
        'Block 4',
        '1 Chronicle point: if 3 or more Dark runes on your Miss track, 5 damage'
    ],
    'Preparation': [
        'Instant',
        '1 rune off your Miss track, discarded',
        'If it is Earth or Wind: gain 1 health'
    ],
    'Interruptive Strike II': ['Fast · 5 damage', 'Instant', 'Your rune draw stops'],
    // Waldkarl (batch 25 on #89): a second use of the next Attack, a condition on the enemies
    // attacked this round, a paid damage to the other enemies, a free repeat at low health.
    'Double Hit': ['Next Attack this round: use it twice'],
    'Legendary Double Hit': [
        'Next Attack this round: use it twice',
        '1 Chronicle point: next Attack this round +2 damage'
    ],
    'Blood Thirst II': [
        'Gain 2 Chronicle points',
        'If you attacked 2 or more enemies this round: gain 1 positive attack token'
    ],
    'Swirl Strike II': [
        '3 damage',
        '2 Chronicle points: 2 damage to each other enemy of the combat'
    ],
    'Legendary Multi Block': ['Block 3', 'At 7 health or fewer after the Block: use again'],
    // Yrvvi (batch 26 on #89): the Rot token is named in the Lost Stories rules (LS p.3).
    'Rotting Gains II': [
        'Gain 3 Chronicle points and 1 Rot token',
        'If not active at resolution: lose 1 health per Rot token'
    ],
    'Legendary Corruptive Strike': [
        '4 damage',
        'If 3 Rot tokens or fewer, 1 Chronicle point: +5 damage and gain 1 Rot token'
    ],
    'Wipe Strike': ['3 damage', '1 Chronicle point: discard 1 Rot token'],
    // Valvoja (batch 27 on #89): foretell, a draw for every hero and a health loss, in lines only.
    'Legendary Mire': ['Block 3', '1 Chronicle point: Instant, foretell 2 Enemy Attack cards'],
    'Legendary Foresee': [
        'Instant',
        'Each hero can draw 4 runes, place any of them, discard the others'
    ],
    // Alteric (batch 29 on #89): Chronicle point payments, a bonus for discarded tokens and token
    // gifts to other heroes, in lines only.
    'Legendary Knowledge': [
        'Gain 3 Chronicle points',
        '1 Chronicle point: any 1 hero gains 2 health',
        '1 Chronicle point: any 1 hero discards 1 negative status token',
        '2 Chronicle points: any 1 hero discards 1 positive defense token'
    ],
    'Heat Song II': [
        '3 damage',
        '+1 damage for each negative status token the heroes discarded this round'
    ],
    'Legendary Awaken': [
        'Any 2 heroes gain 1 positive attack token each',
        'Each of them can lose 1 health to gain 2 tokens instead'
    ],
    'Glass Wall': ['Block 1', 'Gain 1 negative defense token: +3 block'],
    // Dorvid (batch 30 on #89): Chronicle points lost for health, a card back on the enemy attack
    // deck and a cancel of the enemy attack.
    'Vitner Transfer II': [
        'Any 1 hero can gain 1 positive Chronicle status token or 1 positive attack token',
        'That hero can lose up to 3 Chronicle points: gain 1 health for each point lost'
    ],
    'Legendary Enemy Charm': [
        'Put the last discarded enemy attack card on top of the enemy attack deck again',
        '1 Chronicle point: the next enemy attack deals 3 less damage'
    ],
    'Defensive Swap': [
        'Any 1 hero trades 1 positive status token for 2 Chronicle points',
        'Or any 1 hero gains 1 positive defense token'
    ],
    'Legendary Hold': ['Block 4', '1 Chronicle point: the enemy attack does nothing instead'],
    // Jharuk (batch 31 on #89): an enemy attack that waits, a token swap and a token gift.
    'Slowdown II': [
        'The attack of any 1 enemy waits until the heroes have resolved their combat',
        'That enemy deals 1 less damage'
    ],
    'Legendary Preemptive Hit': [
        '3 damage',
        '+2 damage for each different positive status token the hero has'
    ],
    'Legendary Frozen Block': [
        'Block 4',
        'If the enemy activated an ability, gain 1 positive defense token'
    ],

    // Morkka (batch 32 on #89): Wild rune conditions and Chronicle point payments, in lines only.
    'Accurate Blow II': [
        '3 damage',
        '+3 damage when you pay 1 Chronicle point or place no Wild rune here'
    ],
    'Legendary Growth': [
        'Gain 3 Chronicle points',
        'Wild rune placed here: 1 extra Chronicle point'
    ],
    // Yollannii (batch 33 on #89): damage for each loss of Chronicle points, token gains and a
    // payout for the tokens pushed off the track, runes moved to another card.
    'True Strike II': [
        'Each loss of Chronicle points this combat deals 3 damage',
        '1 Chronicle point: 1 damage'
    ],
    'Legendary Dispel': [
        'Gain 1 negative and 1 positive Chronicle token',
        'Each token pushed off the track pays 2 Chronicle points'
    ],
    'Dispel': [
        'Gain 1 negative and 1 positive Chronicle token',
        'A token pushed off the track pays 1 Chronicle point'
    ],
    'Legendary Clairvoyance': [
        'Gain 2 Chronicle points',
        '1 Chronicle point: move up to 2 runes from this card to another card'
    ],
    'Bolt': ['2 damage', '1 Chronicle point: move 1 rune from this card to another card'],
    // Vorkal (batch 34 on #89): Hum token gains, an attack that repeats and hits that depend on
    // the Hum tokens, in lines only.
    'Legendary Hum Along': [
        'Gain 2 Hum tokens',
        '2 Chronicle points: gain 2 more Hum tokens',
        'Or any 1 hero loses 1 Chronicle point for the same gain'
    ],
    'Whistle of Strength II': [
        'Any 1 hero activates 1 of their Attack cards a second time',
        'With 4 or more Hum tokens: +4 damage on that attack'
    ],
    'Humming Solo': [
        '2 damage',
        'With 2 or 3 Hum tokens: deal the damage 2 times',
        'With 4 or more Hum tokens: deal the damage 3 times'
    ],
    'Legendary Whistle of Might': [
        'Gain 3 Chronicle points',
        'Feat left unused: lose 2 Hum tokens',
        'Any 1 hero sheds 2 negative status tokens, if you hold 2 or more Hum tokens'
    ],
    // Ymir (batch 35 on #89): a heal with a token removal, a foretell with Chronicle points, a paid
    // Fast and Chronicle points for the free slots of the status track.
    'Natural Vitner': [
        'Gain 2 health',
        'Pay 2 Chronicle points: remove 1 status token, whatever its side'
    ],
    'Hawk Sight II': [
        'Foretell 2 Enemy Attack cards',
        'Gain 2 Chronicle points per card that shows an ability trigger'
    ],
    'Legendary Feline Swiftness': [
        '7 damage',
        '2 Chronicle points: Fast, only while you have no status token'
    ],
    'Legendary Heighten Senses': [
        '1 Chronicle point per free slot on your status track',
        'No status token: +3 Chronicle points'
    ],
    // Didre (batch 37 on #89): a paid doubling, a damage or block choice, a token as the other
    // option and a bonus for the next Attack.
    'Blunt Strike II': ['4 damage', '2 Chronicle points: extra damage counts twice'],
    'Honor II': ['Pick one: 3 more damage, or 3 more block'],
    'Legendary Embattle': ['4 damage', 'Or gain 1 positive attack token instead of the damage'],
    'Legendary Chain Hit': ['Block 4', "The hero's following Attack gets 3 more damage"],
    // Johrus (batch 36 on #89): a card of two types, status tokens and a health trade.
    'Demonic Flare II': ['3 damage or Block 3'],
    'Legendary Demonic Dance': [
        'Fast · 6 damage',
        'Afterwards, each negative status token of the hero takes effect'
    ],
    'Legendary Punitive Flame': [
        'Each hero can lose 1 health to gain 1 positive attack token',
        '2 Chronicle points: gain 2 positive defense tokens'
    ],
    'Wrath II': [
        'Each enemy loses health equal to its attack value',
        'Set the health of the hero to 5'
    ],
    // Lagertha (batch 38 on #89): Companion lines, a paid ready, a conditional Fast.
    'Legendary Restoration': [
        'Refresh',
        '2 Chronicle points: ready 1 Companion again',
        'Or 5 Chronicle points: ready 2 Companions again'
    ],
    'Inquisition II': [
        'Foretell 1 Enemy Attack card',
        'Companion used this round: foretell 3 instead'
    ],
    'Legendary Relief': ['4 damage', 'Companion used this round: Fast, with 3 extra damage'],
    'Companionship II': [
        'Gain 2 Chronicle points',
        'Turn a Companion as used, with no effect: +4 Chronicle points'
    ],
    // Njord (batch 39 on #89): a boost of 3 card types, tokens for heroes, a heal and a discard.
    'Complete Aid II': [
        'Boost 1 Attack (2 more damage), 1 Block (2 more block) and 1 Skill (2 more health)'
    ],
    'Legendary Grace': [
        'Give 1 positive Chronicle token to each of 2 heroes',
        'Pay 2 Chronicle points: gain 1 more positive Chronicle token yourself'
    ],
    // Njord and Yrvvi both have a Cleanse: the key names the hero.
    'Njord/Cleanse II': [
        'Heal any 1 hero by 2',
        'Give any 1 hero 2 Chronicle points',
        'Each hero discards the first status token of their track, either side'
    ],
    'Foresight Aid II': [
        'Fast · 3 damage',
        'Pay 2 Chronicle points to make 1 Attack of a hero of your choice Fast'
    ],
    // Omenspeaker (batch 40 on #89): guesses on a drawn rune or on the Enemy Attack modifier.
    'Improvised Sonata II': [
        '3 damage',
        'Pick a rune type, then draw 1 rune and put it back: a hit adds 3 damage'
    ],
    'Legendary Fear Song': [
        'Block 3',
        'Predict the Enemy Attack modifier (-2 to 2) before it shows: a hit adds 3 block'
    ],
    'Legendary Enthrall': [
        'Give any 1 hero a positive health token and a positive Chronicle token',
        '2 Chronicle points: give any 1 hero another positive health token and positive Chronicle token'
    ],
    // Luriele (batch 41 on #89): discard lines, a paid block.
    'Iteration II': [
        'Discard a feat card, or take one from the discard pile instead',
        'A Skill discarded this way: 1 extra discard, +1 health'
    ],
    'Legendary Ease': ['Gain 3 Chronicle points', 'Discard bonus: gain 2 Chronicle points'],
    'Lead Up': [
        'Doubles the discard bonus of the next feat you discard, if it has one',
        'Discard bonus: gain 1 Chronicle point'
    ],
    'Legendary Grand Defense': ['Block 4', '1 Chronicle point: +4 block'],
    // Warrior (batches 2 and 3).
    'Legendary Crush': ['6 damage', '1 Chronicle point: +2 damage'],
    'Defense II': ['Block 3', 'If all damage is blocked: gain 1 Chronicle point and 1 health'],
    // Ranger (batches 1 and 3).
    'Dodge II': ['Block 3', '2 Chronicle points: use again'],
    'Legendary Quick Shot': [
        'Fast · 5 damage',
        '1 Chronicle point: split the damage between enemies'
    ],
    // Bard (batch 5).
    'Battle Chant': ['Block 2', '2 Chronicle points: cancel an enemy ability'],
    'Strike II': ['4 damage', 'Any hero discards 1 negative status token'],
    // Einar (batch 42 on #89): a paid defeat as the other option of an Attack, damage dealt back
    // to attackers, a paid token.
    'Opportunity Hit II': [
        'Gain 2 Chronicle points',
        'Enemy ability used: that enemy takes 2 damage'
    ],
    'Legendary Weak Spot': [
        '5 damage',
        'Or pay 2 Chronicle points to defeat an enemy that is not a Boss and has lost any health'
    ],
    'Reflection': ['Each attack on this hero hurts the attacker for 1'],
    'Legendary Reflection': ['Each attack on any hero hurts the attacker for 2'],
    'Strategic Block II': ['Block 3', 'Spend 1 Chronicle point for 1 positive attack token'],
    // Hjordis (batch 44 on #89): foretold enemy attack cards, a Chronicle gain, a paid foretell.
    'Wild Senses II': ['Foretell 1 Enemy Attack card', 'Ability trigger shown: gain 2 health'],
    'Legendary Razor Strike': ['5 damage', 'Gain 2 Chronicle points'],
    'Analytical Block': ['Block 2', '1 Chronicle point: foretell 1 Enemy Attack card'],
    // Nanna (batch 45 on #89): a health cost for a damage bonus, a paid damage bonus, status tokens
    // given, a paid swap of tokens.
    'Burden II': ['Costs 1 health: Attacks +2 damage'],
    'Legendary Thirst Strike': [
        '5 damage',
        'Pay 1 Chronicle point: +5 damage after a health loss this round'
    ],
    'Legendary Teeming': [
        'Gain 2 Chronicle points',
        'Gain 2 positive attack tokens and 1 negative health token'
    ],
    'Close Strike': [
        '2 damage',
        'Pay 1 Chronicle point: trade 1 negative status token for 1 positive health token'
    ],
    // Ulf (batch 46 on #89): a choice between two uses of the guards, a Fast attack for an exhausted
    // guard, paid tokens, a revival.
    'Supply II': [
        '+2 Chronicle points and a guard refreshed',
        'Or exhaust a guard: +1 Chronicle point'
    ],
    'Combined Speed': ['3 damage', 'Exhaust a guard: this attack is Fast'],
    'Legendary Synchronized Swap': [
        'Block 4',
        'Pay 1 Chronicle point and exhaust a guard: 1 positive attack token',
        'Or pay 2 Chronicle points and exhaust both guards: 2 positive attack tokens'
    ],
    'Leadership': [
        'Gain 1 positive Chronicle token',
        'Pay 1 Chronicle point: a fallen guard comes back',
        'Pay 1 Chronicle point: a guard is refreshed'
    ],
    // Rogue (batches 9 and 10).
    'Great Strike II': ['5 damage', '1 Chronicle point, or free if exhausted: +2 damage'],
    'Legendary Jump': ['Block 4', 'If all damage is blocked: next Attack +4 damage'],
    // Dimwalker (batch 12).
    'Healing Flood II': ['Any 1 hero gains 3 health'],
    'Soul Shatter': ['3 damage', '2 Chronicle points: gain 2 health'],
    // Vitner Weaver (batch 14).
    'Mud Wall II': [
        'Block 2',
        '1 Chronicle point: +1 block, the first Item costs 1 Chronicle point less'
    ],
    'Legendary Vitner Blast': [
        '6 damage',
        'If a Skill was activated: +1 damage, gain 3 Chronicle points'
    ],
    // Ultimate cards (batches 1, 9 and 12): both options.
    'Ultimate Uppercut': [
        '1 Chronicle point per Fire rune',
        'Or 2 Chronicle points, or 3 Fire runes: exhaust, defeat 1 non-Boss enemy'
    ],
    'Ultimate Charged Block': [
        '1 Chronicle point per Earth rune',
        'Or 2 Chronicle points, or 3 Earth runes: Block 5, gain 1 positive defense token'
    ],
    'Ultimate Discharge': [
        '1 Chronicle point per Water rune',
        'Or 2 Chronicle points, or 3 Water runes: any 1 hero discards up to 3 status tokens, 3 damage per token'
    ],
    // Demon Hunter class (batch 36 on #89): a health cost on a Block, an Ultimate by health lost.
    // Snorri's Bloodlust above is another feat; these names are unique to the Demon Hunter.
    'Combustion II': ['Block 5', 'Lose 1 health'],
    'Ultimate Hunting': [
        '1 Chronicle point per Fire rune',
        'Or 2 Chronicle points, or 3 Earth runes: damage = the health you have lost, +1'
    ],
    // Sentinel class (batch 41 on #89): discard effects, a paid discard, an Ultimate on Wind runes.
    'Thrust II': ['3 damage', 'Discard bonus: 4 damage, 8 if it was active'],
    'Legendary Steadiness': ['Block 4', 'Spend 1 Chronicle point to discard a feat'],
    'Ultimate Skillset': [
        'Gain 2 Chronicle points',
        'Spend 2 Chronicle points, or put 3 Wind runes on it: every drawn feat applies its discard bonus'
    ],
    // Warlord class (batch 47 on #89): guard effects, a soak, Ultimates with guard options.
    'Legendary Combined Hit': ['4 damage', '+3 damage for an exhausted guard'],
    'Safeguard II': ['Block 2', 'A guard soaks up the damage the block leaves'],
    'Ultimate Combo': [
        'Gain 1 positive attack token',
        'One rune type throughout the attack: refresh a guard',
        'One exhausted guard: 3 damage; both exhausted: 3 damage two times instead'
    ],
    'Ultimate Preparation': [
        'Both guards return to refreshed',
        'An exhausted guard gives 2 Chronicle points or 2 health; both give both'
    ],
    // Warlock class (batch 49 on #89): Hex verbs of the Hexes panel, Ultimates with a paid option.
    'Immolation': ['2 damage', 'Consume 1 Hex: +3 damage'],
    'Legendary Immolation': ['4 damage', 'Consume 1 Hex: +5 damage'],
    'Blood Spawn II': ['Lose 1 health', 'Forecast 1 Hex, then cast 1'],
    'Legendary Blood Spawn': ['Lose 1 health', 'Forecast 2 Hexes, then cast 1'],
    'Ultimate Mutation': [
        'Cast 1 Hex',
        'Spend 2 Chronicle points, or put 3 Water runes on it: up to 3 of your Hexes go back to the pool for random ones'
    ],
    'Ultimate Battlecry': [
        'Cast 1 Hex',
        'Spend 2 Chronicle points, or put 3 Fire runes on it: each Hex can be used 2 times'
    ]
}

describe('feat effect lines', () => {
    it.each(Object.entries(SAMPLE))('shows the effects of %s as on the card', (name, lines) => {
        expect(linesOf(name)).toEqual(lines)
    })

    it('gives every card of the catalog at least 1 effect line, and never "Varies"', () => {
        const cards = allCards()
        expect(cards.length).toBeGreaterThan(100)
        for (const card of cards) {
            const lines = describeValues(card.values)
            expect(lines.length, card.name).toBeGreaterThan(0)
            for (const line of lines) expect(line).not.toMatch(/varies/i)
            expect(card.values).not.toHaveProperty('varies')
        }
    })

    it('keeps the numbers of a card for later work, also when they belong to a choice', () => {
        const ultimate = allCards().find((card) => card.name === 'Ultimate Charged Shot')
        expect(ultimate?.values).toMatchObject({ damage: 6, fast: true, inChoice: true })
        expect(allCards().find((card) => card.name === 'Hand of Death')?.values).toMatchObject({
            damage: 3
        })
    })
})
