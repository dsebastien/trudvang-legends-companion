import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { STARTING_ITEMS } from '../data/items'
import {
    canAddStartingItem,
    itemUseBlock,
    itemView,
    MAX_ITEM_LINE,
    MAX_ITEM_LINES,
    MAX_ITEM_NAME,
    MAX_ITEMS,
    type ItemPlace,
    type ItemView,
    type UseBlock
} from '../domain/items'
import { isDefeated, MAX_CHRONICLE_POINTS } from '../domain/health'
import { classOf } from '../domain/progress'
import { AppContext } from '../store/app-context'
import type { CampaignCharacter, HeroPlanning, Item } from '../types'
import ClassIcon from './class-icon'

const points = (cost: number) => `${cost} Chronicle point${cost === 1 ? '' : 's'}`

/** The text of an item: its name, its flags, its cost and its effect lines. */
const ItemText = ({ view, active }: { view: ItemView; active: boolean }) => (
    <span className='item-text'>
        <span className='item-heading'>
            <span className='item-name'>{view.name}</span>
            {active && <span className='feat-active'>Active</span>}
        </span>
        <span className='item-source'>
            {view.heroClass && (
                <>
                    <ClassIcon heroClass={view.heroClass} size={12} decorative />
                    <span>Starting item</span>
                    <span aria-hidden='true'>·</span>
                </>
            )}
            <span className='item-cost'>{view.cost === 0 ? 'Free' : points(view.cost)}</span>
            {view.instant && (
                <>
                    <span aria-hidden='true'>·</span>
                    <span className='item-flag'>Instant</span>
                </>
            )}
        </span>
        {view.lines.length > 0 && (
            <span className='feat-values'>
                {view.lines.map((line, index) => (
                    <span key={index} className='feat-effect'>
                        {line}
                    </span>
                ))}
            </span>
        )}
    </span>
)

type Ids = { campaignId: string; characterId: string }

type RowProps = {
    ids: Ids
    item: Item
    index: number
    count: number
    /** Set in a combat or a test: the deck stays as it is. */
    locked: boolean
    /** The id of the note that says why the deck is locked. */
    lockNoteId: string
    onRemoved: () => void
}

const ItemRow = ({ ids, item, index, count, locked, lockNoteId, onRemoved }: RowProps) => {
    const [, dispatch] = useContext(AppContext)
    const [confirming, setConfirming] = useState(false)
    // The button that takes the focus after a tap on Remove or Keep; none on the first render.
    const [focus, setFocus] = useState<'confirm' | 'remove' | null>(null)
    const confirmButton = useRef<HTMLButtonElement>(null)
    const removeButton = useRef<HTMLButtonElement>(null)
    useEffect(() => {
        if (focus === 'confirm') confirmButton.current?.focus()
        if (focus === 'remove') removeButton.current?.focus()
    }, [focus])
    const view = itemView(item)
    const describedBy = locked ? lockNoteId : undefined
    const move = (offset: -1 | 1) => {
        dispatch({ type: 'item/move', ...ids, itemId: item.id, offset })
    }
    return (
        <li className='manage-row item-row'>
            <ItemText view={view} active={index === 0} />
            <div className='manage-row-actions'>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    aria-label={`Move ${view.name} up`}
                    disabled={locked || index === 0}
                    aria-describedby={describedBy}
                    onClick={() => {
                        move(-1)
                    }}
                >
                    ↑
                </button>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    aria-label={`Move ${view.name} down`}
                    disabled={locked || index === count - 1}
                    aria-describedby={describedBy}
                    onClick={() => {
                        move(1)
                    }}
                >
                    ↓
                </button>
                {confirming && !locked ? (
                    <>
                        <button
                            ref={confirmButton}
                            type='button'
                            className='button button-danger button-small'
                            onClick={() => {
                                dispatch({ type: 'item/remove', ...ids, itemId: item.id })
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
                                setFocus('remove')
                            }}
                        >
                            Keep
                        </button>
                    </>
                ) : (
                    <button
                        ref={removeButton}
                        type='button'
                        className='button button-quiet button-small'
                        aria-label={`Remove ${view.name}`}
                        disabled={locked}
                        aria-describedby={describedBy}
                        onClick={() => {
                            setConfirming(true)
                            setFocus('confirm')
                        }}
                    >
                        Remove
                    </button>
                )}
            </div>
        </li>
    )
}

type PanelProps = {
    campaignId: string
    character: CampaignCharacter
    /** Set in a combat or a test: the deck stays as it is then. A combat folds the panel. */
    lockedBy?: 'combat' | 'test' | undefined
}

/**
 * The Items deck of a hero (R p.14), top first: the top item is the active item. The players add
 * items at the top or the bottom, and choose the order at the start of each adventure.
 */
const ItemsPanel = ({ campaignId, character, lockedBy }: PanelProps) => {
    const [, dispatch] = useContext(AppContext)
    const [at, setAt] = useState<ItemPlace>('bottom')
    const [name, setName] = useState('')
    const [cost, setCost] = useState('2')
    const [instant, setInstant] = useState(false)
    const [lines, setLines] = useState('')
    // The add form opens on "Add item" only, and closes after Add or Cancel.
    const [adding, setAdding] = useState(false)
    const nameInput = useRef<HTMLInputElement>(null)
    const addButton = useRef<HTMLButtonElement>(null)
    // The control that takes the focus once the form has opened or closed; none on other renders.
    const nextFocus = useRef<'name' | 'add' | null>(null)
    // An add that fills the deck turns "Add item" off: the focus goes to the deck then.
    const deckList = useRef<HTMLOListElement>(null)
    useEffect(() => {
        const button = addButton.current
        const target =
            nextFocus.current === 'name'
                ? nameInput.current
                : button && !button.disabled
                  ? button
                  : deckList.current
        if (nextFocus.current !== null) target?.focus()
        nextFocus.current = null
    })
    const ids = { campaignId, characterId: character.id }
    const { items } = character
    const locked = lockedBy !== undefined
    const lockNoteId = `items-lock-${character.id}`
    const full = items.length >= MAX_ITEMS
    const heroClass = classOf(character.progress, character.template)
    // The starting item of the class, when the deck lacks it: a hero who lost it, or a custom hero.
    const starting =
        heroClass !== null && canAddStartingItem(items, heroClass)
            ? { heroClass, name: STARTING_ITEMS[heroClass]?.name ?? heroClass }
            : null
    const active = items[0]

    const closeForm = () => {
        setName('')
        setCost('2')
        setInstant(false)
        setLines('')
        setAdding(false)
        nextFocus.current = 'add'
    }

    const addTyped = () => {
        if (name.trim() === '') return
        dispatch({
            type: 'item/add',
            ...ids,
            at,
            item: {
                kind: 'typed',
                name,
                cost: Number(cost) || 0,
                instant,
                effects: lines.split('\n')
            }
        })
        closeForm()
    }

    return (
        <details
            className='rune-panel details-panel'
            aria-label='Items deck'
            open={lockedBy !== 'combat'}
        >
            <summary>
                <span className='section-kicker'>Items slot</span>
                <span className='details-title'>Items deck</span>
                <span className='bag-contents-total'>
                    {items.length} item{items.length === 1 ? '' : 's'}
                    {active && ` · active: ${itemView(active).name}`}
                </span>
            </summary>
            <p className='edit-hint'>
                The top item is the active item. Use it in a combat, from the combat panel: it then
                goes to the bottom of the deck. Change the order outside a combat and a test, at the
                start of each adventure.
            </p>
            {locked && (
                <p id={lockNoteId} className='lock-note item-lock'>
                    Not in a {lockedBy}: the deck keeps its order until the {lockedBy} ends.
                </p>
            )}
            {items.length > 0 ? (
                <ol
                    ref={deckList}
                    className='manage-list item-list'
                    aria-label='Items in the deck'
                    tabIndex={-1}
                >
                    {items.map((item, index) => (
                        <ItemRow
                            key={item.id}
                            ids={ids}
                            item={item}
                            index={index}
                            count={items.length}
                            locked={locked}
                            lockNoteId={lockNoteId}
                            onRemoved={() => {
                                // The row is gone: the focus goes to the add form or its button,
                                // once the panel shows the deck without it ("Add item" is on again).
                                nextFocus.current = adding ? 'name' : 'add'
                            }}
                        />
                    ))}
                </ol>
            ) : (
                <p className='bag-empty'>No item in the deck.</p>
            )}
            {!locked && !adding && (
                <div className='item-add'>
                    <button
                        ref={addButton}
                        type='button'
                        className='button button-secondary button-small'
                        disabled={full}
                        aria-describedby={full ? `items-full-${character.id}` : undefined}
                        onClick={() => {
                            setAdding(true)
                            nextFocus.current = 'name'
                        }}
                    >
                        Add item
                    </button>
                    {full && (
                        <span id={`items-full-${character.id}`} className='lock-note'>
                            The deck holds {MAX_ITEMS} items at most: remove one first.
                        </span>
                    )}
                </div>
            )}
            {!locked && adding && (
                <form
                    className='item-form'
                    aria-label='Add an item'
                    onSubmit={(event) => {
                        event.preventDefault()
                        addTyped()
                    }}
                >
                    {full && (
                        <p className='lock-note item-lock'>
                            The deck holds {MAX_ITEMS} items at most: remove one first.
                        </p>
                    )}
                    <fieldset className='item-fieldset' disabled={full}>
                        <div
                            className='item-place'
                            role='radiogroup'
                            aria-label='Where the item goes'
                        >
                            {(['top', 'bottom'] as const).map((place) => (
                                <label key={place} className='title-check'>
                                    <input
                                        type='radio'
                                        name={`item-place-${character.id}`}
                                        checked={at === place}
                                        onChange={() => {
                                            setAt(place)
                                        }}
                                    />{' '}
                                    {place === 'top' ? 'Top' : 'Bottom'} of the deck
                                </label>
                            ))}
                        </div>
                        {starting && (
                            <div className='item-starting'>
                                <button
                                    type='button'
                                    className='button button-secondary button-small'
                                    onClick={() => {
                                        dispatch({
                                            type: 'item/add',
                                            ...ids,
                                            at,
                                            item: {
                                                kind: 'starting',
                                                heroClass: starting.heroClass
                                            }
                                        })
                                        closeForm()
                                    }}
                                >
                                    Add {starting.name}
                                </button>
                                <span className='lock-note'>
                                    The starting item of the {starting.heroClass}
                                </span>
                            </div>
                        )}
                        <label className='form-field'>
                            <span>Item name</span>
                            <input
                                ref={nameInput}
                                className='text-input'
                                value={name}
                                maxLength={MAX_ITEM_NAME}
                                onChange={(event) => {
                                    setName(event.target.value)
                                }}
                            />
                        </label>
                        <div className='item-numbers'>
                            <label className='form-field'>
                                <span>Cost in Chronicle points</span>
                                <input
                                    className='text-input'
                                    type='number'
                                    inputMode='numeric'
                                    min={0}
                                    max={MAX_CHRONICLE_POINTS}
                                    value={cost}
                                    onChange={(event) => {
                                        setCost(event.target.value)
                                    }}
                                />
                            </label>
                            <label className='title-check'>
                                <input
                                    type='checkbox'
                                    checked={instant}
                                    onChange={(event) => {
                                        setInstant(event.target.checked)
                                    }}
                                />{' '}
                                Instant
                            </label>
                        </div>
                        <label className='form-field'>
                            <span>Effect lines, one per line</span>
                            <textarea
                                className='text-input item-lines'
                                rows={2}
                                maxLength={MAX_ITEM_LINES * (MAX_ITEM_LINE + 1)}
                                value={lines}
                                placeholder='3 damage'
                                onChange={(event) => {
                                    setLines(event.target.value)
                                }}
                            />
                        </label>
                        <div className='form-footer item-form-footer'>
                            <button
                                type='submit'
                                className='button button-primary button-small'
                                disabled={name.trim() === ''}
                            >
                                Add item
                            </button>
                            <button
                                type='button'
                                className='button button-quiet button-small'
                                onClick={closeForm}
                            >
                                Cancel
                            </button>
                        </div>
                    </fieldset>
                </form>
            )}
        </details>
    )
}

export default ItemsPanel

const BLOCK_TEXT: Record<Exclude<UseBlock, 'inactive' | 'points'>, string> = {
    'out': 'Defeated: out of this combat (R p.27).',
    'instant-only': 'Not Instant: use it after Start resolution (R p.25).',
    'instant-late': 'Instant items: before the first rune draw (R p.25).',
    'used': 'Used in this combat: once per combat (R p.14).'
}

type CombatItemsProps = {
    campaignId: string
    character: CampaignCharacter
    planning: HeroPlanning
    /** True once the combat is in resolution: any active item can be used then (R p.27). */
    resolution: boolean
}

/**
 * The active item of the hero in the combat panel, with its "Use" button: an Instant item in
 * planning (R p.25), any item in resolution (R p.27), once per combat (R p.14).
 */
export const CombatItems = ({ campaignId, character, planning, resolution }: CombatItemsProps) => {
    const [, dispatch] = useContext(AppContext)
    const [active, ...rest] = character.items
    const used = planning.usedItems ?? []
    let body: ReactNode = <p className='bag-empty'>No item in the deck.</p>
    if (active) {
        const view = itemView(active)
        const block = itemUseBlock(character, active.id, {
            resolution,
            drawn: planning.groups > 0,
            used,
            out: isDefeated(character)
        })
        const reason =
            block === null || block === 'inactive'
                ? null
                : block === 'points'
                  ? `Needs ${points(view.cost)}: ${character.name} has ${character.chroniclePoints}.`
                  : BLOCK_TEXT[block]
        const reasonId = `item-reason-${character.id}`
        body = (
            <div className='item-active'>
                <ItemText view={view} active />
                <div className='item-use'>
                    <button
                        type='button'
                        className='button button-secondary button-small'
                        disabled={block !== null}
                        aria-describedby={reason ? reasonId : undefined}
                        onClick={() => {
                            dispatch({
                                type: 'item/use',
                                campaignId,
                                characterId: character.id,
                                itemId: active.id
                            })
                        }}
                    >
                        Use {view.name}
                    </button>
                    {reason && (
                        <span id={reasonId} className='lock-note'>
                            {reason}
                        </span>
                    )}
                </div>
            </div>
        )
    }
    return (
        <section className='combat-items' aria-label='Items'>
            <h3>
                Items{' '}
                <span className='combat-area-count'>
                    {rest.length > 0 ? `${rest.length} more in the deck` : 'Active item'}
                </span>
            </h3>
            {body}
        </section>
    )
}
