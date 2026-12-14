import { useContext, useEffect, useRef, useState } from 'react'
import { abilityLine, enemyViews, heroesInGame } from '../domain/enemies'
import { AppContext } from '../store/app-context'
import type { Campaign } from '../types'
import { EnemyTags } from './enemy-kinds-panel'

/**
 * The enemies that survived a combat, with their damage: they stay in their region and fight in a
 * later combat (R p.27). "Start combat" picks them. A player removes one for an effect that
 * removes it, after a confirmation. The panel shows only when the map holds an enemy.
 */
const EnemiesOnMapPanel = ({ campaign }: { campaign: Campaign }) => {
    const [, dispatch] = useContext(AppContext)
    // The enemy whose removal waits for a confirmation, or null.
    const [confirming, setConfirming] = useState<string | null>(null)
    const heading = useRef<HTMLHeadingElement>(null)
    const confirmButton = useRef<HTMLButtonElement>(null)
    const removeButtons = useRef(new Map<string, HTMLButtonElement>())
    // Where the focus goes after the next render: the confirmation, the Remove button of an enemy
    // whose confirmation closed, or the heading after a removal.
    const focusNext = useRef<'confirm' | { remove: string } | 'heading' | null>(null)
    useEffect(() => {
        const next = focusNext.current
        if (!next) return
        focusNext.current = null
        if (next === 'confirm') confirmButton.current?.focus()
        else if (next === 'heading') heading.current?.focus()
        else removeButtons.current.get(next.remove)?.focus()
    })
    // A Boss on the map has the health of its kind times the heroes in the game (R p.17).
    const views = enemyViews(campaign.enemiesOnMap, campaign.enemyKinds, heroesInGame(campaign))
    if (views.length === 0) return null
    return (
        <section className='rune-panel enemies-on-map' aria-labelledby='enemies-on-map-heading'>
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Whole campaign</span>
                    <h2 id='enemies-on-map-heading' ref={heading} tabIndex={-1}>
                        Enemies still on the map
                    </h2>
                </div>
                <span className='panel-count'>
                    {views.length} {views.length === 1 ? 'enemy' : 'enemies'}
                </span>
            </div>
            <p className='edit-hint'>
                The enemies that survived a combat stay in their region with their damage. Pick them
                in Start combat when the heroes fight them again.
            </p>
            <ul className='manage-list enemy-kind-list'>
                {views.map((view) => {
                    const { enemy, kind, label } = view
                    const nameId = `enemy-on-map-${enemy.id}`
                    const abilities = abilityLine(kind)
                    return (
                        <li
                            key={enemy.id}
                            className='manage-row enemy-kind-row'
                            aria-labelledby={nameId}
                        >
                            <div className='enemy-info'>
                                <span className='enemy-heading'>
                                    <span id={nameId} className='enemy-name'>
                                        {label}
                                    </span>
                                    <EnemyTags kind={kind} />
                                </span>
                                <span className='enemy-stats'>
                                    Health {view.healthLeft}/{view.maxHealth} · Attack {kind.attack}{' '}
                                    · Defense {kind.defense}
                                </span>
                                {abilities && <span className='enemy-abilities'>{abilities}</span>}
                            </div>
                            {confirming === enemy.id ? (
                                <div
                                    className='end-adventure-confirm enemy-map-confirm'
                                    role='group'
                                    aria-label={`Remove ${label} from the map`}
                                >
                                    <p>
                                        Remove {label} from the map? Only for an effect that removes
                                        the enemy.
                                    </p>
                                    <div className='toolbar'>
                                        <button
                                            ref={confirmButton}
                                            type='button'
                                            className='button button-danger button-small'
                                            onClick={() => {
                                                focusNext.current = 'heading'
                                                setConfirming(null)
                                                dispatch({
                                                    type: 'enemy/remove-from-map',
                                                    campaignId: campaign.id,
                                                    enemyId: enemy.id
                                                })
                                            }}
                                        >
                                            Confirm removal
                                        </button>
                                        <button
                                            type='button'
                                            className='button button-quiet button-small'
                                            onClick={() => {
                                                focusNext.current = { remove: enemy.id }
                                                setConfirming(null)
                                            }}
                                        >
                                            Keep it
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className='manage-row-actions'>
                                    <button
                                        type='button'
                                        className='button button-quiet button-small'
                                        aria-label={`Remove ${label} from the map`}
                                        ref={(button) => {
                                            if (button) removeButtons.current.set(enemy.id, button)
                                            else removeButtons.current.delete(enemy.id)
                                        }}
                                        onClick={() => {
                                            focusNext.current = 'confirm'
                                            setConfirming(enemy.id)
                                        }}
                                    >
                                        Remove
                                    </button>
                                </div>
                            )}
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}

export default EnemiesOnMapPanel
