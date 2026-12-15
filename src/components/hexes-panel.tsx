import { useContext, useEffect, useRef, useState } from 'react'
import {
    canEndHexRound,
    canUseHex,
    canUseHexIn,
    castOdds,
    drawSizeOf,
    hasHexes,
    hexEffect,
    hexLock,
    hexName,
    hexesOnCard,
    hiddenPool,
    pickHexes,
    poolOf,
    revealedPool,
    usesAllowed,
    usesOf
} from '../domain/hexes'
import { formatPercent } from '../domain/odds'
import { AppContext } from '../store/app-context'
import type { CombatPhase } from '../domain/combat'
import type { CampaignCharacter, HexInPlay } from '../types'
import Stepper from './stepper'

type Props = {
    campaignId: string
    character: CampaignCharacter
    /** The phase of the combat of the Warlock, or null out of a combat: it gates the Use buttons. */
    phase: CombatPhase | null
}

type Column = 'first' | 'second'

/**
 * The Hexes card of a Warlock (WM p.5): the pool of Hex tokens, the 2 columns, and the 4 verbs of
 * the feats. The random picks of a cast and of a forecast happen here, outside the reducer. Nothing
 * shows for a hero of another class.
 */
const HexesPanel = ({ campaignId, character, phase }: Props) => {
    const [, dispatch] = useContext(AppContext)
    const [wanted, setWanted] = useState(1)
    const root = useRef<HTMLElement>(null)
    // Where the focus goes after an action: a Hex, a button, or the heading as a fallback. The
    // control that had the focus may be gone or disabled by then.
    const focus = useRef<string | null>(null)
    useEffect(() => {
        const target = focus.current
        if (target === null || !root.current) return
        focus.current = null
        const found = root.current.querySelector<HTMLElement>(`[data-focus="${target}"]`)
        const usable = found && !(found instanceof HTMLButtonElement && found.disabled)
        const heading = root.current.querySelector<HTMLElement>('[data-focus="heading"]')
        ;(usable ? found : heading)?.focus()
    })
    if (!hasHexes(character)) return null
    const { hexes } = character
    const ids = { campaignId, characterId: character.id }
    const pool = poolOf(hexes)
    const hidden = hiddenPool(hexes)
    const revealed = revealedPool(hexes)
    const amount = Math.min(Math.max(wanted, 1), Math.max(pool.length, 1))
    const castCount = Math.min(amount, pool.length)
    const forecastCount = Math.min(amount, hidden.length)
    const odds = castOdds(hexes)

    const renderHex = (hex: HexInPlay, column: Column) => {
        const lock = canUseHexIn(hex.token, phase) ? '' : hexLock(hex.token, phase)
        const allowed = usesAllowed(hexes)
        const uses = usesOf(hex)
        const left = canUseHex(hexes, hex)
        // Out of the toggle the words stay as they were; with it, the uses show: "Used 1 of 2".
        const state = hexes.battlecry
            ? uses === 0
                ? `Face up, used 0 of ${String(allowed)}`
                : `Used ${String(uses)} of ${String(allowed)}${left ? '' : ' (face down)'}`
            : hex.used
              ? 'Used (face down)'
              : 'Face up'
        return (
            <li
                key={hex.token}
                tabIndex={-1}
                data-focus={`hex-${String(hex.token)}`}
                className={`hex-item ${hex.used ? 'is-used' : ''}`}
                aria-label={`${hexName(hex.token)}, ${state.toLowerCase()}`}
            >
                <div className='hex-text'>
                    <strong>{hexName(hex.token)}</strong>
                    <span className='hex-state'>{state}</span>
                    <span className='hex-effect'>{hexEffect(hex.token)}</span>
                    {left && lock && (
                        <span id={`hex-lock-${String(hex.token)}`} className='hex-lock'>
                            {lock}
                        </span>
                    )}
                </div>
                <div className='hex-buttons'>
                    <button
                        type='button'
                        className='button button-quiet button-small'
                        disabled={!left || lock !== ''}
                        aria-describedby={
                            left && lock ? `hex-lock-${String(hex.token)}` : undefined
                        }
                        aria-label={`Use ${hexName(hex.token)}`}
                        onClick={() => {
                            focus.current = `hex-${String(hex.token)}`
                            dispatch({ type: 'hexes/use', ...ids, token: hex.token })
                        }}
                    >
                        Use
                    </button>
                    {column === 'second' && (
                        <button
                            type='button'
                            className='button button-quiet button-small'
                            aria-label={`Strengthen ${hexName(hex.token)}`}
                            onClick={() => {
                                focus.current = `hex-${String(hex.token)}`
                                dispatch({ type: 'hexes/strengthen', ...ids, tokens: [hex.token] })
                            }}
                        >
                            Strengthen
                        </button>
                    )}
                    <button
                        type='button'
                        className='button button-quiet button-small'
                        aria-label={`Consume ${hexName(hex.token)}`}
                        onClick={() => {
                            focus.current = 'heading'
                            dispatch({ type: 'hexes/consume', ...ids, tokens: [hex.token] })
                        }}
                    >
                        Consume
                    </button>
                </div>
            </li>
        )
    }

    const renderColumn = (column: Column, title: string, list: HexInPlay[]) => (
        <div className='hex-column' role='group' aria-label={title}>
            <span className='section-kicker'>{title}</span>
            {list.length === 0 ? (
                <p className='hex-empty'>No Hex</p>
            ) : (
                <ul className='hex-list'>{list.map((hex) => renderHex(hex, column))}</ul>
            )}
        </div>
    )

    return (
        <section ref={root} className='hero-tracks hero-hexes' aria-label='Hexes'>
            <span className='section-kicker hero-hexes-title' tabIndex={-1} data-focus='heading'>
                Hexes
            </span>
            <p className='hex-summary'>
                Pool: {pool.length} Hexes, {revealed.length} revealed. On the card:{' '}
                {hexesOnCard(hexes)}.
            </p>
            <div className='hex-actions' role='group' aria-label='Cast or forecast'>
                <Stepper
                    label='Number of Hexes'
                    unit='Hex'
                    value={amount}
                    min={1}
                    max={Math.max(pool.length, 1)}
                    onChange={setWanted}
                />
                <button
                    type='button'
                    className='button button-primary button-small'
                    disabled={castCount === 0}
                    data-focus='cast'
                    onClick={() => {
                        focus.current = 'cast'
                        dispatch({
                            type: 'hexes/cast',
                            ...ids,
                            tokens: pickHexes(pool, castCount)
                        })
                    }}
                >
                    Cast {castCount} at random
                </button>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    disabled={forecastCount === 0}
                    data-focus='forecast'
                    onClick={() => {
                        focus.current = 'forecast'
                        dispatch({
                            type: 'hexes/forecast',
                            ...ids,
                            tokens: pickHexes(hidden, forecastCount)
                        })
                    }}
                >
                    Forecast {forecastCount}
                </button>
            </div>
            {revealed.length > 0 && (
                <div className='hex-revealed' role='group' aria-label='Revealed Hexes'>
                    <span className='section-kicker'>Revealed in the pool</span>
                    <ul className='hex-list'>
                        {revealed.map((token) => (
                            <li key={token} className='hex-item'>
                                <div className='hex-text'>
                                    <strong>{hexName(token)}</strong>
                                    <span className='hex-effect'>{hexEffect(token)}</span>
                                </div>
                                <div className='hex-buttons'>
                                    <button
                                        type='button'
                                        className='button button-quiet button-small'
                                        aria-label={`Cast ${hexName(token)}`}
                                        onClick={() => {
                                            focus.current = `hex-${String(token)}`
                                            dispatch({
                                                type: 'hexes/cast',
                                                ...ids,
                                                tokens: [token]
                                            })
                                        }}
                                    >
                                        Cast this one
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <label className='check-field hex-battlecry'>
                <input
                    type='checkbox'
                    checked={hexes.battlecry}
                    onChange={(event) => {
                        focus.current = 'battlecry'
                        dispatch({ type: 'hexes/battlecry', ...ids, on: event.target.checked })
                    }}
                    data-focus='battlecry'
                />
                Battlecry: each Hex works twice this round
            </label>
            {renderColumn('first', 'First column', hexes.first)}
            {renderColumn('second', 'Second column', hexes.second)}
            <div className='hex-actions'>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    disabled={!canEndHexRound(character)}
                    data-focus='end-round'
                    title='The second column goes back to the pool, the first moves to the second and turns face up'
                    onClick={() => {
                        focus.current = 'end-round'
                        dispatch({ type: 'hexes/end-round', ...ids })
                    }}
                >
                    End round
                </button>
            </div>
            {hexes.bonusRunes > 0 && (
                <p className='hex-bonus'>
                    A rune Hex is used: the next planning draw takes {String(drawSizeOf(character))}{' '}
                    runes.
                </p>
            )}
            {odds.length > 0 && (
                <div className='hex-odds' role='group' aria-label='Odds of the next cast'>
                    <span className='section-kicker'>Next random cast, one Hex</span>
                    <ul className='hex-odds-list'>
                        {odds.map((odd) => (
                            <li key={odd.name}>
                                {odd.name}: {odd.count} of {pool.length},{' '}
                                <strong>{formatPercent(odd.chance)}</strong>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
    )
}

export default HexesPanel
