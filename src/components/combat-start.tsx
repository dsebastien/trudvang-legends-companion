import { useState } from 'react'
import { MAX_ENEMIES_IN_COMBAT, type EnemyPick } from '../domain/enemies'
import type { CampaignCharacter, EnemyKind, FeatMode } from '../types'
import { EnemyTags } from './enemy-kinds-panel'

type Props = {
    /** The heroes who can fight: those not in a combat yet, in party order. */
    heroes: Pick<CampaignCharacter, 'id' | 'name' | 'featMode'>[]
    /** The active hero, picked by default. */
    activeId: string
    /** The enemy kinds of the campaign, to pick the enemies of the region. */
    enemyKinds: EnemyKind[]
    /**
     * Starts a combat for the heroes picked, in party order, with the feat mode of each, against
     * the enemies picked.
     */
    onStart: (
        characterIds: string[],
        featModes: Record<string, FeatMode>,
        enemies: EnemyPick[]
    ) => void
    onCancel: () => void
}

const FEAT_MODE_LABELS: Record<FeatMode, string> = {
    pick: 'Pick my cards',
    draw: 'Draw in the app'
}

/**
 * Picks the heroes of the region who fight together (R p.24), and how each one gets the feat
 * cards: the players draw their physical cards and pick them, or the app draws them. The heroes
 * of another region fight in their own combat: start it from one of them.
 */
const CombatStart = ({ heroes, activeId, enemyKinds, onStart, onCancel }: Props) => {
    const [picked, setPicked] = useState<string[]>([activeId])
    // The last mode of each hero comes first.
    const [modes, setModes] = useState<Record<string, FeatMode>>(() =>
        Object.fromEntries(heroes.map((hero) => [hero.id, hero.featMode]))
    )
    // The number of enemies of each kind in the region, as typed.
    const [counts, setCounts] = useState<Record<string, string>>({})
    const picks: EnemyPick[] = enemyKinds.flatMap((kind) => {
        const typed = counts[kind.id]?.trim() ?? ''
        const count = /^\d+$/.test(typed) ? Number(typed) : 0
        return count > 0 ? [{ kindId: kind.id, count }] : []
    })
    const enemyCount = picks.reduce((sum, pick) => sum + pick.count, 0)
    const tooMany = enemyCount > MAX_ENEMIES_IN_COMBAT
    const toggle = (id: string, on: boolean) => {
        setPicked((current) => (on ? [...current, id] : current.filter((item) => item !== id)))
    }
    return (
        <section className='combat-start' aria-label='Start combat'>
            <p className='combat-start-question'>
                Which heroes of this region fight? Heroes in another region start their own combat.
                For each hero, pick the feat cards you drew, or let the app draw them.
            </p>
            <div className='combat-start-heroes' role='group' aria-label='Heroes in the combat'>
                {heroes.map((hero) => (
                    <div key={hero.id} className='combat-start-hero'>
                        <label className='check-field'>
                            <input
                                type='checkbox'
                                checked={picked.includes(hero.id)}
                                onChange={(event) => {
                                    toggle(hero.id, event.target.checked)
                                }}
                            />
                            <span>{hero.name}</span>
                        </label>
                        <select
                            className='text-input feat-mode-select'
                            aria-label={`Feat cards of ${hero.name}`}
                            value={modes[hero.id] ?? hero.featMode}
                            onChange={(event) => {
                                const mode = event.target.value as FeatMode
                                setModes((current) => ({ ...current, [hero.id]: mode }))
                            }}
                        >
                            {(['pick', 'draw'] as const).map((mode) => (
                                <option key={mode} value={mode}>
                                    {FEAT_MODE_LABELS[mode]}
                                </option>
                            ))}
                        </select>
                    </div>
                ))}
                {heroes.length > 1 && (
                    <button
                        type='button'
                        className='button button-quiet button-small'
                        title='Pick every hero who is in no combat'
                        onClick={() => {
                            setPicked(heroes.map((hero) => hero.id))
                        }}
                    >
                        Whole party
                    </button>
                )}
            </div>
            <div className='combat-start-enemies' role='group' aria-label='Enemies in the region'>
                <p className='combat-start-question'>
                    Which enemies are in the region? Every hero of the combat fights every one of
                    them.
                </p>
                {enemyKinds.length === 0 ? (
                    <p className='edit-hint'>
                        No enemy kind yet: add them in Enemy kinds to pick them here. With none,
                        track the enemies at the table.
                    </p>
                ) : (
                    <div className='combat-start-kinds'>
                        {enemyKinds.map((kind) => (
                            <label key={kind.id} className='combat-start-kind'>
                                <input
                                    className='text-input enemy-count'
                                    type='number'
                                    inputMode='numeric'
                                    min={0}
                                    max={MAX_ENEMIES_IN_COMBAT}
                                    placeholder='0'
                                    aria-label={`Number of ${kind.name}`}
                                    value={counts[kind.id] ?? ''}
                                    onChange={(event) => {
                                        const { value } = event.target
                                        setCounts((current) => ({ ...current, [kind.id]: value }))
                                    }}
                                />
                                <span className='enemy-name'>{kind.name}</span>
                                <EnemyTags kind={kind} />
                            </label>
                        ))}
                    </div>
                )}
                {tooMany && (
                    <p className='lock-note'>
                        {MAX_ENEMIES_IN_COMBAT} enemies at most in one combat.
                    </p>
                )}
            </div>
            <div className='toolbar'>
                <button
                    type='button'
                    className='button button-primary button-small'
                    disabled={picked.length === 0 || tooMany}
                    // The picker opens for every combat: Enter starts it from the keyboard.
                    autoFocus
                    onClick={() => {
                        onStart(
                            heroes
                                .filter((hero) => picked.includes(hero.id))
                                .map((hero) => hero.id),
                            modes,
                            picks
                        )
                    }}
                >
                    Start the combat
                </button>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    onClick={onCancel}
                >
                    Cancel
                </button>
            </div>
        </section>
    )
}

export default CombatStart
