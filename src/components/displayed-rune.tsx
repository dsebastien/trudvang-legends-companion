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

type Props = { type: RuneType; size?: number }

const DisplayedRune = ({ type, size = 143 }: Props) => {
    const label = `${type.toLowerCase()} rune`
    return (
        <img
            className='rune-image'
            width={size}
            height={size}
            src={images[type]}
            alt={label}
            title={label}
        />
    )
}

export default DisplayedRune
