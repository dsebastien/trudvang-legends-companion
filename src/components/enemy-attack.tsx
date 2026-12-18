import { Fragment, useContext, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
    ATTACK_CARDS,
    attackCardLabel,
    canReveal,
    drawAttackCard,
    nextCardOdds
} from '../domain/attack-deck'
import {
    enemyAttackBlock,
    enemyAttackLine,
    healthLoss,
    isValidDefense,
    MAX_HERO_DEFENSE,
    triggeredAbility
} from '../domain/enemy-attacks'
import { attacksLeft, type EnemyView } from '../domain/enemies'
import { healthOf } from '../domain/health'
import { AppContext } from '../store/app-context'
import type { AttackCardKind, Campaign, CampaignCharacter } from '../types'
import ChoiceChips from './choice-chips'
import Stepper from './stepper'

type Props = {
    campaign: Campaign
    combatId: string
    view: EnemyView
    /** The heroes in the game: a Boss attacks once per hero (R p.17). */
    heroes: number
    /** The heroes of the combat who can defend: in the combat and not defeated. */
    defenders: CampaignCharacter[]
    /** The hero whose panel shows the combat: the first choice of defender. */
    characterId: string
    /** Gives the focus to the Enemies heading once the enemy has no attack left. */
    onSpent: () => void
}

/** The words of the ability the card triggers, or the modifier alone (R p.17). */
const abilityText = (view: EnemyView, card: AttackCardKind): string | null => {
    const ability = triggeredAbility(view.kind, card)
    if (!ability) return null
    return ability.words
        ? `Ability ${ability.slot}: ${ability.words}.`
        : `Ability ${ability.slot}: ${view.label} has none, the modifier only.`
}

/**
 * The enemy attack of one enemy in resolution (R p.27): the defending hero, the card of the enemy
 * attack deck (tapped or drawn in the app), the ability it triggers and the defense of the hero.
 * The app removes the attack plus the modifier minus the defense, at least 0.
 */
const EnemyAttack = ({
    campaign,
    combatId,
    view,
    heroes,
    defenders,
    characterId,
    onSpent
}: Props) => {
    const [, dispatch] = useContext(AppContext)
    const [open, setOpen] = useState(false)
    const [chosen, setChosen] = useState<string | null>(null)
    // The card the players tapped in "Record my cards".
    const [tapped, setTapped] = useState<AttackCardKind | null>(null)
    // The defense of the defending hero: 0 with no Block.
    const [defense, setDefense] = useState(0)
    // Why "Resolve the attack" did not apply: the campaign changed while the form was open.
    const [problem, setProblem] = useState<string | null>(null)
    const button = useRef<HTMLButtonElement>(null)
    const defenseNumber = useRef<HTMLButtonElement>(null)
    const left = attacksLeft(view.enemy, view.kind, heroes)
    // Set when the form closes: the focus goes back to the button, or to the Enemies heading once
    // the enemy has no attack left, after the next render. Set to 'defense' after a draw: the
    // draw button goes, and the focus goes on to the defense.
    const focusNext = useRef<'back' | 'defense' | null>(null)
    useEffect(() => {
        const wanted = focusNext.current
        focusNext.current = null
        if (wanted === 'defense') defenseNumber.current?.focus()
        else if (wanted === 'back') {
            if (left === 0) onSpent()
            else button.current?.focus()
        }
    })
    // A standing enemy that has made its attacks says so; a defeated one shows nothing.
    if (left === 0)
        return view.defeated ? null : (
            <div className='enemy-strike'>
                <span className='enemy-strike-left'>No attack left</span>
            </div>
        )
    if (defenders.length === 0) return null

    const { label, kind } = view
    const deck = campaign.attackDeck
    const defender =
        defenders.find((hero) => hero.id === chosen) ??
        defenders.find((hero) => hero.id === characterId) ??
        defenders[0]
    if (!defender) return null
    // A card drawn in the app is final: it stays on the enemy until its attack is resolved, through
    // Cancel, Escape and a reload.
    const pending = view.enemy.pending ?? null
    const card = pending ?? (deck.mode === 'record' ? tapped : null)
    const close = () => {
        setOpen(false)
        setChosen(null)
        setTapped(null)
        setDefense(0)
        setProblem(null)
        focusNext.current = 'back'
    }
    const draw = () => {
        // The random draw stays here, outside the reducer: the reducer gets the card drawn.
        const drawn = drawAttackCard(deck)
        if (!drawn) return
        dispatch({
            type: 'enemy/draw-card',
            campaignId: campaign.id,
            combatId,
            enemyId: view.enemy.id,
            card: drawn
        })
        setProblem(null)
        focusNext.current = 'defense'
    }
    const onFormKey = (event: KeyboardEvent<HTMLFormElement>) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        close()
    }

    if (!open)
        return (
            <div className='enemy-strike'>
                <button
                    ref={button}
                    type='button'
                    className='button button-secondary button-small'
                    aria-label={`It attacks: ${label}`}
                    onClick={() => {
                        setOpen(true)
                    }}
                >
                    It attacks
                </button>
                <span className='enemy-strike-left'>
                    {left === 1 ? '1 attack left' : `${left} attacks left`}
                    {pending && `, card drawn: ${attackCardLabel(pending)}`}
                </span>
            </div>
        )

    const health = healthOf(defender)
    const loss = card === null ? null : healthLoss(kind, card, defense)
    const total = card === null ? null : enemyAttackLine(kind, card)
    const ability = card === null ? null : abilityText(view, card)
    const note =
        card === null
            ? deck.mode === 'record'
                ? 'Reveal the top card of the enemy attack deck, then tap its kind.'
                : 'Draw the enemy attack card.'
            : card === 'miss'
              ? `Miss: ${defender.name} loses no health.`
              : loss === 0
                ? `No health lost: the attack does not pass defense ${defense}.`
                : `${defender.name} loses ${loss} health.${
                      health === null
                          ? ` ${defender.name} has no max health: the app tracks no health.`
                          : (loss ?? 0) >= health
                            ? ` ${defender.name} is defeated: out of this combat.`
                            : ''
                  }`
    return (
        <form
            className='enemy-attack-form enemy-strike-form'
            aria-label={`${label} attacks`}
            onKeyDown={onFormKey}
            onSubmit={(event) => {
                event.preventDefault()
                if (card === null || !isValidDefense(defense)) return
                const attack = {
                    combatId,
                    enemyId: view.enemy.id,
                    characterId: defender.id,
                    card
                }
                const block = enemyAttackBlock(campaign, attack)
                if (block !== null) {
                    // The deck or the combat changed while the form was open (an undo, a card
                    // recorded in the deck panel): the form stays open and says why.
                    setProblem(
                        block === 'card'
                            ? `The deck changed: no ${attackCardLabel(card)} card is left. Tap the card you revealed.`
                            : block === 'defender'
                              ? `${defender.name} can no longer defend: choose another hero.`
                              : `${label} can no longer attack now.`
                    )
                    return
                }
                dispatch({ type: 'enemy/attack-hero', campaignId: campaign.id, ...attack, defense })
                close()
            }}
        >
            <span className='enemy-strike-label' id={`defender-${view.enemy.id}`}>
                Defending hero
            </span>
            <ChoiceChips
                labelledBy={`defender-${view.enemy.id}`}
                name={`defender-${view.enemy.id}`}
                options={defenders.map((hero) => ({ value: hero.id, label: hero.name }))}
                value={defender.id}
                autoFocus
                onChange={(id) => {
                    setChosen(id)
                    setProblem(null)
                }}
            />
            <span className='enemy-strike-label' id={`attack-card-${view.enemy.id}`}>
                Enemy attack card
            </span>
            {pending ? null : (
                // The odds of the next card, from the cards left: a card drawn already has none.
                <p className='enemy-strike-odds' id={`attack-odds-${view.enemy.id}`}>
                    Next card:{' '}
                    {nextCardOdds(deck, kind).map((part, index) => (
                        <Fragment key={part}>
                            {index > 0 && ' · '}
                            <span className='enemy-strike-odds-part'>{part}</span>
                        </Fragment>
                    ))}
                </p>
            )}
            {pending ? null : deck.mode === 'record' ? (
                <div
                    className='feat-choices'
                    role='group'
                    aria-labelledby={`attack-card-${view.enemy.id}`}
                    aria-describedby={`attack-odds-${view.enemy.id}`}
                >
                    {ATTACK_CARDS.map(({ kind: cardKind, label: cardLabel }) => (
                        <button
                            key={cardKind}
                            type='button'
                            className={`feat-choice${card === cardKind ? ' is-on' : ''}`}
                            aria-pressed={card === cardKind}
                            disabled={!canReveal(deck, cardKind)}
                            onClick={() => {
                                setTapped(cardKind)
                                setProblem(null)
                            }}
                        >
                            {cardLabel}
                        </button>
                    ))}
                </div>
            ) : (
                <div className='toolbar'>
                    <button
                        type='button'
                        className='button button-primary button-small'
                        aria-describedby={`attack-odds-${view.enemy.id}`}
                        onClick={draw}
                    >
                        Draw the attack card
                    </button>
                </div>
            )}
            {card !== null && (
                <p className='enemy-strike-card'>
                    {pending && <>Drawn: {attackCardLabel(pending)}. </>}
                    <strong>{total}</strong>
                    {ability && <> · {ability}</>}
                </p>
            )}
            <div className='form-field'>
                <span>Defense of {defender.name}</span>
                <Stepper
                    label={`Defense of ${defender.name}`}
                    unit='defense'
                    value={defense}
                    min={0}
                    max={MAX_HERO_DEFENSE}
                    typeable
                    valueRef={defenseNumber}
                    describedBy={`defense-hint-${view.enemy.id}`}
                    onChange={setDefense}
                />
            </div>
            <p id={`defense-hint-${view.enemy.id}`} className='enemy-attack-note'>
                The total defense of the hero: Blocks and defense statuses.
            </p>
            <p className='enemy-attack-note' role='status'>
                {note}
            </p>
            {problem && (
                <p className='lock-note' role='alert'>
                    {problem}
                </p>
            )}
            <div className='toolbar'>
                <button
                    type='submit'
                    className='button button-primary button-small'
                    disabled={card === null}
                >
                    Resolve the attack
                </button>
                <button type='button' className='button button-quiet button-small' onClick={close}>
                    Cancel
                </button>
            </div>
        </form>
    )
}

export default EnemyAttack
