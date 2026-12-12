import { useState } from 'react'
import { DRAW_SIZE } from '../domain/bag'
import {
    canDrawGroup,
    canExhaustInPlanning,
    canSendBack,
    combatOdds,
    MISS_TRACK_SIZE,
    missCount,
    missZone,
    type CombatEnd,
    type CombatParty,
    type MissZone,
    type RunePlace
} from '../domain/combat'
import { formatPercent } from '../domain/odds'
import { RuneType } from '../enums'
import type { FeatCardView } from '../domain/feat-deck'
import type { BagState, FeatCardId, FeatMode, HeroPlanning, PlacedRune } from '../types'
import DisplayedRune from './displayed-rune'
import { FeatLine } from './feat-line'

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
    onDraw: () => void
    onStop: () => void
    onMove: (from: RunePlace, index: number) => void
    /** Sends a rune of the last group from the feats back to the bag, once the Miss track is full. */
    onSendBack: (index: number) => void
    /** "Exhaust hero card": the card flips and the last group drawn goes back to the bag. */
    onExhaust: () => void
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
    /** "Draw 1 more feat": 1 more card from the deck, or 1 more tap in pick mode. */
    onMoreFeat: () => void
}

/** What the combat panel shows of the feat cards of the hero. */
export type CombatFeats = {
    mode: FeatMode
    /** The cards in hand: drawn in the app, or picked by the players. */
    hand: FeatCardView[]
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
    /** False once resolution has started: the cards stay as they are. */
    open: boolean
    onPick: (card: FeatCardId) => void
    onMore: () => void
}

/**
 * The feat cards of the hero: the cards in hand with their type and rune slots, the cards to pick
 * from in pick mode, and "Draw 1 more feat" for an effect that plays a feat (FAQ p.1).
 */
const FeatHand = ({ feats, open, onPick, onMore }: FeatHandProps) => {
    const { mode, hand, limit } = feats
    const picked = (card: FeatCardId) => hand.some((view) => view.id === card)
    const full = hand.length >= limit
    return (
        <section className='feat-hand' aria-label='Feat cards'>
            <div className='feat-hand-heading'>
                <h3>
                    Feat cards{' '}
                    <span className='combat-area-count'>
                        {mode === 'pick'
                            ? `${hand.length} / ${limit} picked`
                            : `${hand.length} drawn in the app`}
                    </span>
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
            {hand.length === 0 ? (
                <p className='bag-empty'>
                    {mode === 'pick'
                        ? 'Tap the feat cards you drew. Draw runes before or after.'
                        : 'No feat card left to draw.'}
                </p>
            ) : (
                <ul className='feat-list'>
                    {hand.map((view) => (
                        <FeatLine key={view.id} view={view} heroClass={feats.heroClass} />
                    ))}
                </ul>
            )}
            {mode === 'pick' && open && (
                <div className='feat-choices' role='group' aria-label='Pick your feat cards'>
                    {feats.choices.map((view, index) => {
                        const on = picked(view.id)
                        // A class card comes in 2 copies: the second copy says so to a screen reader.
                        const copy =
                            feats.choices
                                .slice(0, index)
                                .filter((other) => other.name === view.name).length + 1
                        return (
                            <button
                                key={view.id}
                                type='button'
                                className={`feat-choice${on ? ' is-on' : ''}`}
                                aria-label={copy > 1 ? `${view.name}, copy ${copy}` : undefined}
                                aria-pressed={on}
                                disabled={!on && full}
                                title={
                                    on
                                        ? 'Tap to unpick'
                                        : full
                                          ? 'Draw 1 more feat first'
                                          : undefined
                                }
                                onClick={() => {
                                    onPick(view.id)
                                }}
                            >
                                {view.name}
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
}

const TableRune = ({ rune, recent, moveLabel, onMove }: RuneProps) => {
    const className = `drawn-rune-card combat-rune ${recent ? 'is-recent' : 'is-muted'}`
    return moveLabel ? (
        <button
            type='button'
            className={`${className} is-button`}
            aria-label={moveLabel}
            title={moveLabel}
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

/** The planning of one hero in a combat: draws of 3, the feats and the Miss track. */
const CombatPanel = ({
    bag,
    planning,
    party,
    exhausted,
    onDraw,
    onStop,
    onMove,
    onSendBack,
    onExhaust,
    onResolve,
    onEnd,
    feats,
    onPickFeat,
    onMoreFeat
}: Props) => {
    const [confirming, setConfirming] = useState<CombatEnd | null>(null)
    const { phase } = party
    const over = phase !== 'planning'
    const misses = missCount(planning)
    const zone = missZone(misses)
    // The effect of the Miss track, kept when the players start resolution.
    const effect = phase === 'resolution' ? party.resolution : undefined
    const canExhaust = !effect && canExhaustInPlanning(planning, exhausted)
    const canPutBack = planning.onFeats.some((rune) => canSendBack(planning, rune))
    const odds = combatOdds(bag.inBag, planning)
    const recent = (rune: PlacedRune) => rune.group === planning.groups
    const canMove = (rune: PlacedRune) => !over && rune.type !== RuneType.Dark
    const name = (rune: PlacedRune) => rune.type.toLowerCase()
    const leftovers = planning.leftovers.length

    return (
        <section className='rune-panel combat-panel' aria-label='Combat planning'>
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Combat {party.number}</span>
                    <h2>Planning</h2>
                </div>
                <span className='panel-count'>
                    {over
                        ? 'Planning over'
                        : `${planning.groups} ${planning.groups === 1 ? 'group' : 'groups'} drawn`}
                </span>
            </div>
            <div className='combat-actions'>
                <button
                    type='button'
                    className='button button-primary'
                    disabled={!canDrawGroup(bag, planning)}
                    onClick={onDraw}
                    title='Shortcut: D'
                >
                    <span aria-hidden='true'>✦</span> Draw {DRAW_SIZE}
                </button>
                <button
                    type='button'
                    className='button button-quiet'
                    disabled={over}
                    onClick={onStop}
                >
                    Stop drawing
                </button>
                {!effect && (
                    <button
                        type='button'
                        className='button button-quiet'
                        disabled={!canExhaust}
                        onClick={onExhaust}
                        title='Shortcut: E. The hero card flips and the last runes drawn go back to the bag'
                    >
                        <span aria-hidden='true'>↶</span> Exhaust hero card
                    </button>
                )}
            </div>
            <p className='combat-status' role='status'>
                {planning.stopped
                    ? 'You stopped drawing. Planning is over.'
                    : misses >= MISS_TRACK_SIZE
                      ? canPutBack
                          ? 'The Miss track is full. Planning is over. Tap a rune of the last draw that fits no feat to put it back in the bag.'
                          : 'The Miss track is full. Planning is over.'
                      : bag.inBag.length === 0
                        ? 'The bag is empty. Stop drawing to end planning.'
                        : 'A Dark rune goes to the Miss track by itself. Tap any other rune to move it to the Miss track and back.'}
            </p>
            {party.heroes.length > 1 && (
                <p className='combat-party'>In this combat: {party.heroes.join(', ')}</p>
            )}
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
                        type='button'
                        className='button button-primary'
                        onClick={onResolve}
                        title='Shortcut: V'
                    >
                        Start resolution
                    </button>
                </div>
            )}
            {leftovers > 0 && (
                <p className='combat-leftovers'>
                    {leftovers} {leftovers === 1 ? 'rune' : 'runes'} fit nowhere and went back to
                    the bag:{' '}
                    {planning.leftovers.map((type, index) => (
                        <DisplayedRune key={`left-${index}`} type={type} size={20} />
                    ))}
                </p>
            )}
            <FeatHand
                feats={feats}
                open={phase !== 'resolution'}
                onPick={onPickFeat}
                onMore={onMoreFeat}
            />
            {!over && (
                <div className='combat-odds' aria-label='Combat odds'>
                    <div>
                        <span>Dark rune in the next {DRAW_SIZE}</span>
                        <strong>{formatPercent(odds.dark)}</strong>
                    </div>
                    <div>
                        <span>Next draw fills the Miss track</span>
                        <strong>{formatPercent(odds.fillsMissTrack)}</strong>
                    </div>
                </div>
            )}
            {effect && (
                <section className={`combat-resolution is-${effect.zone}`} aria-label='Resolution'>
                    <h3>Resolution</h3>
                    <ul className='resolution-effects'>
                        <li>{RESOLUTION_TEXT[effect.zone]}</li>
                        {effect.heroCardMiss && <li>The Miss effect of the hero card triggers</li>}
                    </ul>
                    <p className='resolution-hint'>
                        Use your feats and items, and let the enemies attack, at the table. Then end
                        the combat.
                    </p>
                </section>
            )}
            <div className='combat-areas'>
                <section className='combat-area' aria-label='On feats'>
                    <h3>
                        On feats{' '}
                        <span className='combat-area-count'>{planning.onFeats.length}</span>
                    </h3>
                    {planning.onFeats.length === 0 ? (
                        <p className='bag-empty'>Draw runes to fill your feats.</p>
                    ) : (
                        <div className='combat-rune-grid'>
                            {planning.onFeats.map((rune, index) => (
                                <TableRune
                                    key={`feat-${index}`}
                                    rune={rune}
                                    recent={recent(rune)}
                                    moveLabel={
                                        canSendBack(planning, rune)
                                            ? `Put the ${name(rune)} rune back in the bag`
                                            : canMove(rune)
                                              ? `Move the ${name(rune)} rune to the Miss track`
                                              : null
                                    }
                                    onMove={() => {
                                        if (canSendBack(planning, rune)) onSendBack(index)
                                        else onMove('feats', index)
                                    }}
                                />
                            ))}
                        </div>
                    )}
                </section>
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
                                                canMove(rune)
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
            {confirming ? (
                <div className='combat-end-confirm' role='group' aria-label='End the combat'>
                    <p>{END_TEXT[confirming].question}</p>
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
                    <button
                        type='button'
                        className={`button ${effect ? 'button-primary' : 'button-secondary'}`}
                        title='The region is free of enemies: each hero in the combat gains 1 XP'
                        onClick={() => {
                            setConfirming('victory')
                        }}
                    >
                        Enemies defeated
                    </button>
                    <button
                        type='button'
                        className='button button-quiet'
                        title='End the combat with no XP: every rune goes back in the bag'
                        onClick={() => {
                            setConfirming('over')
                        }}
                    >
                        Combat over
                    </button>
                </div>
            )}
        </section>
    )
}

export default CombatPanel
