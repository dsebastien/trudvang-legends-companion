import type { CampaignCharacter, HexInPlay, Hexes } from '../types'
import { DRAW_SIZE, type Rng } from './bag'
import { classOf } from './progress'

/** The class whose heroes keep a Hexes card (WM p.5). */
const HEXES_CLASS = 'Warlock'

/** What a Hex does (WM p.5): the kind of its icon. */
export type HexKind = 'rune' | 'feat' | 'fast-damage' | 'damage' | 'health' | 'block'

/** One of the 12 Hex tokens: its kind and its value. */
export type HexToken = { kind: HexKind; value: number }

/**
 * The 12 Hex tokens (WM p.5), counted from the box of the owner. A token is its index in this list:
 * 0 is the rune Hex, 1 the feat Hex, 2 the Fast damage Hex, 3 and 4 the damage 1 Hexes, and so on.
 */
export const HEX_TOKENS: readonly HexToken[] = [
    { kind: 'rune', value: 1 },
    { kind: 'feat', value: 1 },
    { kind: 'fast-damage', value: 1 },
    { kind: 'damage', value: 1 },
    { kind: 'damage', value: 1 },
    { kind: 'damage', value: 2 },
    { kind: 'health', value: 1 },
    { kind: 'health', value: 1 },
    { kind: 'health', value: 2 },
    { kind: 'block', value: 1 },
    { kind: 'block', value: 1 },
    { kind: 'block', value: 2 }
]

/** The Hexes of the Warlock: 12 at most (WM p.5). */
export const HEX_COUNT = HEX_TOKENS.length

type HexHero = Pick<CampaignCharacter, 'template' | 'progress' | 'hexes'>

/** The Hexes of a new hero: all 12 in the pool, face down, none revealed (WM p.5). */
export const newHexes = (): Hexes => ({
    first: [],
    second: [],
    revealed: [],
    bonusRunes: 0,
    battlecry: false
})

/**
 * A hero of the Warlock class has the Hexes card (WM p.5). Other classes keep the Hexes, hidden.
 */
export const hasHexes = (hero: Pick<CampaignCharacter, 'template' | 'progress'>): boolean =>
    classOf(hero.progress, hero.template) === HEXES_CLASS

/** The words for a token: "Damage 2", "Fast damage 1", "Rune +1", "Feat +1". */
export const hexName = (token: number): string => {
    const hex = HEX_TOKENS[token]
    if (!hex) return 'Hex'
    switch (hex.kind) {
        case 'rune':
            return `Rune +${String(hex.value)}`
        case 'feat':
            return `Feat +${String(hex.value)}`
        case 'fast-damage':
            return `Fast damage ${String(hex.value)}`
        case 'damage':
            return `Damage ${String(hex.value)}`
        case 'health':
            return `Health ${String(hex.value)}`
        case 'block':
            return `Block ${String(hex.value)}`
    }
}

/** What the Hex does, in a few words (WM p.5). */
export const hexEffect = (token: number): string => {
    const hex = HEX_TOKENS[token]
    if (!hex) return ''
    const value = String(hex.value)
    switch (hex.kind) {
        case 'rune':
            return '1 more rune in the next planning draw'
        case 'feat':
            return '1 more feat card in planning: use Draw 1 more feat'
        case 'fast-damage':
            return `${value} damage when the Fast Attacks resolve`
        case 'damage':
            return `${value} damage when the Attacks resolve`
        case 'health':
            return `${value} health in resolution`
        case 'block':
            return `${value} block when the Blocks resolve`
    }
}

/** The step of a round where a Hex works (WM p.5): the rune and feat Hexes in planning, the rest in resolution. */
export const hexStep = (token: number): 'planning' | 'resolution' => {
    const kind = HEX_TOKENS[token]?.kind
    return kind === 'rune' || kind === 'feat' ? 'planning' : 'resolution'
}

/**
 * True when the Hex may be used in this step of the combat: `phase` is the phase of the combat of
 * the Warlock (planning means still drawing, before Start resolution), or null out of a combat.
 */
export const canUseHexIn = (
    token: number,
    phase: 'planning' | 'waiting' | 'ready' | 'resolution' | null
): boolean => phase === hexStep(token)

/** The words that say why a Hex cannot be used now: empty when it can. */
export const hexLock = (
    token: number,
    phase: 'planning' | 'waiting' | 'ready' | 'resolution' | null
): string =>
    canUseHexIn(token, phase)
        ? ''
        : hexStep(token) === 'planning'
          ? 'Works in planning only: needs a combat in planning, before you stop drawing.'
          : 'Works in resolution only: needs a combat after Start resolution.'

/** The tokens of the pool: every token that is not on the card, in token order. */
export const poolOf = (hexes: Hexes): number[] => {
    const onCard = new Set([...hexes.first, ...hexes.second].map((hex) => hex.token))
    return HEX_TOKENS.map((_, token) => token).filter((token) => !onCard.has(token))
}

/** The tokens of the pool that are face down and not revealed. */
export const hiddenPool = (hexes: Hexes): number[] =>
    poolOf(hexes).filter((token) => !hexes.revealed.includes(token))

/** The tokens of the pool revealed by a forecast: a cast may pick them. */
export const revealedPool = (hexes: Hexes): number[] =>
    poolOf(hexes).filter((token) => hexes.revealed.includes(token))

/** The Hexes on the card: both columns. */
export const hexesOnCard = (hexes: Hexes): number => hexes.first.length + hexes.second.length

/**
 * The words of a kind for the odds, with its tokens counted: "Damage 1" with 2 tokens. Tokens with
 * the same words are one line.
 */
export type HexOdds = { name: string; count: number; chance: number }

/** The chance of each kind for one Hex taken at random from the pool (revealed Hexes included). */
export const castOdds = (hexes: Hexes): HexOdds[] => {
    const pool = poolOf(hexes)
    const counts = new Map<string, number>()
    for (const token of pool) counts.set(hexName(token), (counts.get(hexName(token)) ?? 0) + 1)
    return [...counts].map(([name, count]) => ({ name, count, chance: count / pool.length }))
}

/**
 * Takes up to `amount` tokens out of `candidates` at random. The random source stays outside the
 * reducer.
 */
export const pickHexes = (
    candidates: readonly number[],
    amount: number,
    rng: Rng = Math.random
): number[] => {
    const left = [...candidates]
    const picked: number[] = []
    const count = Math.max(0, Math.min(amount, left.length))
    for (let i = 0; i < count; i++) {
        const index = Math.min(left.length - 1, Math.floor(rng() * left.length))
        const [token] = left.splice(index, 1)
        if (token !== undefined) picked.push(token)
    }
    return picked
}

const unique = (tokens: readonly number[]): boolean => new Set(tokens).size === tokens.length

const without = (list: HexInPlay[], tokens: readonly number[]): HexInPlay[] =>
    list.filter((hex) => !tokens.includes(hex.token))

/**
 * A cast: the tokens go from the pool, face up, to the first column. Same hero when one is not in
 * the pool.
 */
export const castHexes = <T extends HexHero>(hero: T, tokens: readonly number[]): T => {
    if (!hasHexes(hero) || tokens.length === 0 || !unique(tokens)) return hero
    const pool = poolOf(hero.hexes)
    if (!tokens.every((token) => pool.includes(token))) return hero
    const first = [...hero.hexes.first, ...tokens.map((token) => ({ token, used: false }))]
    const revealed = hero.hexes.revealed.filter((token) => !tokens.includes(token))
    return { ...hero, hexes: { ...hero.hexes, first, revealed } }
}

/**
 * Consume: Hexes of the card go back to the pool, face down. Same hero when one is not on the
 * card.
 */
export const consumeHexes = <T extends HexHero>(hero: T, tokens: readonly number[]): T => {
    if (!hasHexes(hero) || tokens.length === 0 || !unique(tokens)) return hero
    const onCard = [...hero.hexes.first, ...hero.hexes.second].map((hex) => hex.token)
    if (!tokens.every((token) => onCard.includes(token))) return hero
    return {
        ...hero,
        hexes: {
            ...hero.hexes,
            first: without(hero.hexes.first, tokens),
            second: without(hero.hexes.second, tokens)
        }
    }
}

/**
 * Forecast: face-down Hexes of the pool are revealed. Same hero when one is not hidden in the
 * pool.
 */
export const forecastHexes = <T extends HexHero>(hero: T, tokens: readonly number[]): T => {
    if (!hasHexes(hero) || tokens.length === 0 || !unique(tokens)) return hero
    const hidden = hiddenPool(hero.hexes)
    if (!tokens.every((token) => hidden.includes(token))) return hero
    return { ...hero, hexes: { ...hero.hexes, revealed: [...hero.hexes.revealed, ...tokens] } }
}

/** Strengthen: Hexes of the second column move back to the first, as they are. */
export const strengthenHexes = <T extends HexHero>(hero: T, tokens: readonly number[]): T => {
    if (!hasHexes(hero) || tokens.length === 0 || !unique(tokens)) return hero
    const moved = hero.hexes.second.filter((hex) => tokens.includes(hex.token))
    if (moved.length !== tokens.length) return hero
    return {
        ...hero,
        hexes: {
            ...hero.hexes,
            first: [...hero.hexes.first, ...moved],
            second: without(hero.hexes.second, tokens)
        }
    }
}

/** How many times the Hex worked since it was last face up: 0, 1 or 2 (with the Battlecry toggle). */
export const usesOf = (hex: HexInPlay): number => hex.uses ?? (hex.used ? 1 : 0)

/** How many times a Hex works in a round: once, twice while the Battlecry toggle is on. */
export const usesAllowed = (hexes: Pick<Hexes, 'battlecry'>): number => (hexes.battlecry ? 2 : 1)

/** A Hex on the card: the count of uses is kept only when the face does not say it (down: 1, up: 0). */
const inPlay = (token: number, used: boolean, uses: number): HexInPlay =>
    uses === (used ? 1 : 0) ? { token, used } : { token, used, uses }

/** True when the Hex can still work: face up, or used fewer times than the toggle allows. */
export const canUseHex = (hexes: Hexes, hex: HexInPlay): boolean => usesOf(hex) < usesAllowed(hexes)

/**
 * A Hex works once per round, twice while the Battlecry toggle is on: Use counts the use, and flips
 * the Hex face down at its last one. Each use of a rune Hex adds 1 rune to the next planning draw.
 * Same hero when the Hex is not on the card or has no use left.
 */
export const useHex = <T extends HexHero>(hero: T, token: number): T => {
    if (!hasHexes(hero)) return hero
    const allowed = usesAllowed(hero.hexes)
    const mark = (list: HexInPlay[]): HexInPlay[] | null => {
        const hex = list.find((item) => item.token === token)
        if (!hex || usesOf(hex) >= allowed) return null
        const uses = usesOf(hex) + 1
        return list.map((item) => (item === hex ? inPlay(hex.token, uses >= allowed, uses) : item))
    }
    const first = mark(hero.hexes.first)
    const second = first ? null : mark(hero.hexes.second)
    if (!first && !second) return hero
    const bonus = HEX_TOKENS[token]?.kind === 'rune' ? hero.hexes.bonusRunes + 1 : 0
    return {
        ...hero,
        hexes: {
            ...hero.hexes,
            first: first ?? hero.hexes.first,
            second: second ?? hero.hexes.second,
            bonusRunes: bonus > 0 ? bonus : hero.hexes.bonusRunes
        }
    }
}

/**
 * The Battlecry toggle: the players tap it after they pay for the card at the table; the app
 * checks nothing. Turning it off turns face down the Hexes that worked once. Same hero when the
 * toggle already has this value, or for a hero without Hexes.
 */
export const setBattlecry = <T extends HexHero>(hero: T, on: boolean): T => {
    if (!hasHexes(hero) || hero.hexes.battlecry === on) return hero
    const allowed = on ? 2 : 1
    const face = (list: HexInPlay[]): HexInPlay[] =>
        list.map((hex) => inPlay(hex.token, usesOf(hex) >= allowed, usesOf(hex)))
    return {
        ...hero,
        hexes: {
            ...hero.hexes,
            first: face(hero.hexes.first),
            second: face(hero.hexes.second),
            battlecry: on
        }
    }
}

/**
 * End round: the second column goes back to the pool face down, then the first column moves to the
 * second and its used Hexes turn face up again (WM p.5). A rune the next planning draw was to gain
 * is lost with the round, and the Battlecry toggle goes off.
 */
export const endHexRound = <T extends HexHero>(hero: T): T => {
    if (!hasHexes(hero)) return hero
    const { first, second, bonusRunes, battlecry } = hero.hexes
    if (first.length === 0 && second.length === 0 && bonusRunes === 0 && !battlecry) return hero
    return {
        ...hero,
        hexes: {
            ...hero.hexes,
            first: [],
            second: first.map((hex) => ({ token: hex.token, used: false })),
            bonusRunes: 0,
            battlecry: false
        }
    }
}

/** True when End round changes something. */
export const canEndHexRound = (hero: HexHero): boolean => endHexRound(hero) !== hero

/** The runes of the next planning draw: 3, and 1 more for each rune Hex used (WM p.5). */
export const drawSizeOf = (hero: HexHero): number =>
    DRAW_SIZE + (hasHexes(hero) ? hero.hexes.bonusRunes : 0)

/** A planning draw spends the runes the Hexes added. */
export const spendBonusRunes = <T extends Pick<CampaignCharacter, 'hexes'>>(hero: T): T =>
    hero.hexes.bonusRunes === 0 ? hero : { ...hero, hexes: { ...hero.hexes, bonusRunes: 0 } }

/**
 * "End adventure" puts every Hex back in the pool, face down, hidden Hexes too. The rules do not
 * say: this is the reading of the owner.
 */
export const restoreHexes = <T extends Pick<CampaignCharacter, 'hexes'>>(hero: T): T => {
    const { first, second, revealed, bonusRunes, battlecry } = hero.hexes
    return first.length + second.length + revealed.length + bonusRunes === 0 && !battlecry
        ? hero
        : { ...hero, hexes: newHexes() }
}

/** True when "End adventure" has work on the Hexes. */
export const canRestoreHexes = (hero: Pick<CampaignCharacter, 'hexes'>): boolean =>
    restoreHexes(hero) !== hero
