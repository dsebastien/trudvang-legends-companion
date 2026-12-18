import { Fragment, useEffect, useId, useRef, useState, type ReactNode, type Ref } from 'react'
import { DRAW_SIZE } from '../domain/bag'
import { attackGuessLine, runeGuessLine } from '../domain/guess-odds'
import {
    canDrawGroup,
    canExhaustInPlanning,
    canSendBack,
    combatOdds,
    featFillChance,
    MISS_TRACK_SIZE,
    missCount,
    missZone,
    movableRune,
    moveRune,
    placeTargets,
    type CombatEnd,
    type CombatParty,
    type MissZone,
    type PlaceTargets,
    type RunePlace,
    type RuneSource
} from '../domain/combat'
import { formatPercent } from '../domain/odds'
import { handKind, isActive, runeOn, sameSlot, slotAt, type HandFeat } from '../domain/rune-slots'
import type { FeatCardView } from '../domain/feat-deck'
import { discardBonusLines } from '../domain/feat-values'
import type { RuneType } from '../enums'
import type {
    AttackDeck,
    BagState,
    FeatCardId,
    FeatMode,
    HeroPlanning,
    PlacedRune,
    SlotRef
} from '../types'
import DisplayedRune from './displayed-rune'
import { FeatLine, RuneSlotIcon } from './feat-line'
import HeroCard from './hero-card'
import { modifiersLine, movedAnyTrack, statusEffectLines } from './status-text'
import { useSelectHero } from './select-hero'

const ZONE_TEXT: Record<MissZone, string> = {
    positive: 'Positive statuses trigger',
    neutral: 'Nothing happens',
    negative: 'Negative statuses trigger'
}

/** The statuses that trigger at resolution, for each zone of the Miss track (R p.20). */
const RESOLUTION_TEXT: Record<MissZone, string> = {
    positive: 'Positive statuses trigger, the permanent one included',
    neutral: 'Nothing happens',
    negative: 'Negative statuses trigger, the permanent one included'
}

const END_TEXT: Record<CombatEnd, { button: string; question: string }> = {
    victory: {
        button: 'Enemies defeated',
        question:
            'Enemies defeated? Each hero in the combat gains 1 XP, and every rune goes back in the bag.'
    },
    over: {
        button: 'Combat over',
        question: 'Combat over with enemies left? No XP, and every rune goes back in the bag.'
    }
}

/** One line under the end buttons: what each does (R p.27). */
const END_HELP: Record<CombatEnd, string> = {
    victory: 'Defeated: each hero gains 1 XP.',
    over: 'Over: no XP, the enemies left stay in the region.'
}

/** What "Combat over" does with the enemies left: they stay in the region (R p.27). */
const survivorsText = (count: number): string =>
    count === 1
        ? 'The enemy left stays on the map with its damage.'
        : `The ${count} enemies left stay on the map with their damage.`

/** The zone of each slot of the Miss track, as printed on the hero dashboard. */
const SLOT_ZONES: MissZone[] = Array.from({ length: MISS_TRACK_SIZE }, (_, index) =>
    missZone(index + 1)
)

type Props = {
    bag: BagState
    planning: HeroPlanning
    /** The combat the hero is in: its heroes, who still plans, and the effect at resolution. */
    party: CombatParty
    /** True when the hero card is exhausted. */
    exhausted: boolean
    /** The runes of a draw: 3, and 1 more for each rune Hex used (WM p.5). */
    drawSize?: number
    /** The Enemy Attack deck of the campaign, for the chances on a card that guesses its modifier. */
    attackDeck?: AttackDeck | undefined
    onDraw: () => void
    onStop: () => void
    onMove: (from: RunePlace, index: number) => void
    /**
     * A tap that places a rune to place, or moves a rune of the last group, on a free rune slot,
     * or "on a feat" with no slot data (`to` null).
     */
    onPlace: (source: RuneSource, to: SlotRef | null) => void
    /** Sends a rune of the last group from the feats back to the bag, once the Miss track is full. */
    onSendBack: (index: number) => void
    /** "Exhaust hero card": the card flips and the last group drawn goes back to the bag. */
    onExhaust: () => void
    /** "Forced exhaust" of the hero card row: the card flips, no rune goes back. */
    onForcedExhaust: () => void
    /** "Refresh" of the hero card row: the card flips back. */
    onRefresh: () => void
    /** "Start resolution": keeps the effect of each hero's Miss track and ends planning. */
    onResolve: () => void
    /**
     * Ends the combat of the hero: every rune of its heroes goes back in the bag. With the
     * enemies defeated, each hero in the combat gains 1 XP; "Combat over" gives none.
     */
    onEnd: (end: CombatEnd) => void
    /** The feat cards of the hero in this combat. */
    feats: CombatFeats
    /** A tap on a feat card in pick mode: it picks the card, or unpicks a picked one. */
    onPickFeat: (card: FeatCardId) => void
    /** "Discard" on a card in hand: it leaves the hand, and its runes stay out of the bag. */
    onDiscardFeat: (card: FeatCardId) => void
    /** "Draw 1 more feat": 1 more card from the deck, or 1 more tap in pick mode. */
    onMoreFeat: () => void
    /** The line under the heading that names the enemies of the combat. Absent: no line. */
    enemiesLine?: string | undefined
    /** The hero strip under the heading: health, Chronicle points and status chips. */
    heroStrip?: ReactNode
    /** The active item of the hero and its "Use" button, under the feat cards. */
    items?: ReactNode
    /** The enemies of the combat, with "Attack" and "Defeat", above the end of the combat. */
    enemies?: ReactNode
    /**
     * The enemies of the combat still standing. Undefined for a combat with no enemy in the app:
     * the players end it at the table. Above 0, the region is not free yet (R p.27).
     */
    enemiesLeft?: number | undefined
    /**
     * True when the hero is defeated (0 health): out of this combat, with no attack and no item
     * use, but the hero still gains the XP of "Enemies defeated" (R p.27).
     */
    out?: boolean
    /** The name of the hero, in the note of a defeated hero. */
    heroName?: string | undefined
    /** The heading of the panel, that takes the focus once a combat starts. */
    headingRef?: Ref<HTMLHeadingElement> | undefined
}

/** The steps of resolution (R p.27), shown as a reminder: the app forces no order. */
const RESOLUTION_STEPS = [
    'The Miss track effects: applied at Start resolution.',
    'Skills and Fast Attacks.',
    'Enemy attacks: a defending hero, an attack card, Blocks and Skills.',
    'The unused Attacks and Skills.',
    'Active items.'
]

/** What the combat panel shows of the feat cards of the hero. */
export type CombatFeats = {
    mode: FeatMode
    /** The cards in hand: drawn in the app, or picked by the players. */
    hand: FeatCardView[]
    /** The cards discarded from the hand in this combat, with the runes of their slots. */
    discarded: { view: FeatCardView; runes: RuneType[] }[]
    /** Every card of the hero, to pick from in pick mode. */
    choices: FeatCardView[]
    /** The cards the players may pick: 4, plus the extra feats. */
    limit: number
    heroClass: string | null
    /**
     * False in draw mode when no card is left in the deck nor in the discard pile, and in pick
     * mode when every card of the hero can already be picked.
     */
    canDrawMore: boolean
}

type FeatHandProps = {
    feats: CombatFeats
    /**
     * False once resolution has started: the cards stay as they are, folded to their name, their
     * note and their effect lines, with no "Discard" and no "Draw 1 more feat".
     */
    open: boolean
    onPick: (card: FeatCardId) => void
    onMore: () => void
    onDiscard: (card: FeatCardId) => void
    /** False while runes wait to be placed: they keep their free slots. */
    canDiscard: boolean
    /** The rune slots of each card in hand, with the runes on them. */
    slotsOf: (view: FeatCardView) => ReactNode
    /** The note of each card in hand: active, or the chance to fill it. */
    noteOf: (view: FeatCardView) => ReactNode
}

/**
 * The feat cards of the hero: the cards in hand with their type and rune slots and "Discard"
 * (WM p.5), the cards discarded, the cards to pick from in pick mode, and "Draw 1 more feat" for
 * an effect that plays a feat (FAQ p.1).
 */
const FeatHand = ({
    feats,
    open,
    onPick,
    onMore,
    onDiscard,
    canDiscard,
    slotsOf,
    noteOf
}: FeatHandProps) => {
    const { mode, hand, limit, discarded } = feats
    const picked = (card: FeatCardId) => hand.some((view) => view.id === card)
    // A discarded card took a place of the hand: it counts against the limit.
    const full = hand.length + discarded.length >= limit
    const names = cardNames(hand)
    const discardedRunes = discarded.flatMap((item) => item.runes)
    const withBonus = discarded
        .map(({ view }) => ({ view, lines: discardBonusLines(view.card) }))
        .filter((item) => item.lines.length > 0)
    const isDiscarded = (card: FeatCardId) => discarded.some((item) => item.view.id === card)
    const reasonId = useId()
    return (
        <section className='feat-hand' aria-label='Feat cards'>
            <div className='feat-hand-heading'>
                <h3>
                    Feat cards{' '}
                    {/* In resolution the cards are fixed: the count of picked cards says nothing. */}
                    {(open || discarded.length > 0) && (
                        <span className='combat-area-count'>
                            {open &&
                                (mode === 'pick'
                                    ? `${hand.length} / ${limit} picked`
                                    : `${hand.length} drawn in the app`)}
                            {discarded.length > 0 &&
                                `${open ? ', ' : ''}${discarded.length} discarded`}
                        </span>
                    )}
                </h3>
                {open && (
                    <button
                        type='button'
                        className='button button-quiet button-small'
                        disabled={!feats.canDrawMore}
                        title={
                            mode === 'pick'
                                ? 'For an effect that plays a feat: pick 1 more card'
                                : 'For an effect that plays a feat: the app draws 1 more card'
                        }
                        onClick={onMore}
                    >
                        Draw 1 more feat
                    </button>
                )}
            </div>
            {open && !canDiscard && hand.length > 0 && (
                <p id={reasonId} className='lock-note feat-discard-wait'>
                    Discard waits until every rune you drew is placed.
                </p>
            )}
            {hand.length === 0 ? (
                <p className='bag-empty'>
                    {discarded.length > 0 || !open
                        ? 'No feat card in hand.'
                        : mode === 'pick'
                          ? 'Tap the feat cards you drew. Draw runes before or after.'
                          : 'No feat card left to draw.'}
                </p>
            ) : (
                <ul className='feat-list'>
                    {hand.map((view) => (
                        <FeatLine
                            key={view.id}
                            view={view}
                            heroClass={feats.heroClass}
                            slots={slotsOf(view)}
                            note={noteOf(view)}
                            folded={!open}
                            action={
                                open && (
                                    <button
                                        type='button'
                                        className='button button-danger feat-discard'
                                        aria-label={`Discard ${names.get(view.id) ?? view.name}`}
                                        disabled={!canDiscard}
                                        aria-describedby={canDiscard ? undefined : reasonId}
                                        title='For an effect that discards a feat: the runes on its slots stay out of the bag until the combat ends'
                                        onClick={() => {
                                            onDiscard(view.id)
                                        }}
                                    >
                                        Discard
                                    </button>
                                )
                            }
                        />
                    ))}
                </ul>
            )}
            {discarded.length > 0 && (
                <p className='feat-discarded'>
                    Discarded: {discarded.map((item) => item.view.name).join(', ')}.
                    {discardedRunes.length > 0 && (
                        <>
                            {' '}
                            Their runes stay out of the bag until the combat ends:{' '}
                            {discardedRunes.map((type, index) => (
                                <DisplayedRune key={`discarded-${index}`} type={type} size={18} />
                            ))}
                        </>
                    )}
                </p>
            )}
            {withBonus.length > 0 && (
                <>
                    <ul className='feat-discard-bonuses' aria-label='Discard bonuses'>
                        {withBonus.map(({ view, lines }) => (
                            <li key={view.id} className='feat-discard-bonus'>
                                <span className='feat-name'>
                                    {view.name}
                                    {view.level === 'Ultimate' ? '' : ` ${view.level}`}
                                </span>
                                {lines.map((line) => (
                                    <span key={line} className='feat-effect'>
                                        {line}
                                    </span>
                                ))}
                            </li>
                        ))}
                    </ul>
                    <p className='feat-discard-bonus-note'>
                        Nothing is applied here: apply each bonus at the table.
                    </p>
                </>
            )}
            {mode === 'pick' && open && (
                <div className='feat-choices' role='group' aria-label='Pick your feat cards'>
                    {feats.choices.map((view, index) => {
                        const on = picked(view.id)
                        // A discarded card is in the discard pile: it is not picked again.
                        const out = !on && isDiscarded(view.id)
                        // A class card comes in 2 copies: the second copy says so to a screen reader.
                        const copy =
                            feats.choices
                                .slice(0, index)
                                .filter((other) => other.name === view.name).length + 1
                        const label = `${copy > 1 ? `${view.name}, copy ${copy}` : view.name}${out ? ' (discarded)' : ''}`
                        return (
                            <button
                                key={view.id}
                                type='button'
                                className={`feat-choice${on ? ' is-on' : ''}${out ? ' is-discarded' : ''}`}
                                aria-label={label}
                                aria-pressed={on}
                                disabled={out || (!on && full)}
                                title={
                                    on
                                        ? 'Tap to unpick'
                                        : out
                                          ? 'Discarded in this combat'
                                          : full
                                            ? 'Draw 1 more feat first'
                                            : undefined
                                }
                                onClick={() => {
                                    onPick(view.id)
                                }}
                            >
                                {view.name}
                                {out && ' (discarded)'}
                            </button>
                        )
                    })}
                </div>
            )}
        </section>
    )
}

type RuneProps = {
    rune: PlacedRune
    recent: boolean
    /** The label of the tap, or null when the rune cannot move. */
    moveLabel: string | null
    onMove: () => void
    /** Set when a tap chooses the rune, to place it on a slot: true while it is chosen. */
    chosen?: boolean | undefined
}

const TableRune = ({ rune, recent, moveLabel, onMove, chosen }: RuneProps) => {
    const className = `drawn-rune-card combat-rune ${recent ? 'is-recent' : 'is-muted'}`
    return moveLabel ? (
        <button
            type='button'
            className={`${className} is-button${chosen ? ' is-chosen' : ''}`}
            aria-label={moveLabel}
            title={moveLabel}
            aria-pressed={chosen}
            onClick={onMove}
        >
            <DisplayedRune type={rune.type} size={40} />
        </button>
    ) : (
        <div className={className}>
            <DisplayedRune type={rune.type} size={40} />
        </div>
    )
}

/** The name of each card in hand for the labels: a second copy of a class card says so. */
const cardNames = (hand: FeatCardView[]): Map<FeatCardId, string> =>
    new Map(
        hand.map((view, index) => {
            const copy = hand.slice(0, index).filter((other) => other.name === view.name).length
            return [view.id, copy > 0 ? `${view.name}, copy ${copy + 1}` : view.name]
        })
    )

type SlotsProps = {
    view: FeatCardView
    planning: HeroPlanning
    name: string
    /** The rune chosen to place or to move, and where it may go. */
    selection: RuneSource | null
    hand: readonly HandFeat[]
    targets: PlaceTargets
    /** True when a rune of the last group on a slot may move to another slot. */
    canMoveFrom: (index: number) => boolean
    onSelect: (source: RuneSource) => void
    onPlace: (to: SlotRef) => void
}

/**
 * The rune slots of a card in hand in planning: a rune on a slot, a free slot that the chosen
 * rune may take (a button), or an empty slot. A rune of the last group is a button: a tap chooses
 * it, to move it to another free slot.
 */
const PlanningSlots = ({
    view,
    planning,
    name,
    selection,
    hand,
    targets,
    canMoveFrom,
    onSelect,
    onPlace
}: SlotsProps) => {
    if (!view.card) return null
    const chosen = selection ? movableRune(planning, hand, selection) : undefined
    return (
        <span className='rune-slots'>
            {view.card.slots.map((accepts, slot) => {
                const ref = { card: view.id, slot }
                const where = `${name}, slot ${slot + 1}`
                const rune = runeOn(planning, ref)
                if (rune) {
                    const index = planning.onFeats.indexOf(rune)
                    const label = `${rune.type.toLowerCase()} rune on ${where}`
                    if (!canMoveFrom(index))
                        return (
                            <span key={slot} className='rune-slot is-filled'>
                                <DisplayedRune type={rune.type} size={22} />
                            </span>
                        )
                    const on = selection?.from === 'feats' && selection.index === index
                    return (
                        <button
                            key={slot}
                            type='button'
                            className={`rune-slot is-filled is-button${on ? ' is-chosen' : ''}`}
                            aria-label={`Move the ${label}`}
                            title={`Move the ${label}`}
                            aria-pressed={on}
                            onClick={() => {
                                onSelect({ from: 'feats', index })
                            }}
                        >
                            <DisplayedRune type={rune.type} size={22} decorative />
                        </button>
                    )
                }
                if (chosen && targets.slots.some((target) => sameSlot(target, ref))) {
                    const label = `Place the ${chosen.type.toLowerCase()} rune on ${where}`
                    return (
                        <button
                            key={slot}
                            type='button'
                            className={`rune-slot is-target is-button${accepts.length > 1 ? ' is-dual' : ''}`}
                            aria-label={label}
                            title={label}
                            onClick={() => {
                                onPlace(ref)
                            }}
                        >
                            {accepts.map((type) => (
                                <DisplayedRune key={type} type={type} size={22} decorative />
                            ))}
                        </button>
                    )
                }
                return <RuneSlotIcon key={slot} slot={accepts} size={22} />
            })}
        </span>
    )
}

/** "In this combat: Volgr · Lydana": each name selects that hero; the hero shown is marked. */
const CombatMembers = ({ party }: { party: CombatParty }) => {
    const select = useSelectHero(party.campaignId)
    const labelId = useId()
    return (
        <p className='combat-party' role='group' aria-labelledby={labelId}>
            <span id={labelId}>In this combat</span>:{' '}
            {party.members.map((member, index) => (
                <Fragment key={member.id}>
                    {index > 0 && <span aria-hidden='true'> · </span>}
                    <button
                        type='button'
                        className='combat-party-hero'
                        aria-current={member.id === party.characterId ? 'true' : undefined}
                        onClick={() => {
                            select(member.id)
                        }}
                    >
                        {member.name}
                    </button>
                </Fragment>
            ))}
        </p>
    )
}

/**
 * The combat of one hero. In planning: draws of 3, the feats and the Miss track. In resolution: the
 * Miss track effects, the enemies, the feat cards folded, the items, then the end of the combat.
 */
const CombatPanel = ({
    bag,
    planning,
    party,
    exhausted,
    drawSize = DRAW_SIZE,
    attackDeck,
    onDraw,
    onStop,
    onMove,
    onPlace,
    onSendBack,
    onExhaust,
    onForcedExhaust,
    onRefresh,
    onResolve,
    onEnd,
    feats,
    onPickFeat,
    onMoreFeat,
    onDiscardFeat,
    heroStrip,
    enemiesLine,
    items,
    enemies,
    enemiesLeft,
    out = false,
    heroName,
    headingRef
}: Props) => {
    const [confirming, setConfirming] = useState<CombatEnd | null>(null)
    const endHelpId = useId()
    const panelRef = useRef<HTMLElement>(null)
    const drawRef = useRef<HTMLButtonElement>(null)
    // After "Exhaust hero card" its button turns disabled: focus goes to "Draw 3", else the heading.
    const refocus = useRef(false)
    const [chosen, setChosen] = useState<RuneSource | null>(null)
    const { phase } = party
    const over = phase !== 'planning'
    const hand: HandFeat[] = feats.hand.map((view) => ({
        id: view.id,
        slots: view.card?.slots ?? null
    }))
    const kind = handKind(hand)
    const names = cardNames(feats.hand)
    const waiting = planning.toPlace
    // The rune chosen to place or to move: the rune tapped last, else the first rune to place.
    const selection: RuneSource | null =
        chosen && movableRune(planning, hand, chosen)
            ? chosen
            : waiting.length > 0
              ? { from: 'toPlace', index: 0 }
              : null
    const targets: PlaceTargets = selection
        ? placeTargets(planning, hand, selection)
        : { slots: [], onFeat: false }
    const place = (to: SlotRef | null) => {
        if (!selection) return
        setChosen(null)
        onPlace(selection, to)
    }
    const canMoveFrom = (index: number) =>
        !over && movableRune(planning, hand, { from: 'feats', index }) !== undefined
    // The feats with no known slot: a rune with no slot, or on a slot of a card no longer known.
    const looseRunes = planning.onFeats
        .map((rune, index) => ({ rune, index }))
        .filter(({ rune }) => !rune.on || !slotAt(hand, rune.on))
    const hasSlotTarget = (index: number) =>
        placeTargets(planning, hand, { from: 'feats', index }).slots.length > 0
    const isChosenLoose = (index: number) =>
        selection?.from === 'feats' && selection.index === index
    // The rune "on a feat" with no slot that a tap chose, to place it on a slot.
    const chosenLoose = looseRunes.find(
        ({ rune, index }) => !rune.on && isChosenLoose(index) && hasSlotTarget(index)
    )
    const showFeatOdds = !over && waiting.length === 0 && bag.inBag.length > 0
    // The chance of each guess, on a card that asks for one: the bag as it is now, or the deck.
    const guessLine = (view: FeatCardView): string | null => {
        const guess = view.card?.values?.guess
        if (guess === 'rune') return runeGuessLine(bag.inBag)
        if (guess === 'attack-modifier') return attackDeck ? attackGuessLine(attackDeck) : null
        return null
    }
    const fillNote = (view: FeatCardView): ReactNode => {
        const feat = hand.find((item) => item.id === view.id)
        if (!feat?.slots) return null
        if (isActive(planning, feat)) return <span className='feat-active'>Active</span>
        if (!showFeatOdds) return null
        const chance = featFillChance(bag.inBag, planning, feat, drawSize)
        return (
            <span className='feat-odds'>
                {chance === null
                    ? 'Needs more draws'
                    : `Next Draw ${String(drawSize)} fills it: ${formatPercent(chance)}`}
            </span>
        )
    }
    const noteOf = (view: FeatCardView): ReactNode => {
        const fill = fillNote(view)
        const guess = guessLine(view)
        if (!guess) return fill
        return (
            <>
                {fill}
                <span className='feat-odds feat-guess-odds'>{guess}</span>
            </>
        )
    }
    const slotsOf = (view: FeatCardView): ReactNode => (
        <PlanningSlots
            view={view}
            planning={planning}
            name={names.get(view.id) ?? view.name}
            selection={selection}
            hand={hand}
            targets={targets}
            canMoveFrom={canMoveFrom}
            onSelect={setChosen}
            onPlace={place}
        />
    )
    const misses = missCount(planning)
    const zone = missZone(misses)
    // The hero stopped, or the Miss track is full: Draw and Stop drawing do nothing more.
    const planningDone = planning.stopped || misses >= MISS_TRACK_SIZE
    // "Draw 3" and "Stop drawing" unmount when planning ends: the focus would drop to the page.
    // It goes to the next useful control: Exhaust hero card, Start resolution, else the heading.
    const resolveRef = useRef<HTMLButtonElement>(null)
    const wasDone = useRef(planningDone)
    useEffect(() => {
        const justEnded = planningDone && !wasDone.current
        wasDone.current = planningDone
        if (!justEnded) return
        const active = document.activeElement
        if (active && active !== document.body) return
        // The exhaust button lives in the hero card row: find it in the panel by its name.
        const exhaust = Array.from(panelRef.current?.querySelectorAll('button') ?? []).find(
            (button) => button.textContent.includes('Exhaust hero card')
        )
        const target = [exhaust, resolveRef.current].find((button) => button && !button.disabled)
        ;(target ?? panelRef.current?.querySelector('h2'))?.focus({ preventScroll: true })
    }, [planningDone])
    // The effect of the Miss track, kept when the players start resolution.
    const effect = phase === 'resolution' ? party.resolution : undefined
    // The status effects kept at the start of resolution (none in a combat saved before them).
    const totals = effect?.statuses
    const statusLines = totals ? statusEffectLines(totals, effect.moved) : []
    const moved = movedAnyTrack(effect?.moved)
    const modifiers = totals !== undefined && (totals.attack !== 0 || totals.defense !== 0)
    const modifiersText = totals ? modifiersLine(totals) : null
    const canExhaust = !effect && canExhaustInPlanning(planning, exhausted)
    const canPutBack = planning.onFeats.some((rune) => canSendBack(planning, rune))
    const odds = combatOdds(bag.inBag, planning, hand, drawSize)
    const recent = (rune: PlacedRune) => rune.group === planning.groups
    const canMove = (from: RunePlace, index: number) =>
        moveRune(bag, planning, from, index, hand).planning !== planning
    const name = (rune: PlacedRune) => rune.type.toLowerCase()
    const leftovers = planning.leftovers.length
    // In resolution, the panel keeps what the table resolves: the planning controls go.
    const resolving = phase === 'resolution'
    const exhaustAndRefocus = () => {
        onExhaust()
        refocus.current = true
    }
    useEffect(() => {
        if (!refocus.current) return
        refocus.current = false
        const draw = drawRef.current
        if (draw && !draw.disabled) draw.focus()
        else panelRef.current?.querySelector<HTMLElement>('h2')?.focus()
    }, [planning])

    const featHand = (
        <FeatHand
            feats={feats}
            open={!resolving}
            onPick={onPickFeat}
            onMore={onMoreFeat}
            onDiscard={onDiscardFeat}
            canDiscard={waiting.length === 0}
            slotsOf={slotsOf}
            noteOf={noteOf}
        />
    )
    const effects = effect && (
        <section className={`combat-resolution is-${effect.zone}`} aria-label='Miss track effects'>
            <h3>Miss track effects</h3>
            <ul className='resolution-effects'>
                <li>{RESOLUTION_TEXT[effect.zone]}</li>
                {statusLines.map((line) => (
                    <li key={line}>{line}</li>
                ))}
                {effect.heroCardMiss && <li>The Miss effect of the hero card triggers</li>}
            </ul>
            {modifiersText && (
                <p className='resolution-modifiers' aria-label='Modifiers of the round'>
                    {modifiersText}
                </p>
            )}
            {moved && (
                <p className='resolution-hint'>
                    Health and Chronicle points are already on the tracks.
                </p>
            )}
            {modifiers && (
                <p className='resolution-hint'>
                    Attack and defense count for Attacks and Blocks only, not for Personalities,
                    Companions or Items.
                </p>
            )}
            <details className='resolution-steps-fold'>
                <summary>Resolution steps (R p.27)</summary>
                <ol className='resolution-steps' aria-label='Steps of resolution'>
                    {RESOLUTION_STEPS.map((step) => (
                        <li key={step}>{step}</li>
                    ))}
                </ol>
                <p className='resolution-hint'>In the order your table needs.</p>
            </details>
        </section>
    )
    const leftoversLine = leftovers > 0 && (
        <p className='combat-leftovers'>
            {leftovers} {leftovers === 1 ? 'rune' : 'runes'} fit nowhere and went back to the bag:{' '}
            {planning.leftovers.map((type, index) => (
                <DisplayedRune key={`left-${index}`} type={type} size={20} />
            ))}
        </p>
    )

    return (
        <section
            ref={panelRef}
            className='rune-panel combat-panel'
            aria-label={resolving ? 'Combat resolution' : 'Combat planning'}
        >
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Combat {party.number}</span>
                    <h2
                        ref={(element) => {
                            ownHeading.current = element
                            if (typeof headingRef === 'function') headingRef(element)
                            else if (headingRef) headingRef.current = element
                        }}
                        tabIndex={-1}
                    >
                        {resolving ? 'Resolution' : 'Planning'}
                    </h2>
                </div>
                {!resolving && (
                    <span className='panel-count'>
                        {over
                            ? 'Planning over'
                            : `${planning.groups} ${planning.groups === 1 ? 'group' : 'groups'} drawn`}
                    </span>
                )}
            </div>
            {enemiesLine && <p className='combat-enemies-line'>{enemiesLine}</p>}
            {heroStrip}
            {!resolving && !planningDone && (
                <div className='combat-actions'>
                    <button
                        type='button'
                        ref={drawRef}
                        className='button button-primary'
                        disabled={!canDrawGroup(bag, planning)}
                        onClick={onDraw}
                        title='Shortcut: D'
                    >
                        <span aria-hidden='true'>✦</span> Draw {drawSize}
                    </button>
                    <button
                        type='button'
                        className='button button-quiet'
                        disabled={over || waiting.length > 0}
                        onClick={onStop}
                    >
                        Stop drawing
                    </button>
                </div>
            )}
            <HeroCard
                exhausted={exhausted}
                onForcedExhaust={onForcedExhaust}
                onRefresh={onRefresh}
                combat={{
                    exhaust: effect
                        ? undefined
                        : { enabled: canExhaust, onClick: exhaustAndRefocus }
                }}
            />
            <p className='combat-status' role='status'>
                {resolving
                    ? canPutBack
                        ? 'The Miss track is full. Under On feats, tap a rune of the last draw that fits no feat to put it back in the bag.'
                        : null
                    : waiting.length > 0
                      ? 'Place each rune you drew on a free slot it fits. Draw 3 and Stop drawing wait until every rune is placed.'
                      : planning.stopped
                        ? 'You stopped drawing. Planning is over.'
                        : misses >= MISS_TRACK_SIZE
                          ? canPutBack
                              ? 'The Miss track is full. Planning is over. Tap a rune of the last draw that fits no feat to put it back in the bag.'
                              : 'The Miss track is full. Planning is over.'
                          : bag.inBag.length === 0
                            ? 'The bag is empty. Stop drawing to end planning.'
                            : kind === 'known'
                              ? 'A Dark rune, or a rune that fits no free slot of your feats, goes to the Miss track by itself.'
                              : kind === 'mixed'
                                ? 'A Dark rune goes to the Miss track by itself. A rune that fits no free slot goes on a feat with no slot data: tap it to move it to the Miss track and back.'
                                : 'A Dark rune goes to the Miss track by itself. Tap any other rune to move it to the Miss track and back.'}
            </p>
            {out && (
                <p className='combat-out' role='status'>
                    <strong>Defeated: out of this combat.</strong> {heroName ?? 'This hero'} makes
                    no more attacks and uses no items, but still gains the XP of Enemies defeated (R
                    p.27).
                </p>
            )}
            {party.members.length > 1 && <CombatMembers party={party} />}
            {phase === 'waiting' && (
                <p className='combat-waiting'>
                    Resolution can start when every hero in this combat has stopped or has a full
                    Miss track. Still planning: {party.stillPlanning.join(', ')}.
                    {canExhaust &&
                        ' Exhaust hero card still takes the last runes back and opens planning again.'}
                </p>
            )}
            {phase === 'ready' && (
                <div className='combat-ready'>
                    <p className='combat-waiting'>
                        Every hero in this combat is done planning.
                        {canExhaust &&
                            ' Exhaust hero card still takes the last runes back and opens planning again.'}{' '}
                        Start resolution when the whole party is ready: the effects of the Miss
                        tracks are kept then.
                    </p>
                    <button
                        ref={resolveRef}
                        type='button'
                        className='button button-primary'
                        onClick={onResolve}
                        title='Shortcut: V'
                    >
                        Start resolution
                    </button>
                </div>
            )}
            {!resolving && leftoversLine}
            {resolving && effects}
            {resolving && enemies}
            {waiting.length > 0 && (
                <div className='runes-to-place' role='group' aria-label='Runes to place'>
                    <p>Tap a rune, then a free slot it fits on your feat cards.</p>
                    <div className='combat-rune-grid'>
                        {waiting.map((rune, index) => {
                            const on = selection?.from === 'toPlace' && selection.index === index
                            return (
                                <button
                                    key={`place-${index}`}
                                    type='button'
                                    className={`drawn-rune-card combat-rune is-button is-recent${on ? ' is-chosen' : ''}`}
                                    aria-label={`${rune.type} rune to place`}
                                    title={`${rune.type} rune to place`}
                                    aria-pressed={on}
                                    onClick={() => {
                                        setChosen({ from: 'toPlace', index })
                                    }}
                                >
                                    <DisplayedRune type={rune.type} size={40} decorative />
                                </button>
                            )
                        })}
                    </div>
                    {targets.onFeat && selection && (
                        <button
                            type='button'
                            className='button button-quiet button-small'
                            onClick={() => {
                                place(null)
                            }}
                        >
                            Put the {movableRune(planning, hand, selection)?.type.toLowerCase()}{' '}
                            rune on a feat with no slot data
                        </button>
                    )}
                </div>
            )}
            {featHand}
            {items}
            {resolving && leftoversLine}
            {!over && (
                <div className='combat-odds' aria-label='Combat odds'>
                    <div>
                        <span>Dark rune in the next Draw {drawSize}</span>
                        <strong>{formatPercent(odds.dark)}</strong>
                    </div>
                    {/* The runes that wait take free slots: the odds wait for them, as the feat odds do. */}
                    {waiting.length === 0 && (
                        <div>
                            <span>Next Draw {drawSize} fills the Miss track</span>
                            <strong>{formatPercent(odds.fillsMissTrack)}</strong>
                        </div>
                    )}
                </div>
            )}
            <div className='combat-areas'>
                {/* In resolution the feat cards fold: "On feats" shows the runes with no slot only. */}
                {(!resolving || looseRunes.length > 0) && (
                    <section className='combat-area' aria-label='On feats'>
                        <h3>
                            On feats{' '}
                            <span className='combat-area-count'>{planning.onFeats.length}</span>
                        </h3>
                        {looseRunes.length === 0 ? (
                            <p className='bag-empty'>
                                {kind === 'none'
                                    ? 'Draw runes to fill your feats.'
                                    : 'The runes on rune slots show on the feat cards.'}
                            </p>
                        ) : (
                            <div className='combat-rune-grid'>
                                {looseRunes.map(({ rune, index }) => {
                                    const back = canSendBack(planning, rune)
                                    // A rune with a free slot it fits: a tap chooses it, as a rune to
                                    // place. Otherwise a tap moves it to the Miss track.
                                    // A rune on a card that lost its slot data stays where it is.
                                    const toSlot = !back && !rune.on && hasSlotTarget(index)
                                    return (
                                        <TableRune
                                            key={`feat-${index}`}
                                            rune={rune}
                                            recent={recent(rune)}
                                            chosen={toSlot ? isChosenLoose(index) : undefined}
                                            moveLabel={
                                                back
                                                    ? `Put the ${name(rune)} rune back in the bag`
                                                    : toSlot
                                                      ? `Choose the ${name(rune)} rune to place it on a slot`
                                                      : canMove('feats', index)
                                                        ? `Move the ${name(rune)} rune to the Miss track`
                                                        : null
                                            }
                                            onMove={() => {
                                                if (back) onSendBack(index)
                                                else if (toSlot) setChosen({ from: 'feats', index })
                                                else onMove('feats', index)
                                            }}
                                        />
                                    )
                                })}
                            </div>
                        )}
                        {chosenLoose && canMove('feats', chosenLoose.index) && (
                            <button
                                type='button'
                                className='button button-quiet button-small loose-to-miss'
                                onClick={() => {
                                    setChosen(null)
                                    onMove('feats', chosenLoose.index)
                                }}
                            >
                                Move the {name(chosenLoose.rune)} rune to the Miss track
                            </button>
                        )}
                    </section>
                )}
                <section className={`combat-area miss-track is-${zone}`} aria-label='Miss track'>
                    <h3>
                        Miss track{' '}
                        <span className='combat-area-count'>
                            {misses} / {MISS_TRACK_SIZE}
                        </span>
                    </h3>
                    <div className='miss-slots'>
                        {SLOT_ZONES.map((slotZone, index) => {
                            const rune = planning.missTrack[index]
                            return (
                                <div key={`slot-${index}`} className={`miss-slot is-${slotZone}`}>
                                    {rune && (
                                        <TableRune
                                            rune={rune}
                                            recent={recent(rune)}
                                            moveLabel={
                                                canMove('miss', index)
                                                    ? `Move the ${name(rune)} rune back to the feats`
                                                    : null
                                            }
                                            onMove={() => {
                                                onMove('miss', index)
                                            }}
                                        />
                                    )}
                                </div>
                            )
                        })}
                    </div>
                    {!effect && (
                        <p className='miss-zone'>
                            At resolution: <strong>{ZONE_TEXT[zone]}</strong>
                        </p>
                    )}
                </section>
            </div>
            {!resolving && enemies}
            {enemiesLeft === 0 && !confirming && (
                <p className='combat-free' role='status'>
                    Every enemy is defeated: the region is free. End the combat with Enemies
                    defeated: each hero in the combat gains 1 XP.
                </p>
            )}
            {confirming ? (
                <div className='combat-end-confirm' role='group' aria-label='End the combat'>
                    <p>
                        {END_TEXT[confirming].question}
                        {confirming === 'over' && enemiesLeft !== undefined && enemiesLeft > 0
                            ? ` ${survivorsText(enemiesLeft)}`
                            : ''}
                    </p>
                    <div className='toolbar'>
                        <button
                            type='button'
                            className={`button button-small ${confirming === 'victory' ? 'button-primary' : 'button-danger'}`}
                            onClick={() => {
                                setConfirming(null)
                                onEnd(confirming)
                            }}
                        >
                            Confirm {END_TEXT[confirming].button.toLowerCase()}
                        </button>
                        <button
                            type='button'
                            className='button button-quiet button-small'
                            onClick={() => {
                                setConfirming(null)
                            }}
                        >
                            Keep fighting
                        </button>
                    </div>
                </div>
            ) : (
                <div className='combat-end' role='group' aria-label='End of the combat'>
                    {/* While an enemy of the app stands, the region is not free (R p.27). */}
                    {(enemiesLeft === undefined || enemiesLeft === 0) && (
                        <button
                            type='button'
                            className={`button ${effect || enemiesLeft === 0 ? 'button-primary' : 'button-secondary'}`}
                            title='The region is free of enemies: each hero in the combat gains 1 XP'
                            aria-describedby={endHelpId}
                            onClick={() => {
                                setConfirming('victory')
                            }}
                        >
                            Enemies defeated
                        </button>
                    )}
                    <button
                        type='button'
                        className='button button-quiet'
                        title='End the combat with no XP: every rune goes back in the bag'
                        aria-describedby={endHelpId}
                        onClick={() => {
                            setConfirming('over')
                        }}
                    >
                        Combat over
                    </button>
                    <p id={endHelpId} className='combat-end-help'>
                        {enemiesLeft === undefined || enemiesLeft === 0
                            ? `${END_HELP.victory} ${END_HELP.over}`
                            : END_HELP.over}
                    </p>
                </div>
            )}
        </section>
    )
}

export default CombatPanel
