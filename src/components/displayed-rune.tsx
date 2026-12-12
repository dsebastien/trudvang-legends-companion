import dark from '../assets/dark.png'
import earth from '../assets/earth.png'
import fire from '../assets/fire.png'
import water from '../assets/water.png'
import wind from '../assets/wind.png'
import wild from '../assets/wild.png'
import { RuneType } from '../enums'

const images: Record<RuneType, string> = {
    [RuneType.Dark]: dark,
    [RuneType.Earth]: earth,
    [RuneType.Fire]: fire,
    [RuneType.Water]: water,
    [RuneType.Wind]: wind,
    [RuneType.Wild]: wild
}

/** Decorative: the image has no text, as an element around it carries the label. */
type Props = { type: RuneType; size?: number; decorative?: boolean }

const DisplayedRune = ({ type, size = 143, decorative = false }: Props) => {
    const label = `${type.toLowerCase()} rune`
    return (
        <img
            className='rune-image'
            width={size}
            height={size}
            src={images[type]}
            alt={decorative ? '' : label}
            title={decorative ? undefined : label}
        />
    )
}

export default DisplayedRune
