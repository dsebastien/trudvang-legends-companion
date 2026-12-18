import {
    useContext,
    useEffect,
    useRef,
    useState,
    type KeyboardEvent,
    type SubmitEvent
} from 'react'
import {
    HEALTH_TRACK_TOP,
    healthOf,
    isDefeated,
    isValidMaxHealth,
    MAX_CHRONICLE_POINTS,
    maxHealthOf
} from '../domain/health'
import { hasHumTokens, MAX_HUM_TOKENS } from '../domain/hum-tokens'
import { SHEIK_STANCES, hasSheikStance } from '../domain/sheik-stance'
import { MAX_THORNROOT_TOKENS } from '../domain/thornroot-tokens'
import { hasRotTokens, MAX_ROT_TOKENS, rotPool } from '../domain/rot-tokens'
import { AppContext } from '../store/app-context'
import type { CampaignCharacter } from '../types'
import ChoiceChips from './choice-chips'
import Counter from './track-counter'

type Props = {
    campaignId: string
    character: CampaignCharacter
    /**
     * True while the setup card shows: it asks for the max health, so this panel has no button
     * for it. Without the card, the max health is known and the panel offers to change it.
     */
    setupShown?: boolean
    /**
     * Set when the Thorn Beast is in play: the Thornroot tokens row shows, with the tokens left
     * in the box (12 minus those the party holds). Null: no row.
     */
    thornroot?: { left: number } | null
    /**
     * Which rows show. "all": the whole panel. "vitals": health and Chronicle points, which move
     * up in resolution. "class": the rows of the class (Hum, Sheik stance, Rot, Thornroot), which
     * stay in place.
     */
    rows?: 'all' | 'vitals' | 'class'
}

/**
 * The health and the Chronicle points of one hero, as the Health and Chronicles track holds them,
 * the Hum tokens of Vorkal (DW p.4) and the Sheik stance of Dora (LS p.3).
 */
const HealthPanel = ({
    campaignId,
    character,
    setupShown = false,
    thornroot = null,
    rows = 'all'
}: Props) => {
    const vitals = rows !== 'class'
    const classRows = rows !== 'vitals'
    const [, dispatch] = useContext(AppContext)
    const ids = { campaignId, characterId: character.id }
    const max = maxHealthOf(character)
    const health = healthOf(character)
    const defeated = isDefeated(character)
    // The form of the max health: open or closed, and the value typed.
    const [editing, setEditing] = useState(false)
    const [typed, setTyped] = useState('')
    const input = useRef<HTMLInputElement>(null)
    const toggle = useRef<HTMLButtonElement>(null)
    const loseHealth = useRef<HTMLButtonElement>(null)
    // The element to focus after the next render: the form opens or closes, or the hero is back.
    const focusNext = useRef<'input' | 'toggle' | 'lose' | null>(null)

    useEffect(() => {
        const next = focusNext.current
        if (!next) return
        focusNext.current = null
        const targets = { input, toggle, lose: loseHealth }
        targets[next].current?.focus()
    })

    const openForm = () => {
        setTyped(String(max))
        setEditing(true)
        focusNext.current = 'input'
    }

    const closeForm = () => {
        setEditing(false)
        focusNext.current = 'toggle'
    }

    const onFormKey = (event: KeyboardEvent<HTMLFormElement>) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        closeForm()
    }

    const saveMax = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        const value = Number(typed)
        if (!isValidMaxHealth(value)) return
        dispatch({ type: 'character/max-health', ...ids, maxHealth: value })
        closeForm()
    }

    const hasClassRows =
        hasHumTokens(character) ||
        hasSheikStance(character) ||
        hasRotTokens(character) ||
        thornroot !== null
    if (!vitals && !hasClassRows) return null

    return (
        <section
            className={`hero-tracks ${defeated ? 'is-defeated' : ''}`}
            aria-label={vitals ? 'Health and Chronicle points' : 'Class tracks'}
        >
            {vitals && (
                <>
                    <div className='hero-track' role='group' aria-label='Health'>
                        <span className='section-kicker'>Health</span>
                        {max !== null && health !== null ? (
                            <Counter
                                value={health}
                                top={max}
                                noGain={defeated}
                                minusRef={loseHealth}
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
                                        focusNext.current = 'lose'
                                    }}
                                >
                                    Back in the game
                                </button>
                            </>
                        )}
                        {!editing && !setupShown && max !== null && (
                            <button
                                ref={toggle}
                                type='button'
                                className='button button-small button-quiet'
                                onClick={openForm}
                            >
                                Change max health
                            </button>
                        )}
                        {editing && (
                            <form
                                className='max-health-form'
                                onSubmit={saveMax}
                                onKeyDown={onFormKey}
                            >
                                <label className='max-health-field'>
                                    <span>Max health</span>
                                    <input
                                        ref={input}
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
                                <button
                                    type='submit'
                                    className='button button-primary button-small'
                                >
                                    Save max health
                                </button>
                                <button
                                    type='button'
                                    className='button button-quiet button-small'
                                    onClick={closeForm}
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
                </>
            )}
            {classRows && hasHumTokens(character) && (
                <div className='hero-track' role='group' aria-label='Hum tokens'>
                    <span className='section-kicker'>Hum tokens</span>
                    <Counter
                        value={character.humTokens}
                        top={MAX_HUM_TOKENS}
                        unit='Hum token'
                        onChange={(delta) => {
                            dispatch({ type: 'character/hum-tokens', ...ids, delta })
                        }}
                    />
                </div>
            )}
            {classRows && hasSheikStance(character) && (
                <div className='hero-track'>
                    <span className='section-kicker' id={`sheik-stance-${character.id}`}>
                        Sheik stance
                    </span>
                    <ChoiceChips
                        labelledBy={`sheik-stance-${character.id}`}
                        name={`sheik-stance-${character.id}`}
                        options={SHEIK_STANCES.map((stance) => ({ value: stance, label: stance }))}
                        value={character.sheikStance}
                        onChange={(stance) => {
                            dispatch({ type: 'character/sheik-stance', ...ids, stance })
                        }}
                    />
                </div>
            )}
            {classRows && hasRotTokens(character) && (
                <div className='hero-track' role='group' aria-label='Rot tokens'>
                    <span className='section-kicker'>Rot tokens</span>
                    <Counter
                        value={character.rotTokens}
                        top={MAX_ROT_TOKENS}
                        unit='Rot token'
                        onChange={(delta) => {
                            dispatch({ type: 'character/rot-tokens', ...ids, delta })
                        }}
                    />
                    <span className='track-pool'>Pool: {rotPool(character.rotTokens)}</span>
                </div>
            )}
            {classRows && thornroot && (
                <div className='hero-track' role='group' aria-label='Thornroot tokens'>
                    <span className='section-kicker'>Thornroot tokens</span>
                    <Counter
                        value={character.thornrootTokens}
                        top={MAX_THORNROOT_TOKENS}
                        noGain={thornroot.left <= 0}
                        unit='Thornroot token'
                        onChange={(delta) => {
                            dispatch({ type: 'character/thornroot-tokens', ...ids, delta })
                        }}
                    />
                    <span className='track-pool'>
                        {thornroot.left > 0
                            ? `The party can take ${String(thornroot.left)} more`
                            : 'The party holds all 12'}
                    </span>
                </div>
            )}
        </section>
    )
}

export default HealthPanel
