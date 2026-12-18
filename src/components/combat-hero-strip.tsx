import { useContext } from 'react'
import { healthOf, isDefeated, MAX_CHRONICLE_POINTS, maxHealthOf } from '../domain/health'
import { AppContext } from '../store/app-context'
import type { CampaignCharacter } from '../types'
import { statusText } from './status-text'
import Counter from './track-counter'

type Props = {
    campaignId: string
    character: CampaignCharacter
}

/**
 * The hero strip at the top of the combat panel: health and Chronicle points with their − and +
 * buttons, and the status tokens of the hero as read-only chips. It dispatches the same actions as
 * the Health and Chronicle panel and the Statuses panel, which stay on the hero board: there is no
 * second source of truth, and each change is an undo step of its own.
 */
const CombatHeroStrip = ({ campaignId, character }: Props) => {
    const [, dispatch] = useContext(AppContext)
    const ids = { campaignId, characterId: character.id }
    const max = maxHealthOf(character)
    const health = healthOf(character)
    const defeated = isDefeated(character)
    return (
        <section
            className={`combat-strip ${defeated ? 'is-defeated' : ''}`}
            aria-label='Hero strip'
        >
            <div className='combat-strip-track' role='group' aria-label='Health in the strip'>
                <span className='section-kicker'>Health</span>
                {max !== null && health !== null ? (
                    <Counter
                        value={health}
                        top={max}
                        noGain={defeated}
                        unit='health'
                        owner='the strip'
                        onChange={(delta) => {
                            dispatch({ type: 'character/health', ...ids, delta })
                        }}
                    />
                ) : (
                    <span className='track-unset'>Max health not set</span>
                )}
            </div>
            <div
                className='combat-strip-track'
                role='group'
                aria-label='Chronicle points in the strip'
            >
                <span className='section-kicker'>Chronicle</span>
                <Counter
                    value={character.chroniclePoints}
                    top={MAX_CHRONICLE_POINTS}
                    unit='Chronicle point'
                    owner='the strip'
                    onChange={(delta) => {
                        dispatch({ type: 'character/chronicle', ...ids, delta })
                    }}
                />
            </div>
            {character.statuses.length > 0 && (
                <ul className='combat-strip-statuses' aria-label='Status tokens in play'>
                    {character.statuses.map((token, index) => (
                        <li key={index} className={`status-token is-${token.side}`}>
                            {statusText(token)}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

export default CombatHeroStrip
