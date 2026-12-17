import type { ReactNode } from 'react'
import type { FeatValues, RuneSlot } from '../data/feats'
import type { FeatCardView } from '../domain/feat-deck'
import { describeValues, typeLabel } from '../domain/feat-values'
import { isHeroSlot } from '../domain/progress'
import ClassIcon from './class-icon'
import DisplayedRune from './displayed-rune'

/** A rune slot of a feat card. A dual slot shows both runes in one frame. */
export const RuneSlotIcon = ({ slot, size = 18 }: { slot: RuneSlot; size?: number }) => {
    const label = slot.join(' or ')
    return (
        <span
            className={`rune-slot${slot.length > 1 ? ' is-dual' : ''}`}
            role='img'
            aria-label={label}
            title={label}
        >
            {slot.map((type) => (
                <DisplayedRune key={type} type={type} size={size} decorative />
            ))}
        </span>
    )
}

/** The rune slots of a feat card, from the catalog. */
export const RuneSlots = ({ slots }: { slots: readonly RuneSlot[] }) => (
    <span className='rune-slots'>
        {slots.map((slot, index) => (
            <RuneSlotIcon key={index} slot={slot} />
        ))}
    </span>
)

/** Every effect of a feat card, one line each: the numbers, then the costs, conditions and choices. */
export const FeatValuesText = ({
    values,
    either = false
}: {
    values: FeatValues | undefined
    /** True for a card with 2 types: its damage and its block are alternatives. */
    either?: boolean
}) => {
    const lines = describeValues(values, either)
    if (lines.length === 0) return null
    return (
        <span className='feat-values'>
            {lines.map((line, index) => (
                <span key={index} className='feat-effect'>
                    {line}
                </span>
            ))}
        </span>
    )
}

const LEVEL_MARKS = { I: 'I', II: 'II', Legendary: 'L', Ultimate: 'U' } as const

/**
 * A feat card in hand in a combat: its level, its name, where it comes from, its type and its rune
 * slots. A card with no catalog data shows its name only. A folded card shows its level, its name,
 * its effect lines and its note.
 */
type FeatLineProps = {
    view: FeatCardView
    heroClass: string | null
    /** The rune slots to show instead of the slots of the card, with the runes on them. */
    slots?: ReactNode
    /** A note under the source: the feat is active, or the chance to fill it. */
    note?: ReactNode
    /** A control at the bottom right corner of the card, such as "Discard" on a card in hand. */
    action?: ReactNode
    /** True in resolution: the card shows its name, its note and its effect lines only. */
    folded?: boolean
}

export const FeatLine = ({
    view,
    heroClass,
    slots,
    note,
    action,
    folded = false
}: FeatLineProps) => {
    const fromHero = view.id !== 'ultimate' && isHeroSlot(view.id)
    const source = view.id === 'ultimate' ? 'Ultimate' : fromHero ? 'Hero' : (heroClass ?? 'Class')
    return (
        <li className='feat-item'>
            <span className={`feat-level level-${view.level.toLowerCase()}`}>
                {LEVEL_MARKS[view.level]}
                <span className='visually-hidden'> level</span>
            </span>
            <span className='feat-text'>
                <span className='feat-name'>{view.name}</span>
                {!folded && (
                    <span className='feat-source'>
                        {!fromHero && view.id !== 'ultimate' && (
                            <ClassIcon heroClass={heroClass} size={12} decorative />
                        )}
                        {source}
                        {view.card && ` · ${typeLabel(view.card)}`}
                    </span>
                )}
                <FeatValuesText
                    values={view.card?.values}
                    either={view.card?.alsoType !== undefined}
                />
                {note}
            </span>
            {!folded && (slots ?? (view.card && <RuneSlots slots={view.card.slots} />))}
            {action}
        </li>
    )
}
