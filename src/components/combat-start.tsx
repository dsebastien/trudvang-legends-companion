import { useState } from 'react'
import type { CampaignCharacter } from '../types'

type Props = {
    /** The heroes who can fight: those not in a combat yet, in party order. */
    heroes: Pick<CampaignCharacter, 'id' | 'name'>[]
    /** The active hero, picked by default. */
    activeId: string
    /** Starts a combat for the heroes picked, in party order. */
    onStart: (characterIds: string[]) => void
    onCancel: () => void
}

/**
 * Picks the heroes of the region who fight together (R p.24). The heroes of another region fight
 * in their own combat: start it from one of them.
 */
const CombatStart = ({ heroes, activeId, onStart, onCancel }: Props) => {
    const [picked, setPicked] = useState<string[]>([activeId])
    const toggle = (id: string, on: boolean) => {
        setPicked((current) => (on ? [...current, id] : current.filter((item) => item !== id)))
    }
    return (
        <section className='combat-start' aria-label='Start combat'>
            <p className='combat-start-question'>
                Which heroes of this region fight? Heroes in another region start their own combat.
            </p>
            <div className='combat-start-heroes' role='group' aria-label='Heroes in the combat'>
                {heroes.map((hero) => (
                    <label key={hero.id} className='check-field'>
                        <input
                            type='checkbox'
                            checked={picked.includes(hero.id)}
                            onChange={(event) => {
                                toggle(hero.id, event.target.checked)
                            }}
                        />
                        <span>{hero.name}</span>
                    </label>
                ))}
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
            </div>
            <div className='toolbar'>
                <button
                    type='button'
                    className='button button-primary button-small'
                    disabled={picked.length === 0}
                    onClick={() => {
                        onStart(
                            heroes.filter((hero) => picked.includes(hero.id)).map((hero) => hero.id)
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
