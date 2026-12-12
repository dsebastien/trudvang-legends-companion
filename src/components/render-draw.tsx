import type { RuneType } from '../enums'
import DisplayedRune from './displayed-rune'

type Props = {
    runes: RuneType[]
    onReturn?: (index: number) => void
}

const RenderDraw = ({ runes, onReturn }: Props) => (
    <div className='drawn-rune-grid'>
        {runes.map((rune, index) => {
            const className = `drawn-rune-card ${index >= runes.length - 3 ? 'is-recent' : 'is-muted'}`
            return onReturn ? (
                <button
                    key={`drawn_${index}`}
                    type='button'
                    className={`${className} is-button`}
                    onClick={() => {
                        onReturn(index)
                    }}
                    aria-label={`Put the ${rune.toLowerCase()} rune back in the bag`}
                    title='Put back in the bag'
                >
                    <DisplayedRune type={rune} size={50} />
                </button>
            ) : (
                <div key={`drawn_${index}`} className={className}>
                    <DisplayedRune type={rune} size={50} />
                </div>
            )
        })}
    </div>
)

export default RenderDraw
