import { useState } from 'react'
import type { RuneType } from '../enums'
import { runeOrder } from '../k'
import { formatPercent, targetChance, type RuneTarget } from '../domain/odds'
import DisplayedRune from './displayed-rune'

type Props = { inBag: RuneType[]; draws: number }

/** "What do I need?": the chance to get a set of runes in the next draw. */
const TargetOdds = ({ inBag, draws }: Props) => {
    const [target, setTarget] = useState<RuneTarget>({})
    const [wildAsAny, setWildAsAny] = useState(false)
    const size = Math.min(draws, inBag.length)
    const wanted = runeOrder.reduce((sum, type) => sum + (target[type] ?? 0), 0)
    const chance = targetChance(inBag, draws, target, wildAsAny)

    const change = (type: RuneType, delta: number) => {
        setTarget((current) => {
            const count = Math.max(0, Math.min(7, (current[type] ?? 0) + delta))
            return { ...current, [type]: count }
        })
    }

    return (
        <div className='target-odds'>
            <div className='target-heading'>
                <h3>What do you need?</h3>
                {wanted > 0 && (
                    <button
                        type='button'
                        className='text-link link-button'
                        onClick={() => {
                            setTarget({})
                        }}
                    >
                        Clear
                    </button>
                )}
            </div>
            <div className='target-grid'>
                {runeOrder.map((type) => {
                    const count = target[type] ?? 0
                    return (
                        <div key={type} className='target-cell'>
                            <DisplayedRune type={type} size={26} />
                            <div className='target-stepper'>
                                <button
                                    type='button'
                                    aria-label={`Need one ${type} rune less`}
                                    disabled={count === 0}
                                    onClick={() => {
                                        change(type, -1)
                                    }}
                                >
                                    −
                                </button>
                                <span>
                                    <span className='visually-hidden'>{type} runes needed: </span>
                                    {count}
                                </span>
                                <button
                                    type='button'
                                    aria-label={`Need one ${type} rune more`}
                                    disabled={wanted >= 7}
                                    onClick={() => {
                                        change(type, 1)
                                    }}
                                >
                                    +
                                </button>
                            </div>
                        </div>
                    )
                })}
            </div>
            <label className='check-field'>
                <input
                    type='checkbox'
                    checked={wildAsAny}
                    onChange={(event) => {
                        setWildAsAny(event.target.checked)
                    }}
                />
                Wild runes count as any type
            </label>
            <p className='target-result' role='status'>
                {wanted === 0 ? (
                    'Pick the runes you need.'
                ) : wanted > size ? (
                    <>
                        You need {wanted} runes, but the draw takes only {size}.
                    </>
                ) : (
                    <>
                        Chance to get all of it in {size} {size === 1 ? 'rune' : 'runes'}:{' '}
                        <strong>{formatPercent(chance)}</strong>
                    </>
                )}
            </p>
        </div>
    )
}

export default TargetOdds
