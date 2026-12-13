import { useContext, useState, type SubmitEvent } from 'react'
import {
    HEALTH_TRACK_TOP,
    healthOf,
    isDefeated,
    isValidMaxHealth,
    MAX_CHRONICLE_POINTS,
    maxHealthOf
} from '../domain/health'
import { AppContext } from '../store/app-context'
import type { CampaignCharacter } from '../types'

type Props = {
    campaignId: string
    character: CampaignCharacter
}

type CounterProps = {
    value: number
    top: number
    /** The words of the buttons: "Lose 1 health", "Gain 1 health". */
    unit: string
    onChange: (delta: 1 | -1) => void
}

/** A minus button, the value as "7 / 9", and a plus button. Each button stops at its limit. */
const Counter = ({ value, top, unit, onChange }: CounterProps) => (
    <div className='track-counter'>
        <button
            type='button'
            className='rune-adjust-button'
            aria-label={`Lose 1 ${unit}`}
            disabled={value <= 0}
            onClick={() => {
                onChange(-1)
            }}
        >
            <span aria-hidden='true'>−</span>
        </button>
        <strong className='track-value'>
            {value} / {top}
        </strong>
        <button
            type='button'
            className='rune-adjust-button'
            aria-label={`Gain 1 ${unit}`}
            disabled={value >= top}
            onClick={() => {
                onChange(1)
            }}
        >
            <span aria-hidden='true'>+</span>
        </button>
    </div>
)

/** The health and the Chronicle points of one hero, as the Health and Chronicles track holds them. */
const HealthPanel = ({ campaignId, character }: Props) => {
    const [, dispatch] = useContext(AppContext)
    const ids = { campaignId, characterId: character.id }
    const max = maxHealthOf(character)
    const health = healthOf(character)
    const defeated = isDefeated(character)
    // The form of the max health: open or closed, and the value typed.
    const [editing, setEditing] = useState(false)
    const [typed, setTyped] = useState('')

    const openForm = () => {
        setTyped(max === null ? '' : String(max))
        setEditing(true)
    }

    const saveMax = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        const value = Number(typed)
        if (!isValidMaxHealth(value)) return
        dispatch({ type: 'character/max-health', ...ids, maxHealth: value })
        setEditing(false)
    }

    return (
        <section
            className={`hero-tracks ${defeated ? 'is-defeated' : ''}`}
            aria-label='Health and Chronicle points'
        >
            <div className='hero-track' role='group' aria-label='Health'>
                <span className='section-kicker'>Health</span>
                {max !== null && health !== null ? (
                    <Counter
                        value={health}
                        top={max}
                        unit='health'
                        onChange={(delta) => {
                            dispatch({ type: 'character/health', ...ids, delta })
                        }}
                    />
                ) : (
                    <span className='track-unset'>Max health not set</span>
                )}
                {defeated && (
                    <>
                        <span className='defeated-mark'>Defeated</span>
                        <button
                            type='button'
                            className='button button-secondary button-small'
                            title='At the start of the next round, the hero returns with 6 health'
                            onClick={() => {
                                dispatch({ type: 'character/back-in-game', ...ids })
                            }}
                        >
                            Back in the game
                        </button>
                    </>
                )}
                {!editing && (
                    <button
                        type='button'
                        className={`button button-small ${max === null ? 'button-secondary' : 'button-quiet'}`}
                        onClick={openForm}
                    >
                        {max === null ? 'Set max health' : 'Change max health'}
                    </button>
                )}
                {editing && (
                    <form className='max-health-form' onSubmit={saveMax}>
                        <label className='max-health-field'>
                            <span>Max health</span>
                            <input
                                className='text-input'
                                type='number'
                                inputMode='numeric'
                                min={1}
                                max={HEALTH_TRACK_TOP}
                                step={1}
                                required
                                value={typed}
                                onChange={(event) => {
                                    setTyped(event.target.value)
                                }}
                            />
                        </label>
                        <button type='submit' className='button button-primary button-small'>
                            Save max health
                        </button>
                        <button
                            type='button'
                            className='button button-quiet button-small'
                            onClick={() => {
                                setEditing(false)
                            }}
                        >
                            Cancel
                        </button>
                    </form>
                )}
            </div>
            <div className='hero-track' role='group' aria-label='Chronicle points'>
                <span className='section-kicker'>Chronicle points</span>
                <Counter
                    value={character.chroniclePoints}
                    top={MAX_CHRONICLE_POINTS}
                    unit='Chronicle point'
                    onChange={(delta) => {
                        dispatch({ type: 'character/chronicle', ...ids, delta })
                    }}
                />
            </div>
        </section>
    )
}

export default HealthPanel
