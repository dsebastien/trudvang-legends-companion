import { useContext } from 'react'
import { fallenGuards, GUARD_HEALTH, hasGuards, isFallen, type GuardIndex } from '../domain/guards'
import { AppContext } from '../store/app-context'
import type { CampaignCharacter } from '../types'
import Counter from './track-counter'

type Props = {
    campaignId: string
    character: CampaignCharacter
}

const GUARD_INDEXES: GuardIndex[] = [0, 1]

/**
 * The 2 guards of a Warlord (WL p.4): the health of each, from 0 to 5, and its side. A guard at 0
 * has fallen, on its exhausted side. The players move health from the Warlord to a guard with the
 * buttons: an enemy attack still hits the Warlord. Nothing shows for a hero of another class.
 */
const GuardsPanel = ({ campaignId, character }: Props) => {
    const [, dispatch] = useContext(AppContext)
    if (!hasGuards(character)) return null
    const ids = { campaignId, characterId: character.id }
    const fallen = fallenGuards(character)
    return (
        <section className='hero-tracks hero-guards' aria-label='Guards'>
            <span className='section-kicker hero-guards-title'>Guards</span>
            {GUARD_INDEXES.map((index) => {
                const guard = character.guards[index]
                if (!guard) return null
                const name = `guard ${index + 1}`
                const down = isFallen(guard)
                return (
                    <div
                        key={index}
                        className={`hero-track hero-guard ${down ? 'is-fallen' : ''}`}
                        role='group'
                        aria-label={`Guard ${index + 1}`}
                    >
                        <span className='section-kicker'>Guard {index + 1}</span>
                        <Counter
                            value={guard.health}
                            top={GUARD_HEALTH}
                            unit='health'
                            owner={name}
                            onChange={(delta) => {
                                dispatch({
                                    type: 'character/guard-health',
                                    ...ids,
                                    guard: index,
                                    delta
                                })
                            }}
                        />
                        {down ? (
                            <span className='defeated-mark'>Fallen</span>
                        ) : (
                            <>
                                <strong
                                    className={`guard-state ${guard.exhausted ? 'is-exhausted' : ''}`}
                                >
                                    {guard.exhausted ? 'Exhausted' : 'Refreshed'}
                                </strong>
                                <button
                                    type='button'
                                    className='button button-quiet button-small'
                                    onClick={() => {
                                        dispatch({
                                            type: 'character/guard-toggle',
                                            ...ids,
                                            guard: index
                                        })
                                    }}
                                >
                                    {guard.exhausted ? `Refresh ${name}` : `Exhaust ${name}`}
                                </button>
                            </>
                        )}
                    </div>
                )
            })}
            {fallen > 0 && (
                <p className='guard-hint'>
                    Travel costs 1 Chronicle point per fallen guard ({fallen} now), if{' '}
                    {character.name} has them. Tap it on Chronicle points: the app charges nothing.
                </p>
            )}
        </section>
    )
}

export default GuardsPanel
