import type { AttackCardKind, AttackDeck, AttackDeckMode, EnemyKind } from '../types'

export type AttackCard = {
    kind: AttackCardKind
    /** The attack modifier. Null for the Miss, which has none. */
    modifier: number | null
    /** The ability trigger of the card: 1 (left slot), 2 (right slot), or none. */
    ability: 1 | 2 | null
    copies: number
    /** The card sends every discarded card back to the deck, which is shuffled (R p.17). */
    reshuffle: boolean
    label: string
}

/** The 9 kinds of card of the 12-card deck, in the order of the table of the rulebook (R p.17). */
export const ATTACK_CARDS: readonly AttackCard[] = [
    {
        kind: 'minus2Ability2',
        modifier: -2,
        ability: 2,
        copies: 1,
        reshuffle: false,
        label: '−2, Ability 2'
    },
    {
        kind: 'minus1Ability1',
        modifier: -1,
        ability: 1,
        copies: 1,
        reshuffle: false,
        label: '−1, Ability 1'
    },
    {
        kind: 'minus1Ability2',
        modifier: -1,
        ability: 2,
        copies: 1,
        reshuffle: false,
        label: '−1, Ability 2'
    },
    {
        kind: 'zeroAbility1',
        modifier: 0,
        ability: 1,
        copies: 2,
        reshuffle: false,
        label: '+0, Ability 1'
    },
    { kind: 'zero', modifier: 0, ability: null, copies: 2, reshuffle: false, label: '+0' },
    { kind: 'plus1', modifier: 1, ability: null, copies: 2, reshuffle: false, label: '+1' },
    { kind: 'plus2', modifier: 2, ability: null, copies: 1, reshuffle: false, label: '+2' },
    {
        kind: 'plus3',
        modifier: 3,
        ability: null,
        copies: 1,
        reshuffle: true,
        label: '+3, reshuffle'
    },
    {
        kind: 'miss',
        modifier: null,
        ability: null,
        copies: 1,
        reshuffle: true,
        label: 'Miss, reshuffle'
    }
]

const cardOf = (kind: AttackCardKind): AttackCard => {
    const card = ATTACK_CARDS.find((item) => item.kind === kind)
    if (!card) throw new Error(`Unknown attack card: ${kind}`)
    return card
}

export const ATTACK_DECK_MODES: readonly AttackDeckMode[] = ['record', 'draw']

export const isAttackCardKind = (value: unknown): value is AttackCardKind =>
    typeof value === 'string' && ATTACK_CARDS.some((card) => card.kind === value)

export const fullAttackDeck = (mode: AttackDeckMode = 'record'): AttackDeck => ({
    mode,
    revealed: [],
    reshuffledBy: null
})

/** The cards left of each kind: the full deck minus the cards revealed since the last shuffle. */
export const cardsLeft = (deck: AttackDeck): Record<AttackCardKind, number> => {
    const left = Object.fromEntries(ATTACK_CARDS.map((card) => [card.kind, card.copies])) as Record<
        AttackCardKind,
        number
    >
    for (const kind of deck.revealed) left[kind] = Math.max(0, left[kind] - 1)
    return left
}

/** True when the revealed cards fit the deck: no kind revealed more often than it has copies. */
export const isValidReveal = (revealed: AttackCardKind[]): boolean => {
    const counts = new Map<AttackCardKind, number>()
    for (const kind of revealed) counts.set(kind, (counts.get(kind) ?? 0) + 1)
    // A reshuffle card is never in the discard pile: it sends the pile back to the deck.
    return (
        revealed.every((kind) => !cardOf(kind).reshuffle) &&
        ATTACK_CARDS.every((card) => (counts.get(card.kind) ?? 0) <= card.copies)
    )
}

export const isFullAttackDeck = (deck: AttackDeck): boolean => deck.revealed.length === 0

/** True when nothing was revealed since the last shuffle and no reshuffle note shows. */
export const isUntouchedAttackDeck = (deck: AttackDeck): boolean =>
    deck.revealed.length === 0 && deck.reshuffledBy === null

export const canReveal = (deck: AttackDeck, kind: AttackCardKind): boolean =>
    cardsLeft(deck)[kind] > 0

/**
 * Reveals one card. A card of a kind with none left changes nothing. A +3 or a Miss shuffles every
 * discarded card and itself back into the deck (R p.17): the deck is full and remembers the card.
 */
export const revealAttackCard = (deck: AttackDeck, kind: AttackCardKind): AttackDeck => {
    if (!canReveal(deck, kind)) return deck
    if (cardOf(kind).reshuffle) return { mode: deck.mode, revealed: [], reshuffledBy: kind }
    return { ...deck, revealed: [...deck.revealed, kind], reshuffledBy: null }
}

/** A full deck again, with the same way to know the cards. */
export const shuffleAttackDeck = (deck: AttackDeck): AttackDeck => fullAttackDeck(deck.mode)

/** The kind of a card drawn at random among the cards left. `random` returns [0, 1). */
export const drawAttackCard = (
    deck: AttackDeck,
    random: () => number = Math.random
): AttackCardKind | null => {
    const left = cardsLeft(deck)
    const total = ATTACK_CARDS.reduce((sum, card) => sum + left[card.kind], 0)
    if (total === 0) return null
    let position = Math.min(total - 1, Math.floor(random() * total))
    for (const card of ATTACK_CARDS) {
        if (position < left[card.kind]) return card.kind
        position -= left[card.kind]
    }
    return null
}

export type AttackOdds = {
    /** The cards left in the deck. */
    total: number
    /** The cards left for each modifier, from -2 to +3. The Miss has no modifier. */
    modifiers: { modifier: number; count: number }[]
    miss: number
    ability1: number
    ability2: number
    /** The +3 and the Miss left: the next card shuffles the deck. */
    reshuffle: number
    /** The average modifier of the next card, the Miss left out. Null when only the Miss is left. */
    expected: number | null
}

/** The cards left that match each outcome of the next card. The chance is `count / total`. */
export const attackOdds = (deck: AttackDeck): AttackOdds => {
    const left = cardsLeft(deck)
    const counts = new Map<number, number>()
    let total = 0
    let miss = 0
    let ability1 = 0
    let ability2 = 0
    let reshuffle = 0
    let sum = 0
    let withModifier = 0
    for (const card of ATTACK_CARDS) {
        const count = left[card.kind]
        total += count
        if (card.ability === 1) ability1 += count
        if (card.ability === 2) ability2 += count
        if (card.reshuffle) reshuffle += count
        if (card.modifier === null) {
            miss += count
            continue
        }
        counts.set(card.modifier, (counts.get(card.modifier) ?? 0) + count)
        sum += card.modifier * count
        withModifier += count
    }
    const modifiers = [...counts.entries()]
        .sort(([a], [b]) => a - b)
        .map(([modifier, count]) => ({ modifier, count }))
    return {
        total,
        modifiers,
        miss,
        ability1,
        ability2,
        reshuffle,
        expected: withModifier === 0 ? null : sum / withModifier
    }
}

export const attackCardLabel = (kind: AttackCardKind): string => cardOf(kind).label

/** "25%": the chance of `count` cards out of `total`, rounded to a whole percent. */
export const percentOf = (count: number, total: number): string =>
    total === 0 ? '0%' : `${String(Math.round((count / total) * 100))}%`

/** "+0.3", "−0.2" or "0": an average modifier with one decimal. */
export const signedAverage = (value: number): string => {
    const rounded = Math.round(value * 10) / 10
    if (rounded === 0) return '0'
    return rounded > 0 ? `+${rounded.toFixed(1)}` : `−${Math.abs(rounded).toFixed(1)}`
}

/**
 * The odds of the next card for the enemy attack form, one part per outcome: "Miss 8%", "on a hit,
 * expected +0.3", "Ability 1 25%", "Ability 2 17%". Only the abilities that the enemy kind has show.
 */
export const nextCardOdds = (
    deck: AttackDeck,
    kind: Pick<EnemyKind, 'ability1' | 'ability2'>
): string[] => {
    const odds = attackOdds(deck)
    return [
        `Miss ${percentOf(odds.miss, odds.total)}`,
        // The expected modifier leaves the Miss out: it is the average over the hits.
        ...(odds.expected === null ? [] : [`on a hit, expected ${signedAverage(odds.expected)}`]),
        ...(kind.ability1 ? [`Ability 1 ${percentOf(odds.ability1, odds.total)}`] : []),
        ...(kind.ability2 ? [`Ability 2 ${percentOf(odds.ability2, odds.total)}`] : [])
    ]
}
