import { useContext, useRef, useState } from 'react'
import type { RuneType } from '../enums'
import { runeOrder } from '../k'
import { activeTitles, canToggleTitle, MAX_ACTIVE_TITLES } from '../domain/titles'
import { AppContext } from '../store/app-context'
import type { CampaignCharacter, Title } from '../types'
import DisplayedRune from './displayed-rune'

type Props = {
    campaignId: string
    character: CampaignCharacter
    /** Set in a combat or a test: a Title cannot go on or off then. */
    lockedBy?: 'combat' | 'test' | undefined
}

const MAX_RUNES = 4

/** Why the toggle of a Title is off, or null when the players can use it. */
const toggleBlock = (
    character: CampaignCharacter,
    title: Title,
    lockedBy: Props['lockedBy']
): string | null => {
    if (title.active && title.mandatory) return 'A mandatory Title stays active (R p.15).'
    if (lockedBy) return `Not in a ${lockedBy}: the runes of the bag are in use.`
    if (character.bag.drawn.length > 0) return 'Put the runes on the table back in the bag first.'
    if (!canToggleTitle(character, title.id))
        return title.active
            ? 'This Title cannot be turned off now.'
            : `A hero has ${MAX_ACTIVE_TITLES} active Titles at most: turn another one off first.`
    return null
}

const REMOVE_BLOCK = 'Not now: the runes of the bag are in use. Turn it off later.'

const TitleRow = ({
    campaignId,
    character,
    title,
    lockedBy,
    onRemoved
}: Props & { title: Title; onRemoved: () => void }) => {
    const [, dispatch] = useContext(AppContext)
    const [confirming, setConfirming] = useState(false)
    const ids = { campaignId, characterId: character.id, titleId: title.id }
    const block = toggleBlock(character, title, lockedBy)
    const removeBlocked = title.active && (lockedBy !== undefined || character.bag.drawn.length > 0)
    const reasonId = `title-reason-${title.id}`
    const reason = block ?? (removeBlocked ? REMOVE_BLOCK : null)
    return (
        <li className='manage-row title-row'>
            <div className='title-info'>
                <span className='title-name'>
                    {title.name}
                    {title.mandatory && <span className='title-flag'> · mandatory</span>}
                </span>
                <span className='title-runes'>
                    {title.runes.length === 0 ? (
                        <span className='edit-rune-split'>No rune</span>
                    ) : (
                        title.runes.map((type, index) => (
                            <DisplayedRune key={index} type={type} size={22} />
                        ))
                    )}
                </span>
            </div>
            <div className='manage-row-actions'>
                <button
                    type='button'
                    className={`button button-quiet button-small ${title.active ? 'is-on' : ''}`}
                    aria-pressed={title.active}
                    aria-label={`${title.name} active`}
                    disabled={block !== null}
                    aria-describedby={block ? reasonId : undefined}
                    onClick={() => {
                        dispatch({ type: 'title/toggle', ...ids })
                    }}
                >
                    {title.active ? 'Active' : 'Inactive'}
                </button>
                {confirming ? (
                    <>
                        <button
                            type='button'
                            className='button button-danger button-small'
                            onClick={() => {
                                dispatch({ type: 'title/remove', ...ids })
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
                            }}
                        >
                            Keep
                        </button>
                    </>
                ) : (
                    <button
                        type='button'
                        className='button button-quiet button-small'
                        aria-label={`Remove ${title.name}`}
                        disabled={removeBlocked}
                        aria-describedby={removeBlocked ? reasonId : undefined}
                        onClick={() => {
                            setConfirming(true)
                        }}
                    >
                        Remove
                    </button>
                )}
            </div>
            {reason && (
                <span id={reasonId} className='lock-note title-reason'>
                    {reason}
                </span>
            )}
        </li>
    )
}

/** The Titles of a hero: the runes of the active ones stay in the bag across adventures (R p.15). */
const TitlesPanel = ({ campaignId, character, lockedBy }: Props) => {
    const [, dispatch] = useContext(AppContext)
    const [name, setName] = useState('')
    const [runes, setRunes] = useState<RuneType[]>([])
    const [mandatory, setMandatory] = useState(false)
    const [fromGained, setFromGained] = useState(false)
    // After a removal the row is gone: focus goes to the name field of the add form.
    const nameInput = useRef<HTMLInputElement>(null)
    const active = activeTitles(character.titles).length
    const willBeActive = active < MAX_ACTIVE_TITLES

    const add = () => {
        if (name.trim() === '') return
        dispatch({
            type: 'title/add',
            campaignId,
            characterId: character.id,
            name,
            runes,
            mandatory,
            fromGained
        })
        setName('')
        setRunes([])
        setMandatory(false)
        setFromGained(false)
    }

    return (
        <details
            className='rune-panel details-panel'
            aria-label='Titles'
            open={character.titles.length > 0}
        >
            <summary>
                <span className='section-kicker'>Extra runes</span>
                <span className='details-title'>Titles</span>
                <span className='bag-contents-total'>
                    {active} of {MAX_ACTIVE_TITLES} active slots · {character.titles.length}{' '}
                    {character.titles.length === 1 ? 'Title' : 'Titles'}
                </span>
            </summary>
            <p className='edit-hint'>
                The runes of an active Title are in the bag and stay there from one adventure to the
                next. An inactive Title gives none. Turn a Title on or off outside a combat and a
                test, with no rune on the table.
            </p>
            {character.titles.length > 0 && (
                <ul className='manage-list' aria-label='Titles'>
                    {character.titles.map((title) => (
                        <TitleRow
                            key={title.id}
                            campaignId={campaignId}
                            character={character}
                            title={title}
                            lockedBy={lockedBy}
                            onRemoved={() => {
                                nameInput.current?.focus()
                            }}
                        />
                    ))}
                </ul>
            )}
            <form
                className='title-form'
                aria-label='Add a Title'
                onSubmit={(event) => {
                    event.preventDefault()
                    add()
                }}
            >
                <label className='form-field'>
                    <span>Title name</span>
                    <input
                        ref={nameInput}
                        className='text-input'
                        value={name}
                        maxLength={80}
                        onChange={(event) => {
                            setName(event.target.value)
                        }}
                    />
                </label>
                <div className='title-rune-picker' role='group' aria-label='Runes of the Title'>
                    {runeOrder.map((type) => (
                        <button
                            key={type}
                            type='button'
                            className='rune-adjust-button'
                            aria-label={`Add ${type} rune to the Title`}
                            disabled={runes.length >= MAX_RUNES}
                            onClick={() => {
                                setRunes((list) => [...list, type])
                            }}
                        >
                            <DisplayedRune type={type} size={26} decorative />
                        </button>
                    ))}
                    {runes.map((type, index) => (
                        <button
                            key={index}
                            type='button'
                            className='button button-quiet button-small'
                            aria-label={`Take ${type} rune off the Title`}
                            onClick={() => {
                                setRunes((list) => list.filter((_, i) => i !== index))
                            }}
                        >
                            {type} ×
                        </button>
                    ))}
                </div>
                <label className='title-check'>
                    <input
                        type='checkbox'
                        checked={mandatory}
                        onChange={(event) => {
                            setMandatory(event.target.checked)
                        }}
                    />{' '}
                    Mandatory Title
                </label>
                <label className='title-check'>
                    <input
                        type='checkbox'
                        checked={fromGained}
                        onChange={(event) => {
                            setFromGained(event.target.checked)
                        }}
                    />{' '}
                    Its rune is already in the bag as a gained rune
                </label>
                <p className='edit-hint'>
                    {willBeActive
                        ? 'This Title will be active: its runes go in the bag at once.'
                        : `The hero has ${MAX_ACTIVE_TITLES} active Titles: this one will be inactive.`}
                </p>
                <div className='form-footer'>
                    <button
                        type='submit'
                        className='button button-primary button-small'
                        disabled={name.trim() === ''}
                    >
                        Add Title
                    </button>
                </div>
            </form>
        </details>
    )
}

export default TitlesPanel
