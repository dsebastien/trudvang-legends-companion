import { useState } from 'react'
import { canHoldHeroes, OUTCOME_PAIR_LABELS, OUTCOME_PAIRS } from '../domain/party-test'
import type { CampaignCharacter, HeroTest, OutcomePair } from '../types'
import { TestChoiceFields, type TestChoice } from './test-panel'

type Props = {
    /** The heroes who can take part: in no combat, no test and no party test, in party order. */
    heroes: Pick<CampaignCharacter, 'id' | 'name'>[]
    /** The active hero, picked by default. */
    activeId: string
    /** Starts a party test for the heroes picked, in party order. */
    onStart: (characterIds: string[], test: HeroTest, outcome: OutcomePair) => void
    onCancel: () => void
}

/**
 * Picks the heroes of the region who test together (R p.21), the test type, the difficulty and
 * the outcome pair. The heroes of another region run their own party test.
 */
const PartyTestStart = ({ heroes, activeId, onStart, onCancel }: Props) => {
    const [picked, setPicked] = useState<string[]>(
        heroes.some((hero) => hero.id === activeId) ? [activeId] : []
    )
    const [choice, setChoice] = useState<TestChoice>({ type: null, difficulty: 1 })
    const [outcome, setOutcome] = useState<OutcomePair>('any')
    const fits = canHoldHeroes(outcome, picked.length)
    const toggle = (id: string, on: boolean) => {
        setPicked((current) => (on ? [...current, id] : current.filter((item) => item !== id)))
    }
    const { type, difficulty } = choice
    return (
        <section className='combat-start party-test-start' aria-label='Start party test'>
            <p className='combat-start-question'>
                Which heroes of this region take the test? Heroes in another region run their own
                test. Each hero then draws in their own test panel.
            </p>
            <div className='combat-start-heroes' role='group' aria-label='Heroes in the test'>
                {heroes.map((hero, index) => (
                    <div key={hero.id} className='combat-start-hero'>
                        <label className='check-field'>
                            <input
                                type='checkbox'
                                // The picker opens for every party test: the keyboard starts on
                                // its first control.
                                autoFocus={index === 0}
                                checked={picked.includes(hero.id)}
                                onChange={(event) => {
                                    toggle(hero.id, event.target.checked)
                                }}
                            />
                            <span>{hero.name}</span>
                        </label>
                    </div>
                ))}
                {heroes.length > 1 && (
                    <button
                        type='button'
                        className='button button-quiet button-small'
                        title='Pick every hero who is in no combat and no test'
                        onClick={() => {
                            setPicked(heroes.map((hero) => hero.id))
                        }}
                    >
                        Whole party
                    </button>
                )}
            </div>
            <TestChoiceFields choice={choice} onChoose={setChoice} />
            <fieldset className='party-test-pairs'>
                <legend>Outcome pair</legend>
                {OUTCOME_PAIRS.map((pair) => (
                    <label key={pair} className='check-field'>
                        <input
                            type='radio'
                            name='party-test-outcome'
                            checked={pair === outcome}
                            onChange={() => {
                                setOutcome(pair)
                            }}
                        />
                        <span>{OUTCOME_PAIR_LABELS[pair]}</span>
                    </label>
                ))}
            </fieldset>
            {type === null && <p className='lock-note'>Pick the test type.</p>}
            {outcome === 'single' && picked.length > 1 && (
                <p className='lock-note'>A single hero: pick exactly 1 hero.</p>
            )}
            <div className='toolbar'>
                <button
                    type='button'
                    className='button button-primary button-small'
                    disabled={type === null || !fits}
                    onClick={() => {
                        if (type === null) return
                        onStart(
                            heroes
                                .filter((hero) => picked.includes(hero.id))
                                .map((hero) => hero.id),
                            { type, difficulty },
                            outcome
                        )
                    }}
                >
                    Start the test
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

export default PartyTestStart
