import bard from '../assets/classes/bard.svg'
import dimwalker from '../assets/classes/dimwalker.svg'
import ranger from '../assets/classes/ranger.svg'
import rogue from '../assets/classes/rogue.svg'
import vitnerWeaver from '../assets/classes/vitner-weaver.svg'
import warrior from '../assets/classes/warrior.svg'
import { classOf } from '../domain/progress'
import type { CampaignCharacter } from '../types'

/**
 * The official icons of the core classes (rulebook, p. 8). The expansion classes (Warlord,
 * Warlock, Sentinel, and the Demon Hunter of the Darkwoods rules, TRD004, p. 4) have no icon.
 */
const ICONS: Partial<Record<string, string>> = {
    'Bard': bard,
    'Dimwalker': dimwalker,
    'Ranger': ranger,
    'Rogue': rogue,
    'Vitner Weaver': vitnerWeaver,
    'Warrior': warrior
}

/** Decorative: the image has no text, as the class name shows beside it. */
type Props = { heroClass: string | null; size?: number | undefined; decorative?: boolean }

/** The icon of a class, named "Warrior class". Nothing for a hero with no class or no icon. */
const ClassIcon = ({ heroClass, size = 20, decorative = false }: Props) => {
    const src = heroClass ? ICONS[heroClass] : undefined
    if (!heroClass || !src) return null
    const label = `${heroClass} class`
    return (
        <img
            className='class-icon'
            width={size}
            height={size}
            src={src}
            alt={decorative ? '' : label}
            title={decorative ? undefined : label}
        />
    )
}

/** The class icon of a hero: the class the players chose, else the one of the catalog. */
export const HeroClassIcon = ({
    character,
    size
}: {
    character: CampaignCharacter
    size?: number
}) => <ClassIcon heroClass={classOf(character.progress, character.template)} size={size} />

export default ClassIcon
