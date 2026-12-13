import type { ReactNode } from 'react'
import type { FeatValues, RuneSlot } from '../data/feats'
import type { FeatCardView } from '../domain/feat-deck'
import { describeValues } from '../domain/feat-values'
import { isHeroSlot } from '../domain/progress'
import ClassIcon from './class-icon'
import DisplayedRune from './displayed-rune'

/** A rune slot of a feat card. A dual slot shows both runes in one frame. */
export const RuneSlotIcon = ({ slot }: { slot: RuneSlot }) => {
    const label = slot.join(' or ')
    return (
        <span
            className={`rune-slot${slot.length > 1 ? ' is-dual' : ''}`}
            role='img'
            aria-label={label}
            title={label}
        >
            {slot.map((type) => (
                <DisplayedRune key={type} type={type} size={18} decorative />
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

/** The values of a feat card (damage, block, Fast), or "Varies, see the card". Nothing without numbers. */
export const FeatValuesText = ({ values }: { values: FeatValues | undefined }) => {
    const text = describeValues(values)
    return text ? <span className='feat-values'>{text}</span> : null
}

const LEVEL_MARKS = { I: 'I', II: 'II', Legendary: 'L', Ultimate: 'U' } as const

/**
 * A feat card in hand in a combat: its level, its name, where it comes from, its type and its rune
 * slots. A card with no catalog data shows its name only.
 */
type FeatLineProps = {
    view: FeatCardView
    heroClass: string | null
    /** The rune slots to show instead of the slots of the card, with the runes on them. */
    slots?: ReactNode
    /** A note under the source: the feat is active, or the chance to fill it. */
    note?: ReactNode
}

export const FeatLine = ({ view, heroClass, slots, note }: FeatLineProps) => {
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
                <span className='feat-source'>
                    {!fromHero && view.id !== 'ultimate' && (
                        <ClassIcon heroClass={heroClass} size={12} decorative />
                    )}
                    {source}
                    {view.card && ` · ${view.card.type}`}
                </span>
                <FeatValuesText values={view.card?.values} />
                {note}
            </span>
            {slots ?? (view.card && <RuneSlots slots={view.card.slots} />)}
        </li>
    )
}
