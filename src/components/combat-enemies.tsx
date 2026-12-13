import { useContext, useState } from 'react'
import { abilityLine, attackDamage, enemiesOf, enemyViews, type EnemyView } from '../domain/enemies'
import { AppContext } from '../store/app-context'
import type { Campaign } from '../types'
import { EnemyTags } from './enemy-kinds-panel'

/** The whole number the players typed as an attack total, or null. */
const totalOf = (value: string): number | null =>
    /^\d+$/.test(value.trim()) ? Number(value) : null

type RowProps = {
    view: EnemyView
    onAttack: (total: number) => void
    onDefeat: () => void
}

/** One enemy: its health left, attack and defense, and "Attack" and "Defeat" while it stands. */
const EnemyRow = ({ view, onAttack, onDefeat }: RowProps) => {
    const [typing, setTyping] = useState(false)
    const [value, setValue] = useState('')
    const { enemy, kind, label, defeated } = view
    const nameId = `enemy-${enemy.id}`
    const total = totalOf(value)
    const damage = total === null ? null : attackDamage(enemy, kind, total)
    const abilities = abilityLine(kind)
    const close = () => {
        setTyping(false)
        setValue('')
    }
    return (
        <li className={`enemy-row${defeated ? ' is-defeated' : ''}`} aria-labelledby={nameId}>
            <div className='enemy-info'>
                <span className='enemy-heading'>
                    <span id={nameId} className='enemy-name'>
                        {label}
                    </span>
                    <EnemyTags kind={kind} />
                    {defeated && <span className='defeated-mark'>Defeated</span>}
                </span>
                <span className='enemy-numbers'>
                    <span>
                        Health {view.healthLeft}/{view.maxHealth}
                    </span>
                    <span>Attack {kind.attack}</span>
                    <span>Defense {kind.defense}</span>
                </span>
                {abilities && <span className='enemy-abilities'>{abilities}</span>}
            </div>
            {!defeated && !typing && (
                <div className='manage-row-actions'>
                    <button
                        type='button'
                        className='button button-secondary button-small'
                        aria-label={`Attack ${label}`}
                        onClick={() => {
                            setTyping(true)
                        }}
                    >
                        Attack
                    </button>
                    <button
                        type='button'
                        className='button button-quiet button-small'
                        aria-label={`Defeat ${label}`}
                        title='An effect defeats it at once'
                        onClick={onDefeat}
                    >
                        Defeat
                    </button>
                </div>
            )}
            {!defeated && typing && (
                <form
                    className='enemy-attack-form'
                    aria-label={`Attack on ${label}`}
                    onSubmit={(event) => {
                        event.preventDefault()
                        if (damage === null || damage === 0 || total === null) return
                        onAttack(total)
                        close()
                    }}
                >
                    <label className='form-field'>
                        <span>Attack total</span>
                        <input
                            className='text-input'
                            type='number'
                            inputMode='numeric'
                            min={0}
                            value={value}
                            autoFocus
                            onChange={(event) => {
                                setValue(event.target.value)
                            }}
                        />
                    </label>
                    <p className='enemy-attack-note' role='status'>
                        {damage === null
                            ? `Type the attack total of the hero. Defense ${kind.defense} comes off.`
                            : damage === 0
                              ? `No damage: the total does not pass defense ${kind.defense}.`
                              : `${total ?? 0} minus defense ${kind.defense}: ${damage} damage${
                                    damage < (total ?? 0) - kind.defense
                                        ? `, the rest is lost (${view.healthLeft} health left)`
                                        : ''
                                }.`}
                    </p>
                    <div className='toolbar'>
                        <button
                            type='submit'
                            className='button button-primary button-small'
                            disabled={damage === null || damage === 0}
                        >
                            {damage ? `Deal ${damage} damage` : 'Deal damage'}
                        </button>
                        <button
                            type='button'
                            className='button button-quiet button-small'
                            onClick={close}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}
        </li>
    )
}

/**
 * The enemies of a combat (R p.24): every hero of the combat fights each one. A hero attack takes
 * the attack total; the app subtracts the defense and drops the damage above the health left
 * (R p.12, p.27). Nothing shows for a combat with no enemy.
 */
const CombatEnemies = ({ campaign, combatId }: { campaign: Campaign; combatId: string }) => {
    const [, dispatch] = useContext(AppContext)
    const combat = campaign.combats.find((item) => item.id === combatId)
    const views = combat ? enemyViews(enemiesOf(combat), campaign.enemyKinds) : []
    if (views.length === 0) return null
    const left = views.filter((view) => !view.defeated).length
    const ids = { campaignId: campaign.id, combatId }
    return (
        <section className='combat-enemies' aria-label='Enemies'>
            <h3>
                Enemies{' '}
                <span className='combat-area-count'>
                    {left === 0 ? 'All defeated' : `${left} of ${views.length} left`}
                </span>
            </h3>
            <ul className='enemy-list'>
                {views.map((view) => (
                    <EnemyRow
                        key={view.enemy.id}
                        view={view}
                        onAttack={(total) => {
                            dispatch({
                                type: 'enemy/attack',
                                ...ids,
                                enemyId: view.enemy.id,
                                total
                            })
                        }}
                        onDefeat={() => {
                            dispatch({ type: 'enemy/defeat', ...ids, enemyId: view.enemy.id })
                        }}
                    />
                ))}
            </ul>
        </section>
    )
}

export default CombatEnemies
