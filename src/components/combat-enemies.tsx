import { useContext, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import {
    heroAttackPrefills,
    type AttackPrefill,
    type AttackPrefills
} from '../domain/attack-prefill'
import {
    abilityLine,
    attackDamage,
    bossLine,
    enemyViewsOf,
    heroesInGame,
    type EnemyView
} from '../domain/enemies'
import { canAttack, canDefend, enemyAttacksLeft } from '../domain/enemy-attacks'
import { AppContext } from '../store/app-context'
import type { Campaign, FeatCardId } from '../types'
import ChoiceChips from './choice-chips'
import EnemyAttack from './enemy-attack'
import { EnemyTags } from './enemy-kinds-panel'
import Stepper from './stepper'

/** "+1", "-2": the attack statuses that the prefills hold. */
const signed = (value: number): string => (value > 0 ? `+${value}` : String(value))

/**
 * What a card deals, with the cost of the option for an Ultimate card whose damage is one option
 * of a choice: "2 Chronicle points or 3 Earth runes: 6 damage". The app charges nothing.
 */
const optionText = (prefill: AttackPrefill): string =>
    prefill.cost ? `${prefill.cost}: ${prefill.damageText}` : prefill.damageText

/**
 * The damage that the runes on the slots of a card add (Gust Strike): "+2 for 2 Wind runes",
 * "+0, no Wind rune". The total holds it. Null for a card with no rune bonus.
 */
const runeText = (prefill: AttackPrefill): string | null => {
    const bonus = prefill.runeBonus
    if (!bonus) return null
    if (bonus.runes === 0) return `+0, no ${bonus.rune} rune`
    return `+${bonus.damage} for ${bonus.runes} ${bonus.rune} rune${bonus.runes > 1 ? 's' : ''}`
}

/**
 * Why the total holds the status token bonus of a card (Weakness Strike), or why not: "+2 for 2
 * negative status tokens", "+0, 1 negative status token, needs 2". Null for a card with no such
 * bonus.
 */
const tokenText = (prefill: AttackPrefill): string | null => {
    const bonus = prefill.tokenBonus
    if (!bonus) return null
    const tokens = `${bonus.tokens === 0 ? 'no' : bonus.tokens} ${bonus.side} status token${
        bonus.tokens === 1 ? '' : 's'
    }`
    return bonus.tokens >= bonus.atLeast
        ? `+${bonus.damage} for ${tokens}`
        : `+0, ${tokens}, needs ${bonus.atLeast}`
}

/** The text of the bonus of a card, whatever its kind. Null for a card with no bonus. */
const bonusText = (prefill: AttackPrefill): string | null => runeText(prefill) ?? tokenText(prefill)

/**
 * The accessible name of a prefill button when its text is not enough: the cost of each extra use
 * of a card that can be used again, and the copy number of the second copy of a class card.
 */
const prefillLabel = (prefill: AttackPrefill, copy: number): string | undefined => {
    if (!prefill.repeatCost && copy === 1) return undefined
    const bonus = bonusText(prefill)
    const bonusPart = bonus ? ` ${bonus}` : ''
    const repeat = prefill.repeatCost ? `, each extra use: ${prefill.repeatCost}` : ''
    const copyText = copy > 1 ? `, copy ${copy}` : ''
    return `${prefill.name} ${optionText(prefill)}${bonusPart}${repeat}${copyText}`
}

type PrefillProps = {
    prefills: AttackPrefills
    /** The card that filled the total last, if any. */
    chosenId: FeatCardId | null
    onChoose: (prefill: AttackPrefill) => void
}

/**
 * The active Attack cards of the hero, in the attack form: a tap fills the attack total with the
 * damage of the card plus the attack statuses that triggered. The players can change the total.
 */
const AttackCards = ({ prefills, chosenId, onChoose }: PrefillProps) => {
    const { statuses, cards } = prefills
    const chosen = cards.find((prefill) => prefill.id === chosenId)
    return (
        <fieldset className='attack-prefill'>
            <legend>From an active Attack card</legend>
            <div className='feat-choices'>
                {cards.map((prefill, index) => {
                    // A class card comes in 2 copies: the second copy says so to a screen reader.
                    const copy =
                        cards.slice(0, index).filter((other) => other.name === prefill.name)
                            .length + 1
                    const bonus = bonusText(prefill)
                    return (
                        <button
                            key={prefill.id}
                            type='button'
                            className={`feat-choice attack-prefill-card${
                                prefill.id === chosenId ? ' is-on' : ''
                            }`}
                            aria-label={prefillLabel(prefill, copy)}
                            aria-pressed={prefill.id === chosenId}
                            onClick={() => {
                                onChoose(prefill)
                            }}
                        >
                            <span className='attack-prefill-name'>{prefill.name}</span>{' '}
                            <span className='attack-prefill-damage'>{optionText(prefill)}</span>
                            {bonus && (
                                <>
                                    {' '}
                                    <span className='attack-prefill-damage'>{bonus}</span>
                                </>
                            )}
                            {prefill.repeatCost && (
                                <>
                                    {' '}
                                    <span className='attack-prefill-damage'>
                                        Each extra use: {prefill.repeatCost}
                                    </span>
                                </>
                            )}
                        </button>
                    )
                })}
            </div>
            {statuses !== 0 && (
                <p className='enemy-attack-note'>
                    Attack statuses {signed(statuses)} are in each total.
                </p>
            )}
            {chosen && chosen.hits > 1 && (
                <p className='enemy-attack-note'>
                    {chosen.hits} hits: attack once per hit. The total is one hit.
                </p>
            )}
            {chosen?.repeatCost && (
                <p className='enemy-attack-note'>
                    Each extra use is one more attack with the card's damage and the attack
                    statuses: pay {chosen.repeatCost} for it at the table.
                </p>
            )}
            {chosen?.adjust && (
                <p className='enemy-attack-note'>
                    {chosen.name} gives {chosen.damageText}: the total has its base number, change
                    the total to fit.
                </p>
            )}
        </fieldset>
    )
}

/** A hero who may attack: in the combat and not defeated (R p.27), with the prefills of that hero. */
type Attacker = {
    id: string
    name: string
    /** The attack totals that the active Attack cards of this hero fill. */
    prefills: AttackPrefills
}

type RowProps = {
    view: EnemyView
    /** The heroes in the game: a Boss scales with them (R p.17). */
    heroes: number
    /** The heroes who may attack, in the order of the campaign. "Attack" waits while there is none. */
    attackers: Attacker[]
    /** The hero whose panel shows the combat: the attacker when the form opens, if able. */
    characterId: string
    onAttack: (attackerId: string, total: number) => void
    onDefeat: () => void
    /** The enemy is not in this combat after all: it leaves the combat, not defeated. */
    onRemove: () => void
    /** Gives the focus to the Enemies heading: the row of a defeated enemy has no button. */
    onFallen: () => void
    /** The enemy attack of this enemy in resolution, under the row. */
    enemyAttack: ReactNode
}

/**
 * One enemy: its health left, attack and defense, and "Attack" while it stands. The attack form
 * offers the choice of the attacker when several heroes may attack, the hero of the panel first
 * and then the last hero chosen on this enemy, and the prefills of the chosen hero. "Defeat" and "Remove" wait in the "More" menu, away from
 * "Attack": each acts at once, undo takes it back.
 */
const EnemyRow = ({
    view,
    heroes,
    attackers,
    characterId,
    onAttack,
    onDefeat,
    onRemove,
    onFallen,
    enemyAttack
}: RowProps) => {
    const [typing, setTyping] = useState(false)
    // The attack total of the attacker: 0 until the players set it.
    const [total, setTotal] = useState(0)
    const [more, setMore] = useState(false)
    const [chosenId, setChosenId] = useState<FeatCardId | null>(null)
    // The last attacker the players chose on this enemy: the form opens on that hero again, for
    // a card with several hits (one attack per hit). Null, or a hero who can no longer attack
    // (defeated, out of the combat), gives the hero of the panel.
    const [chosenAttacker, setChosenAttacker] = useState<string | null>(null)
    const { enemy, kind, label, defeated } = view
    const attackButton = useRef<HTMLButtonElement>(null)
    const moreButton = useRef<HTMLButtonElement>(null)
    // Set when the form closes or the enemy is defeated: the focus goes back to "Attack", or to
    // the Enemies heading once the enemy has fallen, after the next render.
    const focusBack = useRef(false)
    useEffect(() => {
        if (!focusBack.current) return
        focusBack.current = false
        if (defeated) onFallen()
        else attackButton.current?.focus()
    })
    const nameId = `enemy-${enemy.id}`
    const moreId = `enemy-more-${enemy.id}`
    const attackerId = `attacker-${enemy.id}`
    const attacker =
        attackers.find((hero) => hero.id === chosenAttacker) ??
        attackers.find((hero) => hero.id === characterId) ??
        attackers[0]
    const damage = total === 0 ? null : attackDamage(enemy, kind, total, heroes)
    const abilities = abilityLine(kind)
    const boss = bossLine(kind, heroes)
    const close = () => {
        setTyping(false)
        setTotal(0)
        setChosenId(null)
        focusBack.current = true
    }
    const onFormKey = (event: KeyboardEvent<HTMLFormElement>) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        close()
    }
    const onMoreKey = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        setMore(false)
        moreButton.current?.focus()
    }
    return (
        <li className={`enemy-row${defeated ? ' is-defeated' : ''}`} aria-labelledby={nameId}>
            <div className='enemy-info'>
                <span className='enemy-heading'>
                    <span id={nameId} className='enemy-name'>
                        {label}
                    </span>
                    <EnemyTags kind={kind} />
                    {defeated && <span className='defeated-mark'>Defeated</span>}
                </span>
                <span className='enemy-numbers'>
                    <span>
                        Health {view.healthLeft}/{view.maxHealth}
                    </span>
                    <span>Attack {kind.attack}</span>
                    <span>Defense {kind.defense}</span>
                </span>
                {abilities && <span className='enemy-abilities'>{abilities}</span>}
                {boss && <span className='enemy-abilities'>{boss}</span>}
            </div>
            {!defeated && !typing && (
                <div className='manage-row-actions'>
                    {attacker && (
                        <button
                            ref={attackButton}
                            type='button'
                            className='button button-secondary button-small'
                            aria-label={`Attack ${label}`}
                            onClick={() => {
                                setMore(false)
                                setTyping(true)
                            }}
                        >
                            Attack
                        </button>
                    )}
                    <button
                        ref={moreButton}
                        type='button'
                        className='button button-quiet button-small'
                        aria-label={`More for ${label}`}
                        aria-expanded={more}
                        aria-controls={more ? moreId : undefined}
                        onClick={() => {
                            setMore(!more)
                        }}
                    >
                        More <span aria-hidden='true'>{more ? '▴' : '▾'}</span>
                    </button>
                </div>
            )}
            {!defeated && !typing && more && (
                <div
                    id={moreId}
                    className='enemy-more'
                    role='group'
                    aria-label={`More for ${label}`}
                    onKeyDown={onMoreKey}
                >
                    <button
                        type='button'
                        className='button button-secondary button-small'
                        aria-label={`Defeat ${label}`}
                        title='An effect defeats it at once'
                        // The menu opens on its first choice.
                        autoFocus
                        onClick={() => {
                            focusBack.current = true
                            setMore(false)
                            onDefeat()
                        }}
                    >
                        Defeat
                    </button>
                    <button
                        type='button'
                        className='button button-quiet button-small'
                        aria-label={`Remove ${label} from this combat`}
                        title='It is not in this combat: it leaves it, not defeated'
                        onClick={onRemove}
                    >
                        Remove
                    </button>
                    <span className='enemy-attack-note'>
                        Defeat: an effect defeats it. Remove: it is not in this combat; an enemy
                        from the map goes back there.
                    </span>
                </div>
            )}
            {!defeated && typing && attacker && (
                <form
                    className='enemy-attack-form'
                    aria-label={`Attack on ${label}`}
                    onKeyDown={onFormKey}
                    onSubmit={(event) => {
                        event.preventDefault()
                        if (damage === null || damage === 0) return
                        onAttack(attacker.id, total)
                        close()
                    }}
                >
                    {attackers.length > 1 && (
                        <>
                            <span className='enemy-strike-label' id={attackerId}>
                                Attacker
                            </span>
                            <ChoiceChips
                                labelledBy={attackerId}
                                name={attackerId}
                                options={attackers.map((hero) => ({
                                    value: hero.id,
                                    label: hero.name
                                }))}
                                value={attacker.id}
                                onChange={(id) => {
                                    setChosenAttacker(id)
                                    // A total that a card of the other hero filled goes with it.
                                    if (chosenId !== null) setTotal(0)
                                    setChosenId(null)
                                }}
                            />
                        </>
                    )}
                    {attacker.prefills.cards.length > 0 && (
                        <AttackCards
                            prefills={attacker.prefills}
                            chosenId={chosenId}
                            onChoose={(prefill) => {
                                setChosenId(prefill.id)
                                setTotal(prefill.total)
                            }}
                        />
                    )}
                    <div className='form-field'>
                        <span>Attack total</span>
                        <Stepper
                            label='Attack total'
                            unit='attack point'
                            value={total}
                            min={0}
                            typeable
                            autoFocus
                            onChange={(value) => {
                                setTotal(value)
                                // A total set by hand is the players' own: no card filled it.
                                setChosenId(null)
                            }}
                        />
                    </div>
                    <p className='enemy-attack-note' role='status'>
                        {damage === null
                            ? `Set the attack total of ${attacker.name}. Defense ${kind.defense} comes off.`
                            : damage === 0
                              ? `No damage: the total does not pass defense ${kind.defense}.`
                              : `${total} minus defense ${kind.defense}: ${damage} damage${
                                    damage < total - kind.defense
                                        ? `, the rest is lost (${view.healthLeft} health left)`
                                        : ''
                                }.`}
                    </p>
                    <div className='toolbar'>
                        <button
                            type='submit'
                            className='button button-primary button-small'
                            disabled={damage === null || damage === 0}
                        >
                            {damage ? `Deal ${damage} damage` : 'Deal damage'}
                        </button>
                        <button
                            type='button'
                            className='button button-quiet button-small'
                            onClick={close}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}
            {enemyAttack}
        </li>
    )
}

type Props = {
    campaign: Campaign
    combatId: string
    /** The hero whose panel shows the combat: the first choice of attacker. */
    characterId: string
}

/**
 * The enemies of a combat (R p.24): every hero of the combat fights each one. A hero attack takes
 * the attacker, any hero of the combat who is not defeated, and the attack total, typed or filled
 * from an active Attack card of that hero; the app subtracts the defense and drops the damage
 * above the health left (R p.12, p.27). Nothing shows for a combat with no enemy.
 */
const CombatEnemies = ({ campaign, combatId, characterId }: Props) => {
    const [, dispatch] = useContext(AppContext)
    const heading = useRef<HTMLHeadingElement>(null)
    const focusHeading = useRef(false)
    useEffect(() => {
        if (!focusHeading.current) return
        focusHeading.current = false
        heading.current?.focus()
    })
    const combat = campaign.combats.find((item) => item.id === combatId)
    const heroes = heroesInGame(campaign)
    const views = combat ? enemyViewsOf(campaign, combat) : []
    if (!combat || views.length === 0) return null
    const left = views.filter((view) => !view.defeated).length
    const ids = { campaignId: campaign.id, combatId }
    // A hero of the combat who is not defeated attacks (R p.27), with the prefills of that hero.
    const attackers: Attacker[] = campaign.characters
        .filter((character) => canAttack(combat, character))
        .map((character) => ({
            id: character.id,
            name: character.name,
            prefills: heroAttackPrefills(combat, character)
        }))
    // The enemies attack in resolution (R p.27): each hero of the combat who is not defeated may
    // defend.
    const resolution = combat.resolution !== undefined
    const defenders = campaign.characters.filter((character) => canDefend(combat, character))
    const attacks = enemyAttacksLeft(views, heroes)
    return (
        <section className='combat-enemies' aria-label='Enemies'>
            <h3 ref={heading} tabIndex={-1}>
                Enemies{' '}
                <span className='combat-area-count'>
                    {left === 0 ? 'All defeated' : `${left} of ${views.length} left`}
                </span>
            </h3>
            {resolution && (
                <p className='enemy-attacks-left'>
                    {attacks === 0
                        ? 'Every enemy attack is resolved.'
                        : defenders.length === 0
                          ? `Enemy attacks left: ${attacks}. Every hero of this combat is defeated.`
                          : `Enemy attacks left: ${attacks}. Choose the order (R p.27).`}
                </p>
            )}
            <ul className='enemy-list'>
                {views.map((view) => (
                    <EnemyRow
                        key={view.enemy.id}
                        view={view}
                        heroes={heroes}
                        attackers={attackers}
                        characterId={characterId}
                        onAttack={(attackerId, total) => {
                            dispatch({
                                type: 'enemy/attack',
                                ...ids,
                                enemyId: view.enemy.id,
                                characterId: attackerId,
                                total
                            })
                        }}
                        onDefeat={() => {
                            dispatch({ type: 'enemy/defeat', ...ids, enemyId: view.enemy.id })
                        }}
                        onRemove={() => {
                            // The row goes: the focus goes to the Enemies heading.
                            focusHeading.current = true
                            dispatch({ type: 'enemy/remove', ...ids, enemyId: view.enemy.id })
                        }}
                        onFallen={() => {
                            heading.current?.focus()
                        }}
                        enemyAttack={
                            resolution && (
                                <EnemyAttack
                                    campaign={campaign}
                                    combatId={combatId}
                                    view={view}
                                    heroes={heroes}
                                    defenders={defenders}
                                    characterId={characterId}
                                    onSpent={() => {
                                        heading.current?.focus()
                                    }}
                                />
                            )
                        }
                    />
                ))}
            </ul>
        </section>
    )
}

export default CombatEnemies
