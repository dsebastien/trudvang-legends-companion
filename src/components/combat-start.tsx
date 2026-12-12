import { useState } from 'react'
import type { CampaignCharacter, FeatMode } from '../types'

type Props = {
    /** The heroes who can fight: those not in a combat yet, in party order. */
    heroes: Pick<CampaignCharacter, 'id' | 'name' | 'featMode'>[]
    /** The active hero, picked by default. */
    activeId: string
    /** Starts a combat for the heroes picked, in party order, with the feat mode of each. */
    onStart: (characterIds: string[], featModes: Record<string, FeatMode>) => void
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
const CombatStart = ({ heroes, activeId, onStart, onCancel }: Props) => {
    const [picked, setPicked] = useState<string[]>([activeId])
    // The last mode of each hero comes first.
    const [modes, setModes] = useState<Record<string, FeatMode>>(() =>
        Object.fromEntries(heroes.map((hero) => [hero.id, hero.featMode]))
    )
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
            <div className='toolbar'>
                <button
                    type='button'
                    className='button button-primary button-small'
                    disabled={picked.length === 0}
                    // The picker opens for every combat: Enter starts it from the keyboard.
                    autoFocus
                    onClick={() => {
                        onStart(
                            heroes
                                .filter((hero) => picked.includes(hero.id))
                                .map((hero) => hero.id),
                            modes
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
