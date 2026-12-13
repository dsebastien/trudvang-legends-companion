import { useContext, useState } from 'react'
import type { RuneType } from '../enums'
import { runeOrder } from '../k'
import { countOf } from '../domain/bag'
import { titleRunes } from '../domain/titles'
import { defaultRunesFor } from '../domain/campaign'
import { AppContext } from '../store/app-context'
import type { CampaignCharacter } from '../types'
import RuneCount from './rune-count'

type Props = {
    campaignId: string
    character: CampaignCharacter
    /**
     * Set in a combat or a test: the runes on the table belong to it and cannot be removed.
     * A test ends with a bag reset; a combat must end first.
     */
    lockedBy?: 'combat' | 'test' | undefined
}

const LOCK_HINTS = {
    combat: 'In a combat, only a rune in the bag can be removed: the runes on the table belong to the planning.',
    test: 'In a test, only a rune in the bag can be removed: the runes on the table belong to the test.'
} as const

/** The starting runes and the gained runes of a hero, per rune type, with Gain and Remove. */
const BagContents = ({ campaignId, character, lockedBy }: Props) => {
    const inCombat = lockedBy === 'combat'
    const [, dispatch] = useContext(AppContext)
    const [editStarting, setEditStarting] = useState(false)
    const ids = { campaignId, characterId: character.id }
    const hasDefaults = defaultRunesFor(character) !== null
    const totalStarting = character.runes.reduce((sum, rune) => sum + rune.count, 0)
    const totalGained = character.gained.reduce((sum, rune) => sum + rune.count, 0)
    const title = titleRunes(character.titles)
    const totalTitle = title.reduce((sum, rune) => sum + rune.count, 0)

    const change = (rune: RuneType, delta: 1 | -1) => {
        dispatch({ type: 'character/rune', ...ids, rune, delta, starting: editStarting })
    }

    return (
        <details className='rune-panel details-panel'>
            <summary>
                <span className='section-kicker'>Rune inventory</span>
                <span className='details-title'>Bag contents</span>
                <span className='bag-contents-total'>
                    {totalStarting} starting · {totalGained} gained
                    {totalTitle > 0 && ` · ${totalTitle} Title`}
                </span>
            </summary>
            <p className='edit-hint'>
                {lockedBy && LOCK_HINTS[lockedBy]}
                {lockedBy && editStarting && ' '}
                {editStarting
                    ? 'You edit the starting runes of the hero card. They stay in the bag from one adventure to the next.'
                    : !lockedBy &&
                      'Gain puts a gained rune in the bag. Remove takes a gained rune first, then a starting rune, then a Title rune, out of the bag first, then off the table. Gained runes leave the bag at the end of the adventure.'}
            </p>
            <div className='edit-rune-grid'>
                {runeOrder.map((type) => {
                    const starting = countOf(character.runes, type)
                    const gained = countOf(character.gained, type)
                    const fromTitles = countOf(title, type)
                    const onTableOnly =
                        lockedBy !== undefined && !character.bag.inBag.includes(type)
                    return (
                        <div
                            key={type}
                            className='edit-rune-card'
                            role='group'
                            aria-label={`${type} runes`}
                        >
                            <button
                                type='button'
                                className='rune-adjust-button'
                                aria-label={
                                    editStarting
                                        ? `Remove starting ${type} rune`
                                        : `Remove ${type} rune`
                                }
                                disabled={
                                    onTableOnly ||
                                    (editStarting
                                        ? starting === 0
                                        : starting + gained + fromTitles === 0)
                                }
                                onClick={() => {
                                    change(type, -1)
                                }}
                            >
                                <span aria-hidden='true'>−</span>
                            </button>
                            <div className='edit-rune-count'>
                                <RuneCount
                                    rune={{ type, count: starting + gained + fromTitles }}
                                    size={40}
                                />
                                <span className='edit-rune-name'>{type}</span>
                                <span className='edit-rune-split'>
                                    <span>{starting} starting</span>
                                    <span className={gained > 0 ? 'is-gained' : undefined}>
                                        {gained} gained
                                    </span>
                                    {fromTitles > 0 && <span>{fromTitles} Title</span>}
                                </span>
                            </div>
                            <button
                                type='button'
                                className='rune-adjust-button'
                                aria-label={
                                    editStarting ? `Add starting ${type} rune` : `Gain ${type} rune`
                                }
                                onClick={() => {
                                    change(type, 1)
                                }}
                            >
                                <span aria-hidden='true'>+</span>
                            </button>
                        </div>
                    )
                })}
            </div>
            <div className='form-footer'>
                <button
                    type='button'
                    className={`button button-quiet button-small ${editStarting ? 'is-on' : ''}`}
                    aria-pressed={editStarting}
                    onClick={() => {
                        setEditStarting((value) => !value)
                    }}
                >
                    Edit starting runes
                </button>
                {hasDefaults && (
                    <button
                        type='button'
                        className='button button-quiet button-small'
                        disabled={inCombat}
                        title={
                            inCombat
                                ? 'End the combat first: the runes on the table belong to the planning.'
                                : 'Sets the starting runes back to the hero card. Gained runes stay.'
                        }
                        onClick={() => {
                            dispatch({ type: 'character/reset-runes', ...ids })
                        }}
                    >
                        Reset to the default bag
                    </button>
                )}
            </div>
        </details>
    )
}

export default BagContents
