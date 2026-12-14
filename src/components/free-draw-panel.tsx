import { useId, useState } from 'react'
import { canFreeDraw, runeCounts } from '../domain/bag'
import type { BagState } from '../types'
import ChoiceChips from './choice-chips'
import RenderDraw from './render-draw'

/** The numbers of runes that card effects ask for most, one tap each. */
const QUICK_COUNTS = [1, 2, 3, 5, 7] as const

type Props = {
    bag: BagState
    /** The number of runes the next free draw takes: 1 or more, up to the runes in the bag. */
    count: number
    /** Asks for another number of runes: the board keeps it within 1 and the runes in the bag. */
    onCount: (count: number) => void
    onDraw: () => void
    /** Puts one rune of the table back in the bag. */
    onReturn: (index: number) => void
    onReturnAll: () => void
}

/** A free draw for a card effect: any number of runes, with no 7-rune limit, then back. */
const FreeDrawPanel = ({ bag, count, onCount, onDraw, onReturn, onReturnAll }: Props) => {
    // The text of the number field while the player types it: it may be empty for a moment.
    // Null: the field shows the number of runes. Leaving the field shows the kept number again.
    const [typed, setTyped] = useState<string | null>(null)
    const left = bag.inBag.length
    const quickId = useId()

    return (
        <section className='rune-panel drawn-panel free-draw-panel' aria-label='Free draw'>
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>For a card effect</span>
                    <h2>Free draw</h2>
                </div>
                <span className='panel-count'>{bag.drawn.length} on the table</span>
            </div>
            <div className='free-draw-actions'>
                <div className='target-stepper' role='group' aria-label='Runes to draw'>
                    <button
                        type='button'
                        aria-label='Fewer runes'
                        disabled={count <= 1}
                        onClick={() => {
                            onCount(count - 1)
                        }}
                    >
                        −
                    </button>
                    <input
                        type='number'
                        className='free-draw-count'
                        aria-label='Number of runes to draw'
                        inputMode='numeric'
                        min={1}
                        max={Math.max(1, left)}
                        step={1}
                        value={typed ?? count}
                        onChange={(event) => {
                            setTyped(event.target.value)
                            const wanted = event.target.valueAsNumber
                            // An empty field keeps the last number: the next digit gives the new one.
                            if (Number.isFinite(wanted) && wanted >= 1) onCount(wanted)
                        }}
                        onBlur={() => {
                            setTyped(null)
                        }}
                    />
                    <button
                        type='button'
                        aria-label='More runes'
                        disabled={count >= left}
                        onClick={() => {
                            onCount(count + 1)
                        }}
                    >
                        +
                    </button>
                </div>
                <div className='free-draw-quick'>
                    <span id={quickId} className='visually-hidden'>
                        Quick count
                    </span>
                    <ChoiceChips
                        labelledBy={quickId}
                        name={`${quickId}-count`}
                        options={QUICK_COUNTS.map((quick) => ({
                            value: String(quick),
                            label: String(quick),
                            disabled: quick > left
                        }))}
                        value={String(count)}
                        onChange={(value) => {
                            setTyped(null)
                            onCount(Number(value))
                        }}
                    />
                </div>
                <button
                    type='button'
                    className='button button-primary'
                    disabled={!canFreeDraw(bag, count)}
                    onClick={onDraw}
                    title='Shortcut: F'
                >
                    <span aria-hidden='true'>✦</span> Draw {count}
                </button>
                <button
                    type='button'
                    className='button button-quiet'
                    disabled={bag.drawn.length === 0}
                    onClick={onReturnAll}
                    title='Shortcut: R'
                >
                    Put all back
                </button>
            </div>
            {bag.drawn.length === 0 ? (
                <div className='empty-runes'>
                    <span className='empty-runes-mark' aria-hidden='true'>
                        ✧
                    </span>
                    <p>No rune on the table</p>
                    <span>When a card tells you to draw runes, pick how many and draw</span>
                </div>
            ) : (
                <>
                    <RenderDraw runes={bag.drawn} onReturn={onReturn} />
                    <p className='free-draw-sum'>
                        {runeCounts(bag.drawn)
                            .map((rune) => `${rune.count} ${rune.type}`)
                            .join(' · ')}
                    </p>
                    <p className='edit-hint'>Tap a rune to put it back in the bag.</p>
                </>
            )}
        </section>
    )
}

export default FreeDrawPanel
