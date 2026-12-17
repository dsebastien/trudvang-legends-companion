import { useContext, useEffect, useRef, useState } from 'react'
import {
    ATTACK_CARDS,
    attackCardLabel,
    attackOdds,
    cardsLeft,
    drawAttackCard,
    isUntouchedAttackDeck,
    percentOf,
    signedAverage
} from '../domain/attack-deck'
import { AppContext } from '../store/app-context'
import type { AttackCardKind, AttackDeckMode, Campaign } from '../types'
import FoldHeading from './fold-heading'
import { ATTACK_DECK_OPEN_KEY } from './fold-keys'
import { useDeviceFlag } from './use-device-flag'

const MODES: { mode: AttackDeckMode; label: string }[] = [
    { mode: 'record', label: 'Record my cards' },
    { mode: 'draw', label: 'Draw in the app' }
]

/** "3/12 (25%)": the cards that match, out of the cards left. */
const chance = (count: number, total: number): string =>
    `${String(count)}/${String(total)} (${percentOf(count, total)})`

const signed = (value: number): string =>
    value >= 0 ? `+${String(value)}` : `−${String(Math.abs(value))}`

/**
 * The enemy attack deck of the campaign (R p.17): the cards left, the cards revealed since the
 * last shuffle and the odds of the next card. The deck is shared by all enemies, so it belongs to
 * the campaign, not to a hero or a combat.
 */
const AttackDeckPanel = ({ campaign }: { campaign: Campaign }) => {
    const [, dispatch] = useContext(AppContext)
    const [confirming, setConfirming] = useState(false)
    const [open, setOpen] = useDeviceFlag(ATTACK_DECK_OPEN_KEY, false)
    // The button that takes the focus once the confirmation opens or closes: the button that had
    // the focus unmounts, and the focus must not fall back to the page.
    const shuffleButton = useRef<HTMLButtonElement>(null)
    const confirmButton = useRef<HTMLButtonElement>(null)
    const status = useRef<HTMLParagraphElement>(null)
    const focusNext = useRef<'shuffle' | 'confirm' | null>(null)
    useEffect(() => {
        const wanted = focusNext.current
        focusNext.current = null
        if (wanted === 'confirm') confirmButton.current?.focus()
        // A full deck disables "Shuffle deck": the focus goes to the status line then.
        else if (wanted === 'shuffle')
            (shuffleButton.current?.disabled === false ? shuffleButton : status).current?.focus()
    }, [confirming])
    const deck = campaign.attackDeck
    const left = cardsLeft(deck)
    const odds = attackOdds(deck)
    const lastCard = deck.revealed.at(-1) ?? deck.reshuffledBy

    const reveal = (kind: AttackCardKind) => {
        dispatch({ type: 'attack-deck/reveal', campaignId: campaign.id, kind })
    }
    // The random draw stays here, outside the reducer: the reducer gets the card that was drawn.
    const draw = () => {
        const kind = drawAttackCard(deck)
        if (kind) reveal(kind)
    }

    return (
        <section
            className={`rune-panel attack-deck${open ? '' : ' is-folded'}`}
            aria-labelledby='attack-deck-heading'
        >
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Whole campaign</span>
                    <FoldHeading
                        id='attack-deck-heading'
                        bodyId='attack-deck-body'
                        open={open}
                        onToggle={() => {
                            setOpen(!open)
                        }}
                    >
                        Enemy attack deck
                    </FoldHeading>
                </div>
                <span className='panel-count'>{odds.total} of 12 cards left</span>
            </div>
            {open && (
                <div id='attack-deck-body' className='fold-body'>
                    <div className='segmented' role='group' aria-label='How the cards are known'>
                        {MODES.map(({ mode, label }) => (
                            <button
                                key={mode}
                                type='button'
                                className={deck.mode === mode ? 'is-active' : ''}
                                aria-pressed={deck.mode === mode}
                                onClick={() => {
                                    dispatch({
                                        type: 'attack-deck/mode',
                                        campaignId: campaign.id,
                                        mode
                                    })
                                }}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    <label className='check-field'>
                        <input
                            type='checkbox'
                            checked={campaign.thornBeast}
                            onChange={(event) => {
                                dispatch({
                                    type: 'campaign/thorn-beast',
                                    campaignId: campaign.id,
                                    inPlay: event.target.checked
                                })
                            }}
                        />
                        Thorn Beast in play (shows the Thornroot tokens of each hero)
                    </label>
                    <p className='attack-deck-status' role='status' ref={status} tabIndex={-1}>
                        {deck.reshuffledBy !== null ? (
                            <>
                                Revealed <strong>{attackCardLabel(deck.reshuffledBy)}</strong>. The
                                deck was reshuffled: 12 cards.
                            </>
                        ) : lastCard ? (
                            <>
                                Revealed <strong>{attackCardLabel(lastCard)}</strong>.
                            </>
                        ) : (
                            'No card revealed since the last shuffle.'
                        )}
                    </p>
                    {deck.mode === 'draw' && (
                        <div className='toolbar attack-deck-draw'>
                            <button type='button' className='button button-primary' onClick={draw}>
                                Draw an attack card
                            </button>
                        </div>
                    )}
                    <div className='table-scroll'>
                        <table className='odds-table attack-deck-table'>
                            <caption className='odds-caption'>
                                {deck.mode === 'record'
                                    ? 'Reveal the physical card, then tap its kind.'
                                    : 'The app draws among the cards left.'}
                            </caption>
                            <thead>
                                <tr>
                                    <th scope='col'>Card</th>
                                    <th scope='col'>Left</th>
                                    <th scope='col'>Next card</th>
                                    {deck.mode === 'record' && <th scope='col'>Reveal</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {ATTACK_CARDS.map((card) => (
                                    <tr
                                        key={card.kind}
                                        className={left[card.kind] === 0 ? 'is-empty' : ''}
                                    >
                                        <th scope='row'>{card.label}</th>
                                        <td>
                                            {left[card.kind]}/{card.copies}
                                        </td>
                                        <td>{chance(left[card.kind], odds.total)}</td>
                                        {deck.mode === 'record' && (
                                            <td>
                                                <button
                                                    type='button'
                                                    className='button button-quiet button-small'
                                                    disabled={left[card.kind] === 0}
                                                    aria-label={`Record ${card.label}`}
                                                    onClick={() => {
                                                        reveal(card.kind)
                                                    }}
                                                >
                                                    Record
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className='table-scroll'>
                        <table className='odds-table attack-odds-table'>
                            <caption className='odds-caption'>
                                Odds of the next card, from the cards left (without replacement).
                            </caption>
                            <thead>
                                <tr>
                                    <th scope='col'>Outcome</th>
                                    <th scope='col'>Chance</th>
                                </tr>
                            </thead>
                            <tbody>
                                {odds.modifiers.map((item) => (
                                    <tr
                                        key={item.modifier}
                                        className={item.count === 0 ? 'is-empty' : ''}
                                    >
                                        <th scope='row'>Modifier {signed(item.modifier)}</th>
                                        <td>{chance(item.count, odds.total)}</td>
                                    </tr>
                                ))}
                                <tr className={odds.miss === 0 ? 'is-empty' : ''}>
                                    <th scope='row'>Miss</th>
                                    <td>{chance(odds.miss, odds.total)}</td>
                                </tr>
                                <tr className={odds.ability1 === 0 ? 'is-empty' : ''}>
                                    <th scope='row'>Ability 1 trigger</th>
                                    <td>{chance(odds.ability1, odds.total)}</td>
                                </tr>
                                <tr className={odds.ability2 === 0 ? 'is-empty' : ''}>
                                    <th scope='row'>Ability 2 trigger</th>
                                    <td>{chance(odds.ability2, odds.total)}</td>
                                </tr>
                                <tr>
                                    <th scope='row'>Reshuffle (+3 or Miss)</th>
                                    <td>{chance(odds.reshuffle, odds.total)}</td>
                                </tr>
                                <tr>
                                    <th scope='row'>Expected modifier, Miss left out</th>
                                    <td>
                                        {odds.expected === null
                                            ? '-'
                                            : signedAverage(odds.expected)}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    {deck.revealed.length > 0 && (
                        <p className='attack-deck-history'>
                            Since the last shuffle:{' '}
                            {deck.revealed.map((kind) => attackCardLabel(kind)).join(' · ')}
                        </p>
                    )}
                    {confirming ? (
                        <div
                            className='end-adventure-confirm'
                            role='group'
                            aria-label='Shuffle the deck'
                        >
                            <p>Shuffle the deck? Every revealed card goes back: 12 cards again.</p>
                            <div className='toolbar'>
                                <button
                                    ref={confirmButton}
                                    type='button'
                                    className='button button-danger button-small'
                                    onClick={() => {
                                        dispatch({
                                            type: 'attack-deck/shuffle',
                                            campaignId: campaign.id
                                        })
                                        focusNext.current = 'shuffle'
                                        setConfirming(false)
                                    }}
                                >
                                    Confirm shuffle
                                </button>
                                <button
                                    type='button'
                                    className='button button-quiet button-small'
                                    onClick={() => {
                                        focusNext.current = 'shuffle'
                                        setConfirming(false)
                                    }}
                                >
                                    Keep the deck
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className='toolbar'>
                            <button
                                ref={shuffleButton}
                                type='button'
                                className='button button-quiet button-small'
                                disabled={isUntouchedAttackDeck(deck)}
                                onClick={() => {
                                    focusNext.current = 'confirm'
                                    setConfirming(true)
                                }}
                            >
                                Shuffle deck
                            </button>
                        </div>
                    )}
                </div>
            )}
        </section>
    )
}

export default AttackDeckPanel
