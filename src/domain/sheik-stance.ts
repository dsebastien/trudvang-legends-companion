import { CharacterName } from '../enums'
import type { CampaignCharacter, SheikStance } from '../types'

/** The 3 stance tokens of Sheik, Dora's companion (LS p.3). */
export const SHEIK_STANCES: readonly SheikStance[] = ['Vulnerable', 'Aggressive', 'Defensive']

/** Each adventure setup stacks Vulnerable on top of the stance tokens (LS p.3). */
export const DEFAULT_SHEIK_STANCE: SheikStance = 'Vulnerable'

type StanceHero = Pick<CampaignCharacter, 'template' | 'sheikStance'>

/** Only Dora of the roster has Sheik and his stance tokens (LS p.3). */
export const hasSheikStance = (hero: Pick<CampaignCharacter, 'template'>): boolean =>
    hero.template === CharacterName.Dora

/** The stance of a saved value: one of the 3 stances of Dora, otherwise Vulnerable. */
export const parseSheikStance = (
    value: unknown,
    template: CampaignCharacter['template']
): SheikStance =>
    hasSheikStance({ template }) && SHEIK_STANCES.includes(value as SheikStance)
        ? (value as SheikStance)
        : DEFAULT_SHEIK_STANCE

/**
 * Sheik takes a stance: exactly 1 is active at all times (LS p.3). The same hero when the stance
 * is already active, or for a hero who is not Dora.
 */
export const changeSheikStance = <T extends StanceHero>(hero: T, stance: SheikStance): T =>
    !hasSheikStance(hero) || hero.sheikStance === stance ? hero : { ...hero, sheikStance: stance }

/** The stance goes back to Vulnerable at the end of the adventure (LS p.3). */
export const resetSheikStance = <T extends StanceHero>(hero: T): T =>
    hero.sheikStance === DEFAULT_SHEIK_STANCE
        ? hero
        : { ...hero, sheikStance: DEFAULT_SHEIK_STANCE }
