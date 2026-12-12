import type { Rune } from '../types'
import DisplayedRune from './displayed-rune'

type Props = { rune: Rune; size?: number }

const RuneCount = ({ rune, size = 25 }: Props) => {
    return (
        <div className='rune-count'>
            <DisplayedRune type={rune.type} size={size} />
            <span className='rune-count-value'>{rune.count}</span>
        </div>
    )
}

export default RuneCount
