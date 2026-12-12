import { DRAW_SIZE } from '../domain/bag'
import {
    canDrawGroup,
    canExhaustInPlanning,
    canSendBack,
    combatOdds,
    isPlanningOver,
    MISS_TRACK_SIZE,
    missCount,
    missZone,
    type MissZone,
    type RunePlace
} from '../domain/combat'
import { formatPercent } from '../domain/odds'
import { RuneType } from '../enums'
import type { BagState, HeroPlanning, PlacedRune } from '../types'
import DisplayedRune from './displayed-rune'

const ZONE_TEXT: Record<MissZone, string> = {
    positive: 'Positive statuses trigger',
    neutral: 'Nothing happens',
    negative: 'Negative statuses trigger'
}

/** The zone of each slot of the Miss track, as printed on the hero dashboard. */
const SLOT_ZONES: MissZone[] = Array.from({ length: MISS_TRACK_SIZE }, (_, index) =>
    missZone(index + 1)
)

type Props = {
    bag: BagState
    planning: HeroPlanning
    /** True when the hero card is exhausted. */
    exhausted: boolean
    onDraw: () => void
    onStop: () => void
    onMove: (from: RunePlace, index: number) => void
    /** Sends a rune of the last group from the feats back to the bag, once the Miss track is full. */
    onSendBack: (index: number) => void
    /** "Exhaust hero card": the card flips and the last group drawn goes back to the bag. */
    onExhaust: () => void
    /** Ends the combat with no XP: every rune goes back in the bag. */
    onEnd: () => void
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
    exhausted,
    onDraw,
    onStop,
    onMove,
    onSendBack,
    onExhaust,
    onEnd
}: Props) => {
    const over = isPlanningOver(planning)
    const misses = missCount(planning)
    const zone = missZone(misses)
    const odds = combatOdds(bag.inBag, planning)
    const recent = (rune: PlacedRune) => rune.group === planning.groups
    const canMove = (rune: PlacedRune) => !over && rune.type !== RuneType.Dark
    const name = (rune: PlacedRune) => rune.type.toLowerCase()
    const leftovers = planning.leftovers.length

    return (
        <section className='rune-panel combat-panel' aria-label='Combat planning'>
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Combat</span>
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
                <button
                    type='button'
                    className='button button-quiet'
                    disabled={!canExhaustInPlanning(planning, exhausted)}
                    onClick={onExhaust}
                    title='Shortcut: E. The hero card flips and the last runes drawn go back to the bag'
                >
                    <span aria-hidden='true'>↶</span> Exhaust hero card
                </button>
                <button
                    type='button'
                    className='button button-quiet'
                    title='End the combat with no XP: every rune goes back in the bag'
                    onClick={onEnd}
                >
                    Combat over
                </button>
            </div>
            <p className='combat-status' role='status'>
                {planning.stopped
                    ? 'You stopped drawing. Planning is over.'
                    : misses >= MISS_TRACK_SIZE
                      ? 'The Miss track is full. Planning is over. Tap a rune of the last draw that fits no feat to put it back in the bag.'
                      : bag.inBag.length === 0
                        ? 'The bag is empty. Stop drawing to end planning.'
                        : 'A Dark rune goes to the Miss track by itself. Tap any other rune to move it to the Miss track and back.'}
            </p>
            {leftovers > 0 && (
                <p className='combat-leftovers'>
                    {leftovers} {leftovers === 1 ? 'rune' : 'runes'} fit nowhere and went back to
                    the bag:{' '}
                    {planning.leftovers.map((type, index) => (
                        <DisplayedRune key={`left-${index}`} type={type} size={20} />
                    ))}
                </p>
            )}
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
                    <p className='miss-zone'>
                        At resolution: <strong>{ZONE_TEXT[zone]}</strong>
                    </p>
                </section>
            </div>
        </section>
    )
}

export default CombatPanel
