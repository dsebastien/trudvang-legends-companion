import { useContext, useState, type ReactNode } from 'react'
import type { RuneType } from '../enums'
import { runeOrder } from '../k'
import { countOf } from '../domain/bag'
import { MAX_RUNES_OF_A_TYPE } from '../domain/bag-contents'
import { HEALTH_TRACK_TOP } from '../domain/health'
import { runeTotal, setupDraft } from '../domain/hero-setup'
import { AppContext } from '../store/app-context'
import type { CampaignCharacter } from '../types'
import DisplayedRune from './displayed-rune'

type Props = {
    campaignId: string
    character: CampaignCharacter
    /** Set in a combat or a test: the runes on the table belong to it, so Save waits. */
    lockedBy?: 'combat' | 'test' | undefined
}

const LOCK_HINTS = {
    combat: 'End the combat first: the runes on the table belong to it.',
    test: 'End the test first: the runes on the table belong to it.'
} as const

type StepperProps = {
    label: string
    /** The words of the buttons: "One less Dark rune", "One more Dark rune". */
    unit: string
    value: number
    min: number
    max: number
    onChange: (value: number) => void
    children?: ReactNode
    /** A stepper on a row of its own. */
    wide?: boolean
}

/** A minus button, the value and a plus button, each at least 44 px high. */
const Stepper = ({ label, unit, value, min, max, onChange, children, wide }: StepperProps) => (
    <div className={`hero-setup-stepper ${wide ? 'is-wide' : ''}`} role='group' aria-label={label}>
        <button
            type='button'
            className='rune-adjust-button hero-setup-control'
            aria-label={`One less ${unit}`}
            disabled={value <= min}
            onClick={() => {
                onChange(value - 1)
            }}
        >
            <span aria-hidden='true'>−</span>
        </button>
        <span className='hero-setup-value'>
            {children}
            <strong>{value}</strong>
        </span>
        <button
            type='button'
            className='rune-adjust-button hero-setup-control'
            aria-label={`One more ${unit}`}
            disabled={value >= max}
            onClick={() => {
                onChange(value + 1)
            }}
        >
            <span aria-hidden='true'>+</span>
        </button>
    </div>
)

/**
 * The setup card of a hero with no starting runes or no max health: the players copy the hero
 * card, and Save sets the starting runes and the max health as one undo step.
 */
const HeroSetup = ({ campaignId, character, lockedBy }: Props) => {
    const [, dispatch] = useContext(AppContext)
    const [draft, setDraft] = useState(() => setupDraft(character))
    const total = runeTotal(draft.runes)

    const setRune = (type: RuneType, count: number) => {
        setDraft((current) => ({
            ...current,
            runes: current.runes.map((rune) => (rune.type === type ? { ...rune, count } : rune))
        }))
    }

    const save = () => {
        dispatch({
            type: 'character/setup',
            campaignId,
            characterId: character.id,
            runes: draft.runes,
            maxHealth: draft.maxHealth
        })
    }

    return (
        <section className='rune-panel hero-setup' aria-label='Hero setup'>
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Hero card</span>
                    <h2>Set up {character.name}</h2>
                </div>
            </div>
            <p className='edit-hint'>
                Copy the starting runes and the max health from the hero card.
            </p>
            <div className='hero-setup-grid'>
                {runeOrder.map((type) => (
                    <Stepper
                        key={type}
                        label={`Starting ${type} runes`}
                        unit={`${type} rune`}
                        value={countOf(draft.runes, type)}
                        min={0}
                        max={MAX_RUNES_OF_A_TYPE}
                        onChange={(count) => {
                            setRune(type, count)
                        }}
                    >
                        <DisplayedRune type={type} size={28} />
                    </Stepper>
                ))}
                <Stepper
                    label='Max health'
                    unit='max health'
                    value={draft.maxHealth}
                    min={1}
                    max={HEALTH_TRACK_TOP}
                    wide
                    onChange={(maxHealth) => {
                        setDraft((current) => ({ ...current, maxHealth }))
                    }}
                >
                    <span className='hero-setup-label'>Max health</span>
                </Stepper>
            </div>
            {lockedBy && <p className='edit-hint'>{LOCK_HINTS[lockedBy]}</p>}
            <div className='hero-setup-footer'>
                <strong className='hero-setup-total'>
                    {total} {total === 1 ? 'rune' : 'runes'}
                </strong>
                <button
                    type='button'
                    className='button button-primary hero-setup-control'
                    disabled={total === 0 || lockedBy !== undefined}
                    onClick={save}
                >
                    Save
                </button>
            </div>
        </section>
    )
}

export default HeroSetup
