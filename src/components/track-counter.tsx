import type { Ref } from 'react'

type CounterProps = {
    value: number
    top: number
    /** True when a gain is not possible below the top: a defeated hero gains no health. */
    noGain?: boolean
    /** The minus button, for the focus after Back in the game. */
    minusRef?: Ref<HTMLButtonElement>
    /** The words of the buttons: "Lose 1 health", "Gain 1 health". */
    unit: string
    /** What the track belongs to, after the unit: "Lose 1 health of guard 1". */
    owner?: string | undefined
    onChange: (delta: 1 | -1) => void
}

/** A minus button, the value as "7 / 9", and a plus button. Each button stops at its limit. */
const Counter = ({ value, top, noGain = false, minusRef, unit, owner, onChange }: CounterProps) => {
    const what = owner ? `${unit} of ${owner}` : unit
    return (
        <div className='track-counter'>
            <button
                ref={minusRef}
                type='button'
                className='rune-adjust-button'
                aria-label={`Lose 1 ${what}`}
                disabled={value <= 0}
                onClick={() => {
                    onChange(-1)
                }}
            >
                <span aria-hidden='true'>−</span>
            </button>
            <strong className='track-value' aria-live='polite'>
                {value} / {top}
            </strong>
            <button
                type='button'
                className='rune-adjust-button'
                aria-label={`Gain 1 ${what}`}
                disabled={noGain || value >= top}
                onClick={() => {
                    onChange(1)
                }}
            >
                <span aria-hidden='true'>+</span>
            </button>
        </div>
    )
}

export default Counter
