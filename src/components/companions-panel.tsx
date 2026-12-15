import { useContext, useEffect, useRef, useState } from 'react'
import { canAddCompanion, MAX_COMPANION_NAME, MAX_COMPANIONS } from '../domain/companions'
import { AppContext } from '../store/app-context'
import type { CampaignCharacter, Companion } from '../types'

type Props = {
    campaignId: string
    character: CampaignCharacter
}

/** The state of a Companion in words and with a mark: never color alone. */
const StateMark = ({ companion }: { companion: Companion }) => (
    <span className={`companion-state ${companion.used ? 'is-used' : 'is-ready'}`}>
        <span aria-hidden='true'>{companion.used ? '↻' : '✓'}</span>{' '}
        {companion.used ? 'Used' : 'Ready'}
    </span>
)

/** The "Use" or "Ready again" button of a Companion: any time, the players check the rules. */
const UseButton = ({ campaignId, character, companion }: Props & { companion: Companion }) => {
    const [, dispatch] = useContext(AppContext)
    return (
        <button
            type='button'
            className={`button button-small ${companion.used ? 'button-quiet' : 'button-secondary'}`}
            aria-label={companion.used ? `${companion.name} ready again` : `Use ${companion.name}`}
            onClick={() => {
                dispatch({
                    type: 'companion/set-used',
                    campaignId,
                    characterId: character.id,
                    companionId: companion.id,
                    used: !companion.used
                })
            }}
        >
            {companion.used ? 'Ready again' : 'Use'}
        </button>
    )
}

const CompanionRow = ({
    campaignId,
    character,
    companion,
    onRemoved
}: Props & { companion: Companion; onRemoved: () => void }) => {
    const [, dispatch] = useContext(AppContext)
    const [confirming, setConfirming] = useState(false)
    const [editing, setEditing] = useState(false)
    const [name, setName] = useState(companion.name)
    // The control that was pressed goes away: focus moves to the one that replaces it.
    const focusNext = useRef<'rename' | 'confirm' | 'remove' | null>(null)
    const renameButton = useRef<HTMLButtonElement>(null)
    const confirmButton = useRef<HTMLButtonElement>(null)
    const removeButton = useRef<HTMLButtonElement>(null)
    useEffect(() => {
        const wanted = focusNext.current
        if (wanted === null) return
        focusNext.current = null
        const target = { rename: renameButton, confirm: confirmButton, remove: removeButton }[
            wanted
        ]
        target.current?.focus()
    }, [editing, confirming])
    const ids = { campaignId, characterId: character.id, companionId: companion.id }
    if (editing)
        return (
            <li className='manage-row companion-row'>
                <form
                    className='companion-rename'
                    aria-label={`Rename ${companion.name}`}
                    onSubmit={(event) => {
                        event.preventDefault()
                        if (name.trim() === '') return
                        dispatch({ type: 'companion/rename', ...ids, name })
                        setEditing(false)
                        focusNext.current = 'rename'
                    }}
                >
                    <input
                        className='text-input'
                        aria-label={`New name of ${companion.name}`}
                        value={name}
                        maxLength={MAX_COMPANION_NAME}
                        autoFocus
                        onChange={(event) => {
                            setName(event.target.value)
                        }}
                    />
                    <button
                        type='submit'
                        className='button button-primary button-small'
                        disabled={name.trim() === ''}
                    >
                        Save
                    </button>
                    <button
                        type='button'
                        className='button button-quiet button-small'
                        onClick={() => {
                            setEditing(false)
                            focusNext.current = 'rename'
                        }}
                    >
                        Cancel
                    </button>
                </form>
            </li>
        )
    return (
        <li className={`manage-row companion-row ${companion.used ? 'is-used' : ''}`}>
            <div className='companion-info'>
                <span className='companion-name'>{companion.name}</span>
                <StateMark companion={companion} />
            </div>
            <div className='manage-row-actions'>
                <UseButton campaignId={campaignId} character={character} companion={companion} />
                {confirming ? (
                    <>
                        <button
                            ref={confirmButton}
                            type='button'
                            className='button button-danger button-small'
                            onClick={() => {
                                dispatch({ type: 'companion/remove', ...ids })
                                onRemoved()
                            }}
                        >
                            Confirm remove
                        </button>
                        <button
                            type='button'
                            className='button button-quiet button-small'
                            onClick={() => {
                                setConfirming(false)
                                focusNext.current = 'remove'
                            }}
                        >
                            Keep
                        </button>
                    </>
                ) : (
                    <>
                        <button
                            ref={renameButton}
                            type='button'
                            className='button button-quiet button-small'
                            aria-label={`Rename ${companion.name}`}
                            onClick={() => {
                                setName(companion.name)
                                setEditing(true)
                            }}
                        >
                            Rename
                        </button>
                        <button
                            ref={removeButton}
                            type='button'
                            className='button button-quiet button-small'
                            aria-label={`Remove ${companion.name}`}
                            onClick={() => {
                                setConfirming(true)
                                focusNext.current = 'confirm'
                            }}
                        >
                            Remove
                        </button>
                    </>
                )}
            </div>
        </li>
    )
}

/**
 * The Companions of a hero (R p.13): story cards the players name themselves, each ready or
 * used. A used Companion is ready again at the end of the adventure.
 */
const CompanionsPanel = ({ campaignId, character }: Props) => {
    const [, dispatch] = useContext(AppContext)
    const [name, setName] = useState('')
    // After a removal the row is gone: focus goes to the name field of the add form.
    const nameInput = useRef<HTMLInputElement>(null)
    const { companions } = character
    const used = companions.filter((item) => item.used).length
    const full = !canAddCompanion(character)
    return (
        <details
            className='rune-panel details-panel'
            aria-label='Companions'
            open={companions.length > 0}
        >
            <summary>
                <span className='section-kicker'>Story cards</span>
                <span className='details-title'>Companions</span>
                <span className='bag-contents-total'>
                    {companions.length === 0
                        ? 'None'
                        : `${companions.length - used} ready · ${used} used`}
                </span>
            </summary>
            <p className='edit-hint'>
                A Companion joins one hero for the rest of the campaign (R p.13). Use it once per
                adventure; a used Companion is ready again at the end of the adventure, or when an
                effect restores it. The app does not check when you use one.
            </p>
            {companions.length > 0 && (
                <ul className='manage-list' aria-label='Companions'>
                    {companions.map((companion) => (
                        <CompanionRow
                            key={companion.id}
                            campaignId={campaignId}
                            character={character}
                            companion={companion}
                            onRemoved={() => {
                                nameInput.current?.focus()
                            }}
                        />
                    ))}
                </ul>
            )}
            <form
                className='title-form'
                aria-label='Add a Companion'
                onSubmit={(event) => {
                    event.preventDefault()
                    if (name.trim() === '' || full) return
                    dispatch({
                        type: 'companion/add',
                        campaignId,
                        characterId: character.id,
                        name
                    })
                    setName('')
                    nameInput.current?.focus()
                }}
            >
                <label className='form-field'>
                    <span>Companion name</span>
                    <input
                        ref={nameInput}
                        className='text-input'
                        value={name}
                        maxLength={MAX_COMPANION_NAME}
                        disabled={full}
                        onChange={(event) => {
                            setName(event.target.value)
                        }}
                    />
                </label>
                {full && (
                    <p className='edit-hint'>A hero holds {MAX_COMPANIONS} Companions at most.</p>
                )}
                <div className='form-footer'>
                    <button
                        type='submit'
                        className='button button-primary button-small'
                        disabled={name.trim() === '' || full}
                    >
                        Add Companion
                    </button>
                </div>
            </form>
        </details>
    )
}

/** The Companions of the hero in the combat panel, with "Use": nothing without a Companion. */
export const CombatCompanions = ({ campaignId, character }: Props) => {
    if (character.companions.length === 0) return null
    return (
        <section className='combat-items combat-companions' aria-label='Companions in this combat'>
            <h3>
                Companions{' '}
                <span className='combat-area-count'>
                    {character.companions.filter((item) => !item.used).length} ready
                </span>
            </h3>
            <ul className='manage-list'>
                {character.companions.map((companion) => (
                    <li key={companion.id} className='manage-row companion-row'>
                        <div className='companion-info'>
                            <span className='companion-name'>{companion.name}</span>
                            <StateMark companion={companion} />
                        </div>
                        <UseButton
                            campaignId={campaignId}
                            character={character}
                            companion={companion}
                        />
                    </li>
                ))}
            </ul>
        </section>
    )
}

export default CompanionsPanel
