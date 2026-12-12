import bard from '../assets/classes/bard.svg'
import dimwalker from '../assets/classes/dimwalker.svg'
import ranger from '../assets/classes/ranger.svg'
import rogue from '../assets/classes/rogue.svg'
import vitnerWeaver from '../assets/classes/vitner-weaver.svg'
import warrior from '../assets/classes/warrior.svg'

/**
 * The official icons of the core classes (rulebook, p. 8). The expansion classes have no icon in
 * an official source at hand, so they show none.
 */
const ICONS: Partial<Record<string, string>> = {
    'Bard': bard,
    'Dimwalker': dimwalker,
    'Ranger': ranger,
    'Rogue': rogue,
    'Vitner Weaver': vitnerWeaver,
    'Warrior': warrior
}

type Props = { heroClass: string | null; size?: number }

/** The icon of a class, named "Warrior class". Nothing for a hero with no class or no icon. */
const ClassIcon = ({ heroClass, size = 20 }: Props) => {
    const src = heroClass ? ICONS[heroClass] : undefined
    if (!heroClass || !src) return null
    const label = `${heroClass} class`
    return (
        <img
            className='class-icon'
            width={size}
            height={size}
            src={src}
            alt={label}
            title={label}
        />
    )
}

export default ClassIcon
