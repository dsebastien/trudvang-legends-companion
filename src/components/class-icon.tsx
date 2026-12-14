import bard from '../assets/classes/bard.svg'
import demonHunter from '../assets/classes/demon-hunter.svg'
import dimwalker from '../assets/classes/dimwalker.svg'
import ranger from '../assets/classes/ranger.svg'
import rogue from '../assets/classes/rogue.svg'
import sentinel from '../assets/classes/sentinel.svg'
import vitnerWeaver from '../assets/classes/vitner-weaver.svg'
import warlock from '../assets/classes/warlock.svg'
import warlord from '../assets/classes/warlord.svg'
import warrior from '../assets/classes/warrior.svg'
import { classOf } from '../domain/progress'
import type { CampaignCharacter } from '../types'

/**
 * The official icons of the classes: the core classes from the rulebook (p. 8), the Warlock and
 * the Sentinel from the Westmark rules (TRD002, p. 5), the Warlord from the Wildland rules
 * (TRD003, p. 4) and the Demon Hunter from the Darkwoods rules (TRD004, p. 4).
 */
const ICONS: Partial<Record<string, string>> = {
    'Bard': bard,
    'Demon Hunter': demonHunter,
    'Dimwalker': dimwalker,
    'Ranger': ranger,
    'Rogue': rogue,
    'Sentinel': sentinel,
    'Vitner Weaver': vitnerWeaver,
    'Warlock': warlock,
    'Warlord': warlord,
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
