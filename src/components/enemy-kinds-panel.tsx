import { useContext, useEffect, useRef, useState } from 'react'
import {
    abilityLine,
    defeatedByKindEdit,
    enemyKindFrom,
    isEnemyKindInUse,
    MAX_ABILITY_TEXT,
    MAX_ENEMY_KINDS,
    MAX_ENEMY_NAME,
    MAX_ENEMY_STAT,
    type EnemyKindInput
} from '../domain/enemies'
import { AppContext } from '../store/app-context'
import type { Campaign, EnemyKind } from '../types'
import FoldHeading from './fold-heading'
import { ENEMY_KINDS_OPEN_KEY } from './fold-keys'
import { useDeviceFlag } from './use-device-flag'

/** The text fields of the form: the stats stay text while the players type them. */
type Draft = {
    name: string
    health: string
    attack: string
    defense: string
    ability1: string
    ability2: string
    boss: boolean
    elite: boolean
}

const EMPTY: Draft = {
    name: '',
    health: '1',
    attack: '0',
    defense: '0',
    ability1: '',
    ability2: '',
    boss: false,
    elite: false
}

const draftOf = (kind: EnemyKind): Draft => ({
    ...kind,
    health: String(kind.health),
    attack: String(kind.attack),
    defense: String(kind.defense)
})

/** The whole number the players typed, or NaN: the domain refuses it then. */
const whole = (value: string): number => (/^\d+$/.test(value.trim()) ? Number(value) : Number.NaN)

const inputOf = (draft: Draft): EnemyKindInput | null =>
    enemyKindFrom({
        ...draft,
        health: whole(draft.health),
        attack: whole(draft.attack),
        defense: whole(draft.defense)
    })

/** The tags of a kind: Boss and Elite (R p.16, p.17). */
export const EnemyTags = ({ kind }: { kind: Pick<EnemyKind, 'boss' | 'elite'> }) => (
    <>
        {kind.boss && <span className='enemy-tag'>Boss</span>}
        {kind.elite && <span className='enemy-tag'>Elite</span>}
    </>
)

type FormProps = {
    label: string
    initial: Draft
    onSave: (kind: EnemyKindInput) => void
    onCancel: () => void
    /** The labels and damage of the enemies that saving these stats defeats (R p.12). */
    defeats?: ((kind: EnemyKindInput) => { label: string; damage: number }[]) | undefined
}

const STATS = [
    { key: 'health', label: 'Health', min: 1 },
    { key: 'attack', label: 'Attack', min: 0 },
    { key: 'defense', label: 'Defense', min: 0 }
] as const

/** The form of a new or an edited enemy kind: the stats and short words, never the card text. */
const KindForm = ({ label, initial, onSave, onCancel, defeats }: FormProps) => {
    const [draft, setDraft] = useState<Draft>(initial)
    const kind = inputOf(draft)
    const falling = kind && defeats ? defeats(kind) : []
    const set = (changes: Partial<Draft>) => {
        setDraft((current) => ({ ...current, ...changes }))
    }
    return (
        <form
            className='enemy-kind-form'
            aria-label={label}
            onKeyDown={(event) => {
                // Escape closes the form, as it closes the picker of a combat.
                if (event.key !== 'Escape') return
                event.preventDefault()
                onCancel()
            }}
            onSubmit={(event) => {
                event.preventDefault()
                if (kind) onSave(kind)
            }}
        >
            <label className='form-field'>
                <span>Name</span>
                <input
                    className='text-input'
                    value={draft.name}
                    maxLength={MAX_ENEMY_NAME}
                    autoFocus
                    onChange={(event) => {
                        set({ name: event.target.value })
                    }}
                />
            </label>
            <div className='enemy-kind-stats'>
                {STATS.map(({ key, label: statLabel, min }) => (
                    <label key={key} className='form-field'>
                        <span>{statLabel}</span>
                        <input
                            className='text-input'
                            type='number'
                            inputMode='numeric'
                            min={min}
                            max={MAX_ENEMY_STAT}
                            value={draft[key]}
                            onChange={(event) => {
                                set({ [key]: event.target.value })
                            }}
                        />
                    </label>
                ))}
            </div>
            <div className='enemy-kind-abilities'>
                {(['ability1', 'ability2'] as const).map((key, index) => (
                    <label key={key} className='form-field'>
                        <span>Ability {index + 1}</span>
                        <textarea
                            className='text-input'
                            rows={2}
                            value={draft[key]}
                            maxLength={MAX_ABILITY_TEXT}
                            placeholder='Name and effect, e.g. Fear: 1 hero loses 1 rune draw'
                            onKeyDown={(event) => {
                                // Enter saves the form, as in a one-line field; no line break.
                                if (event.key !== 'Enter' || event.shiftKey) return
                                event.preventDefault()
                                event.currentTarget.form?.requestSubmit()
                            }}
                            onChange={(event) => {
                                set({ [key]: event.target.value.replace(/\s+/g, ' ') })
                            }}
                        />
                    </label>
                ))}
            </div>
            <p className='edit-hint'>
                Name and effect, in your own words. Up to {MAX_ABILITY_TEXT} characters each.
            </p>
            <div className='enemy-kind-flags'>
                <label className='title-check'>
                    <input
                        type='checkbox'
                        checked={draft.boss}
                        onChange={(event) => {
                            set({ boss: event.target.checked })
                        }}
                    />{' '}
                    Boss
                </label>
                <label className='title-check'>
                    <input
                        type='checkbox'
                        checked={draft.elite}
                        onChange={(event) => {
                            set({ elite: event.target.checked })
                        }}
                    />{' '}
                    Elite
                </label>
            </div>
            {!kind && (
                <p className='edit-hint'>
                    A name, a health from 1 to {MAX_ENEMY_STAT}, and an attack and a defense from 0
                    to {MAX_ENEMY_STAT}.
                </p>
            )}
            {falling.length > 0 && (
                <p className='enemy-kind-defeats' role='status'>
                    Saving defeats{' '}
                    {falling.map((item) => `${item.label} (${item.damage} damage)`).join(', ')}.
                </p>
            )}
            <div className='toolbar'>
                <button
                    type='submit'
                    className='button button-primary button-small'
                    disabled={!kind}
                >
                    Save
                </button>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    onClick={onCancel}
                >
                    Cancel
                </button>
            </div>
        </form>
    )
}

/**
 * The enemy kinds of the campaign: the players type the stats of an Enemy card or a Point of
 * Interest once (R p.16), then pick the kinds at the start of each combat. No catalog: the
 * Book of Sagas reveals and replaces the Enemy cards during the campaign.
 */
const EnemyKindsPanel = ({ campaign }: { campaign: Campaign }) => {
    const [, dispatch] = useContext(AppContext)
    const [open, setOpen] = useDeviceFlag(ENEMY_KINDS_OPEN_KEY, false)
    // The kind being edited, 'new' for the form of a new kind, or null.
    const [editing, setEditing] = useState<string | null>(null)
    const heading = useRef<HTMLHeadingElement>(null)
    const newButton = useRef<HTMLButtonElement>(null)
    const editButtons = useRef(new Map<string, HTMLButtonElement>())
    // Where the focus goes after the next render: the Edit button of a kind whose form closed,
    // "New enemy kind" after its form closed, or the heading after a removal.
    const focusNext = useRef<{ edit: string } | 'new' | 'heading' | null>(null)
    useEffect(() => {
        const next = focusNext.current
        if (!next) return
        focusNext.current = null
        if (next === 'heading') heading.current?.focus()
        // With 50 kinds, "New enemy kind" is off: the heading takes the focus instead.
        else if (next === 'new')
            (newButton.current?.disabled === false ? newButton : heading).current?.focus()
        else editButtons.current.get(next.edit)?.focus()
    })
    /** Closes the form; the focus goes back to the button that opened it. */
    const close = (focus: { edit: string } | 'new') => {
        setEditing(null)
        focusNext.current = focus
    }
    const kinds = campaign.enemyKinds
    const full = kinds.length >= MAX_ENEMY_KINDS
    const campaignId = campaign.id

    return (
        <section
            className={`rune-panel enemy-kinds${open ? '' : ' is-folded'}`}
            aria-labelledby='enemy-kinds-heading'
        >
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Whole campaign</span>
                    <FoldHeading
                        id='enemy-kinds-heading'
                        bodyId='enemy-kinds-body'
                        open={open}
                        headingRef={heading}
                        focusable
                        onToggle={() => {
                            setOpen(!open)
                        }}
                    >
                        Enemy kinds
                    </FoldHeading>
                </div>
                <span className='panel-count'>
                    {kinds.length} {kinds.length === 1 ? 'kind' : 'kinds'}
                </span>
            </div>
            {open && (
                <div id='enemy-kinds-body'>
                    <p className='edit-hint'>
                        Type the stats of an Enemy card or a Point of Interest once, then pick the
                        enemies of the region when a combat starts. Edit a kind when a new card
                        replaces it.
                    </p>
                    {kinds.length === 0 ? (
                        <p className='bag-empty'>No enemy kind yet.</p>
                    ) : (
                        <ul className='manage-list enemy-kind-list'>
                            {kinds.map((kind) => {
                                const nameId = `enemy-kind-${kind.id}`
                                const inUse = isEnemyKindInUse(
                                    campaign.combats,
                                    kind.id,
                                    campaign.enemiesOnMap
                                )
                                const abilities = abilityLine(kind)
                                return editing === kind.id ? (
                                    <li key={kind.id} aria-labelledby={nameId}>
                                        <span id={nameId} className='visually-hidden'>
                                            {kind.name}
                                        </span>
                                        <KindForm
                                            label={`Edit ${kind.name}`}
                                            initial={draftOf(kind)}
                                            defeats={(input) =>
                                                defeatedByKindEdit(campaign, {
                                                    id: kind.id,
                                                    ...input
                                                })
                                            }
                                            onSave={(input) => {
                                                dispatch({
                                                    type: 'enemy-kind/edit',
                                                    campaignId,
                                                    kindId: kind.id,
                                                    kind: input
                                                })
                                                close({ edit: kind.id })
                                            }}
                                            onCancel={() => {
                                                close({ edit: kind.id })
                                            }}
                                        />
                                    </li>
                                ) : (
                                    <li
                                        key={kind.id}
                                        className='manage-row enemy-kind-row'
                                        aria-labelledby={nameId}
                                    >
                                        <div className='enemy-info'>
                                            <span className='enemy-heading'>
                                                <span id={nameId} className='enemy-name'>
                                                    {kind.name}
                                                </span>
                                                <EnemyTags kind={kind} />
                                            </span>
                                            <span className='enemy-stats'>
                                                Health {kind.health} · Attack {kind.attack} ·
                                                Defense {kind.defense}
                                            </span>
                                            {abilities && (
                                                <span className='enemy-abilities'>{abilities}</span>
                                            )}
                                        </div>
                                        <div className='manage-row-actions'>
                                            <button
                                                type='button'
                                                className='button button-quiet button-small'
                                                aria-label={`Edit ${kind.name}`}
                                                ref={(button) => {
                                                    if (button)
                                                        editButtons.current.set(kind.id, button)
                                                    else editButtons.current.delete(kind.id)
                                                }}
                                                onClick={() => {
                                                    setEditing(kind.id)
                                                }}
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type='button'
                                                className='button button-quiet button-small'
                                                aria-label={`Remove ${kind.name}`}
                                                disabled={inUse}
                                                title={
                                                    inUse
                                                        ? 'An enemy of a combat or on the map is of this kind'
                                                        : undefined
                                                }
                                                onClick={() => {
                                                    focusNext.current = 'heading'
                                                    dispatch({
                                                        type: 'enemy-kind/remove',
                                                        campaignId,
                                                        kindId: kind.id
                                                    })
                                                }}
                                            >
                                                Remove
                                            </button>
                                        </div>
                                        {inUse && (
                                            <span className='lock-note enemy-kind-note'>
                                                In use: it can go once no enemy of a combat or on
                                                the map uses it.
                                            </span>
                                        )}
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                    {editing === 'new' ? (
                        <KindForm
                            label='New enemy kind'
                            initial={EMPTY}
                            onSave={(input) => {
                                dispatch({ type: 'enemy-kind/add', campaignId, kind: input })
                                close('new')
                            }}
                            onCancel={() => {
                                close('new')
                            }}
                        />
                    ) : (
                        <div className='toolbar enemy-kinds-toolbar'>
                            <button
                                ref={newButton}
                                type='button'
                                className='button button-secondary button-small'
                                disabled={full}
                                onClick={() => {
                                    setEditing('new')
                                }}
                            >
                                New enemy kind
                            </button>
                            {full && (
                                <span className='lock-note'>
                                    {MAX_ENEMY_KINDS} kinds at most: remove one first.
                                </span>
                            )}
                        </div>
                    )}
                </div>
            )}
        </section>
    )
}

export default EnemyKindsPanel
