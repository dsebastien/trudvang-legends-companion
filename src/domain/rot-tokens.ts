import { CharacterName } from '../enums'
import type { CampaignCharacter } from '../types'

/** The Rot tokens of Lost Stories: 4 in all, so Yrvvi holds 4 at most (LS p.3). */
export const MAX_ROT_TOKENS = 4

type RotHero = Pick<CampaignCharacter, 'template' | 'rotTokens'>

/** Only Yrvvi of the roster gains and discards Rot tokens (LS p.3). */
export const hasRotTokens = (hero: Pick<CampaignCharacter, 'template'>): boolean =>
    hero.template === CharacterName.Yrvvi

/** The Rot tokens left in the pool next to the hero dashboard: 4 minus the tokens on her card. */
export const rotPool = (rotTokens: number): number => MAX_ROT_TOKENS - rotTokens

/**
 * A gain (1) or a discard (-1) of a Rot token, from 0 to 4 (LS p.3). With no token left in the
 * pool a gain does nothing. The same hero at a limit, or for a hero who is not Yrvvi.
 */
export const changeRotTokens = <T extends RotHero>(hero: T, delta: 1 | -1): T => {
    if (!hasRotTokens(hero)) return hero
    const next = Math.min(Math.max(hero.rotTokens + delta, 0), MAX_ROT_TOKENS)
    return next === hero.rotTokens ? hero : { ...hero, rotTokens: next }
}

/** The Rot tokens go back to the pool at the end of the adventure (the setup puts all 4 there). */
export const clearRotTokens = <T extends RotHero>(hero: T): T =>
    hero.rotTokens === 0 ? hero : { ...hero, rotTokens: 0 }
