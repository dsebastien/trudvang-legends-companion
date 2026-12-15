import { useContext, useState } from 'react'
import {
    castOdds,
    drawSizeOf,
    hasHexes,
    hexEffect,
    hexName,
    hexesOnCard,
    hiddenPool,
    pickHexes,
    poolOf,
    revealedPool
} from '../domain/hexes'
import { formatPercent } from '../domain/odds'
import { AppContext } from '../store/app-context'
import type { CampaignCharacter, HexInPlay } from '../types'
import Stepper from './stepper'

type Props = {
    campaignId: string
    character: CampaignCharacter
}

type Column = 'first' | 'second'

/**
 * The Hexes card of a Warlock (WM p.5): the pool of Hex tokens, the 2 columns, and the 4 verbs of
 * the feats. The random picks of a cast and of a forecast happen here, outside the reducer. Nothing
 * shows for a hero of another class.
 */
const HexesPanel = ({ campaignId, character }: Props) => {
    const [, dispatch] = useContext(AppContext)
    const [wanted, setWanted] = useState(1)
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

    const renderHex = (hex: HexInPlay, column: Column) => (
        <li
            key={hex.token}
            className={`hex-item ${hex.used ? 'is-used' : ''}`}
            aria-label={`${hexName(hex.token)}, ${hex.used ? 'used, face down' : 'face up'}`}
        >
            <div className='hex-text'>
                <strong>{hexName(hex.token)}</strong>
                <span className='hex-state'>{hex.used ? 'Used (face down)' : 'Face up'}</span>
                <span className='hex-effect'>{hexEffect(hex.token)}</span>
            </div>
            <div className='hex-buttons'>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    disabled={hex.used}
                    aria-label={`Use ${hexName(hex.token)}`}
                    onClick={() => {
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
                        dispatch({ type: 'hexes/consume', ...ids, tokens: [hex.token] })
                    }}
                >
                    Consume
                </button>
            </div>
        </li>
    )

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
        <section className='hero-tracks hero-hexes' aria-label='Hexes'>
            <span className='section-kicker hero-hexes-title'>Hexes</span>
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
                    onClick={() => {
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
                    onClick={() => {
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
            {renderColumn('first', 'First column', hexes.first)}
            {renderColumn('second', 'Second column', hexes.second)}
            <div className='hex-actions'>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    disabled={
                        hexes.first.length === 0 &&
                        hexes.second.length === 0 &&
                        hexes.bonusRunes === 0
                    }
                    title='The second column goes back to the pool, the first moves to the second and turns face up'
                    onClick={() => {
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
