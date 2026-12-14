import { CharacterName } from '../enums'
import type { CampaignCharacter } from '../types'

/** The most Hum tokens Vorkal holds: a gain above 6 is lost (DW p.4). */
export const MAX_HUM_TOKENS = 6

type HumHero = Pick<CampaignCharacter, 'template' | 'humTokens'>

/** Only Vorkal of the roster gains and spends Hum tokens (DW p.4). */
export const hasHumTokens = (hero: Pick<CampaignCharacter, 'template'>): boolean =>
    hero.template === CharacterName.Vorkal

/**
 * A gain (1) or a loss (-1) of a Hum token, from 0 to 6 (DW p.4). The same hero at a limit, or
 * for a hero who is not Vorkal.
 */
export const changeHumTokens = <T extends HumHero>(hero: T, delta: 1 | -1): T => {
    if (!hasHumTokens(hero)) return hero
    const next = Math.min(Math.max(hero.humTokens + delta, 0), MAX_HUM_TOKENS)
    return next === hero.humTokens ? hero : { ...hero, humTokens: next }
}

/** The Hum tokens leave at the end of the adventure: they do not carry over (DW p.4). */
export const clearHumTokens = <T extends HumHero>(hero: T): T =>
    hero.humTokens === 0 ? hero : { ...hero, humTokens: 0 }
