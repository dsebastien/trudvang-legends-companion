import { useId } from 'react'
import {
    isSuccess,
    MAX_DIFFICULTY,
    MIN_DIFFICULTY,
    successChance,
    TEST_RUNE,
    TEST_TYPES,
    testDrawSize,
    testResult
} from '../domain/hero-test'
import { TEST_SIZE } from '../domain/bag'
import { formatPercent } from '../domain/odds'
import type { RuneType } from '../enums'
import type { BagState, HeroTest, TestType } from '../types'
import DisplayedRune from './displayed-rune'
import { successesText } from './utils'

/** The test the player is setting up: the type is not picked yet at first. */
export type TestChoice = { type: TestType | null; difficulty: number }

type Props = {
    bag: BagState
    /** The test in progress, or null while the player picks the type and the difficulty. */
    test: HeroTest | null
    choice: TestChoice
    onChoose: (choice: TestChoice) => void
    /** True when the hero card is exhausted: no "Exhaust and draw again". */
    exhausted: boolean
    onDraw: () => void
    /** "Exhaust and draw again": the card flips, the runes drawn go back, 7 more come out. */
    onRedraw: () => void
    /** Every rune goes back in the bag. */
    onEnd: () => void
    onCancel: () => void
    /**
     * True for the test of a hero in a party test: the type and the difficulty come from the
     * party test, and the party test ends every test of its heroes at once.
     */
    party?: boolean | undefined
}

/** The type of a test, with the rune of each type, and its difficulty. */
export const TestChoiceFields = ({
    choice,
    onChoose
}: {
    choice: TestChoice
    onChoose: (choice: TestChoice) => void
}) => {
    const { type, difficulty } = choice
    const labelId = useId()
    return (
        <>
            <div className='test-types' role='group' aria-label='Test type'>
                {TEST_TYPES.map((item) => (
                    <button
                        key={item}
                        type='button'
                        className={`test-type ${item === type ? 'is-on' : ''}`}
                        aria-pressed={item === type}
                        aria-label={item}
                        title={`${item}: ${TEST_RUNE[item]} runes`}
                        onClick={() => {
                            onChoose({ type: item, difficulty })
                        }}
                    >
                        <DisplayedRune type={TEST_RUNE[item]} size={28} />
                        <span>{item}</span>
                    </button>
                ))}
            </div>
            <div className='test-difficulty'>
                <span id={labelId}>Difficulty</span>
                <div className='target-stepper' role='group' aria-labelledby={labelId}>
                    <button
                        type='button'
                        aria-label='Lower the difficulty'
                        disabled={difficulty <= MIN_DIFFICULTY}
                        onClick={() => {
                            onChoose({ type, difficulty: difficulty - 1 })
                        }}
                    >
                        −
                    </button>
                    <span>{difficulty}</span>
                    <button
                        type='button'
                        aria-label='Raise the difficulty'
                        disabled={difficulty >= MAX_DIFFICULTY}
                        onClick={() => {
                            onChoose({ type, difficulty: difficulty + 1 })
                        }}
                    >
                        +
                    </button>
                </div>
            </div>
        </>
    )
}

/** A test: the type and the difficulty, the chance of success, the draw of 7 and the result. */
const TestPanel = ({
    bag,
    test,
    choice,
    onChoose,
    exhausted,
    onDraw,
    onRedraw,
    onEnd,
    onCancel,
    party = false
}: Props) => {
    // The draw of a test takes from every rune of the bag: the runes on the table go back first.
    const all: RuneType[] = [...bag.inBag, ...bag.drawn]
    const size = testDrawSize(all.length)

    if (!test) {
        const { type, difficulty } = choice
        return (
            <section className='rune-panel test-panel' aria-label='Test'>
                <div className='panel-heading'>
                    <div>
                        <span className='section-kicker'>
                            {party ? 'Test of the party' : 'Test'}
                        </span>
                        <h2>{type ? `${type} ${difficulty}` : 'New test'}</h2>
                    </div>
                    <span className='panel-count'>{all.length} runes in the bag</span>
                </div>
                {!party && <TestChoiceFields choice={choice} onChoose={onChoose} />}
                <p className='target-result' role='status'>
                    {type === null ? (
                        'Pick the test type.'
                    ) : (
                        <>
                            Chance of success:{' '}
                            <strong>{formatPercent(successChance(all, type, difficulty))}</strong>
                            <span className='test-chance-detail'>
                                {' '}
                                {successesText(difficulty)} needed in {size}{' '}
                                {size === 1 ? 'rune' : 'runes'}: {TEST_RUNE[type]} and Wild runes
                                count, Dark runes never.
                            </span>
                        </>
                    )}
                </p>
                <div className='combat-actions'>
                    <button
                        type='button'
                        className='button button-primary'
                        disabled={type === null}
                        onClick={onDraw}
                        title={
                            size === 0
                                ? 'Shortcut: D. The bag is empty: the hero draws 0 runes and fails'
                                : 'Shortcut: D'
                        }
                    >
                        <span aria-hidden='true'>✦</span> Draw {size}
                    </button>
                    {!party && (
                        <button type='button' className='button button-quiet' onClick={onCancel}>
                            Cancel
                        </button>
                    )}
                </div>
            </section>
        )
    }

    const { successes, success } = testResult(test, bag.drawn)
    const canRedraw = !exhausted && bag.drawn.length > 0

    return (
        <section className='rune-panel test-panel' aria-label='Test'>
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>{party ? 'Test of the party' : 'Test'}</span>
                    <h2>
                        {test.type} {test.difficulty}
                    </h2>
                </div>
                <span className='panel-count'>{bag.drawn.length} drawn</span>
            </div>
            <div className='test-runes'>
                {bag.drawn.map((rune, index) => {
                    const hit = isSuccess(test.type, rune)
                    return (
                        <div
                            key={`test-${index}`}
                            className={`drawn-rune-card test-rune ${hit ? 'is-success' : 'is-muted'}`}
                        >
                            <DisplayedRune type={rune} size={40} />
                            {hit && <span className='rune-mark visually-hidden'>Success</span>}
                        </div>
                    )
                })}
            </div>
            <p className={`test-result ${success ? 'is-success' : 'is-failure'}`} role='status'>
                {successesText(successes)}, {test.difficulty} needed:{' '}
                <strong>{success ? 'Success' : 'Failure'}</strong>
            </p>
            <div className='combat-actions'>
                <button
                    type='button'
                    className='button button-secondary'
                    disabled={!canRedraw}
                    onClick={onRedraw}
                    title={
                        exhausted
                            ? 'The hero card is exhausted: a refresh effect flips it back'
                            : `Shortcut: E. The hero card flips, the runes drawn go back to the bag and ${TEST_SIZE} more come out`
                    }
                >
                    <span aria-hidden='true'>↶</span> Exhaust and draw again
                </button>
                {!party && (
                    <button
                        type='button'
                        className='button button-quiet'
                        title='Every rune goes back in the bag'
                        onClick={onEnd}
                    >
                        End test
                    </button>
                )}
            </div>
            {canRedraw && (
                <p className='test-chance-again'>
                    Chance of success on a new draw:{' '}
                    <strong>{formatPercent(successChance(all, test.type, test.difficulty))}</strong>
                </p>
            )}
        </section>
    )
}

export default TestPanel
