import { useContext, useEffect, useId, useRef, useState, type SubmitEvent } from 'react'
import { CharacterName } from '../enums'
import { CLASSES } from '../data/feats'
import { newId, nowIso } from '../domain/campaign'
import {
    canChooseUltimate,
    canLevelUp,
    changeXp,
    chooseUltimate,
    classOf,
    featCard,
    featName,
    featSummary,
    heroLevel,
    isHeroSlot,
    levelUp,
    otherHeroesOfClass,
    renameFeat,
    ultimateCard,
    ultimateCards,
    upgradeableFeats,
    XP_PER_LEVEL
} from '../domain/progress'
import { isFullFeatDeck } from '../domain/feat-deck'
import { typeLabel } from '../domain/feat-values'
import { AppContext } from '../store/app-context'
import type { CampaignCharacter, FeatSlot, Progress, UndoKind } from '../types'
import ClassIcon from './class-icon'
import { FeatValuesText, RuneSlots } from './feat-line'
import { useDeviceFlag } from './use-device-flag'
import { formatDate } from './utils'

type Props = {
    campaignId: string
    character: CampaignCharacter
    /** True when the hero is in a combat: the feat deck waits for its end. */
    inCombat: boolean
}

const NEXT_LABEL = { I: 'II', II: 'Legendary', Legendary: '' } as const

/** The local storage key of the open state of the panel, on this device only. */
export const FEATS_OPEN_KEY = 'trudvang-legends-companion:feats-open'

/** XP, feat levels, level ups and the Ultimate feat of one hero. */
const ProgressPanel = ({ campaignId, character, inCombat }: Props) => {
    const [data, dispatch] = useContext(AppContext)
    const warningId = useId()
    const [editing, setEditing] = useState(false)
    const [resetting, setResetting] = useState(false)
    const [ultimateName, setUltimateName] = useState('')
    // Folded by default, in and out of a combat: the feats take a page at 390 px.
    const [open, setOpen] = useDeviceFlag(FEATS_OPEN_KEY, false)
    const { progress, template } = character
    const ids = { campaignId, characterId: character.id }
    const heroClass = classOf(progress, template)
    const sameClass = otherHeroesOfClass(
        data.campaigns.find((campaign) => campaign.id === campaignId)?.characters ?? [],
        character.id,
        heroClass
    )
    const upgradeable = canLevelUp(progress) ? upgradeableFeats(progress) : []
    const choices = ultimateCards(progress, template)
    const takenUltimate = ultimateCard(progress, template)
    const ultimateOpen = canChooseUltimate(progress)
    // "Level up" and "Choose Ultimate" leave with the folded line: the focus goes to what they open.
    const levelUpNotice = useRef<HTMLParagraphElement>(null)
    const ultimateHeading = useRef<HTMLHeadingElement>(null)
    const nextFocus = useRef<'level-up' | 'ultimate' | null>(null)
    useEffect(() => {
        const target =
            nextFocus.current === 'level-up' ? levelUpNotice.current : ultimateHeading.current
        if (nextFocus.current !== null) target?.focus()
        nextFocus.current = null
    })

    const openAt = (target: 'level-up' | 'ultimate') => {
        nextFocus.current = target
        setOpen(true)
    }

    const save = (next: Progress, undoKind?: UndoKind) => {
        dispatch({ type: 'character/progress', ...ids, progress: next, undoKind })
    }

    const upgrade = (slot: FeatSlot) => {
        const feat = progress.feats.find((item) => item.slot === slot)
        if (!feat) return
        save(
            levelUp(
                progress,
                slot,
                { id: newId(), at: nowIso() },
                featName(feat, progress, template)
            ),
            'level-up'
        )
    }

    const takeUltimate = (name: string) => {
        save(chooseUltimate(progress, name, { id: newId(), at: nowIso() }), 'ultimate')
        setUltimateName('')
    }

    const submitUltimate = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (ultimateName.trim() !== '') takeUltimate(ultimateName)
    }

    return (
        <section
            className={`rune-panel progress-panel${open ? '' : ' is-folded'}`}
            aria-labelledby='progress-heading'
        >
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Grow stronger</span>
                    <h2 id='progress-heading' className='fold-heading'>
                        <button
                            type='button'
                            className='fold-toggle'
                            aria-expanded={open}
                            aria-controls='progress-body'
                            onClick={() => {
                                setOpen(!open)
                            }}
                        >
                            Experience and feats
                            <span className='fold-state' aria-hidden='true'>
                                {open ? 'Hide ▴' : 'Show ▾'}
                            </span>
                        </button>
                    </h2>
                </div>
                <span className='panel-count'>Level {heroLevel(progress)}</span>
            </div>

            {!open && (
                <div className='fold-summary'>
                    <span aria-live='polite'>{featSummary(progress)}</span>
                    {(upgradeable.length > 0 || ultimateOpen) && (
                        <span className='fold-actions'>
                            {upgradeable.length > 0 && (
                                <button
                                    type='button'
                                    className='button button-primary button-small'
                                    onClick={() => {
                                        openAt('level-up')
                                    }}
                                >
                                    Level up
                                </button>
                            )}
                            {ultimateOpen && (
                                <button
                                    type='button'
                                    className='button button-primary button-small'
                                    onClick={() => {
                                        openAt('ultimate')
                                    }}
                                >
                                    Choose Ultimate
                                </button>
                            )}
                        </span>
                    )}
                </div>
            )}

            {open && (
                <div id='progress-body' className='fold-body'>
                    <div className='xp-row'>
                        <div className='xp-counter'>
                            <button
                                type='button'
                                className='rune-adjust-button'
                                aria-label='Remove 1 XP'
                                disabled={progress.xp === 0}
                                onClick={() => {
                                    save(changeXp(progress, -1), 'xp')
                                }}
                            >
                                <span aria-hidden='true'>−</span>
                            </button>
                            <div className='xp-value'>
                                <strong>{progress.xp}</strong>
                                <span>XP to spend</span>
                            </div>
                            <button
                                type='button'
                                className='rune-adjust-button'
                                aria-label='Add 1 XP'
                                title='Shortcut: X'
                                onClick={() => {
                                    save(changeXp(progress, 1), 'xp')
                                }}
                            >
                                <span aria-hidden='true'>+</span>
                            </button>
                        </div>
                        <div className='xp-meta'>
                            <span>
                                {progress.totalXp} XP gained in the campaign · {XP_PER_LEVEL} XP per
                                upgrade
                            </span>
                            <div className='class-picker'>
                                <label className='class-field'>
                                    <span>Class</span>
                                    <select
                                        className='text-input'
                                        aria-describedby={
                                            sameClass.length > 0 ? warningId : undefined
                                        }
                                        value={heroClass ?? ''}
                                        onChange={(event) => {
                                            save({
                                                ...progress,
                                                heroClass: event.target.value || null
                                            })
                                        }}
                                    >
                                        <option value=''>
                                            {template === CharacterName.Morkka
                                                ? 'Choose a class'
                                                : 'Unknown'}
                                        </option>
                                        {CLASSES.map((name) => (
                                            <option key={name} value={name}>
                                                {name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <ClassIcon heroClass={heroClass} decorative />
                            </div>
                            <p id={warningId} className='class-warning' role='status'>
                                {sameClass.length > 0 &&
                                    `${sameClass.join(', ')} already ${sameClass.length > 1 ? 'have' : 'has'} the ${heroClass} class. The rules allow 1 hero of each class in a game (R p.8, MU p.4).`}
                            </p>
                        </div>
                    </div>

                    {upgradeable.length > 0 && (
                        <p
                            ref={levelUpNotice}
                            className='notice level-up-notice'
                            role='status'
                            tabIndex={-1}
                        >
                            Level up! Draw 3 cards from the Feat upgrade deck and keep 1. Then tap
                            the feat you upgraded below. It costs {XP_PER_LEVEL} XP.
                        </p>
                    )}

                    <div className='feat-toolbar'>
                        <h3 id='feats-heading'>Feats</h3>
                        <button
                            type='button'
                            className='text-link link-button'
                            aria-pressed={editing}
                            onClick={() => {
                                setEditing(!editing)
                            }}
                        >
                            {editing ? 'Done' : 'Edit names'}
                        </button>
                    </div>
                    <ul className='feat-list' aria-labelledby='feats-heading'>
                        {progress.feats.map((feat) => {
                            const name = featName(feat, progress, template)
                            const card = featCard(feat, progress, template)
                            const canUpgrade = upgradeable.some((item) => item.slot === feat.slot)
                            return (
                                <li key={feat.slot} className='feat-item'>
                                    <span
                                        className={`feat-level level-${feat.level.toLowerCase()}`}
                                    >
                                        {feat.level === 'Legendary' ? 'L' : feat.level}
                                        <span className='visually-hidden'> level</span>
                                    </span>
                                    <span className='feat-text'>
                                        {editing ? (
                                            <input
                                                className='text-input feat-name-input'
                                                aria-label={`Name of ${isHeroSlot(feat.slot) ? 'hero' : 'class'} feat ${Number(feat.slot.slice(-1)) + 1}`}
                                                placeholder={name}
                                                value={feat.customName ?? ''}
                                                maxLength={60}
                                                onChange={(event) => {
                                                    save(
                                                        renameFeat(
                                                            progress,
                                                            feat.slot,
                                                            event.target.value
                                                        )
                                                    )
                                                }}
                                            />
                                        ) : (
                                            <span className='feat-name'>{name}</span>
                                        )}
                                        <span className='feat-source'>
                                            {!isHeroSlot(feat.slot) && (
                                                <ClassIcon
                                                    heroClass={heroClass}
                                                    size={12}
                                                    decorative
                                                />
                                            )}
                                            {isHeroSlot(feat.slot)
                                                ? 'Hero'
                                                : (heroClass ?? 'Class')}
                                            {card && ` · ${typeLabel(card)}`}
                                        </span>
                                        <FeatValuesText
                                            values={card?.values}
                                            either={card?.alsoType !== undefined}
                                        />
                                    </span>
                                    {card && <RuneSlots slots={card.slots} />}
                                    {canUpgrade && (
                                        <button
                                            type='button'
                                            className='button button-primary button-small'
                                            onClick={() => {
                                                upgrade(feat.slot)
                                            }}
                                        >
                                            Upgrade to {NEXT_LABEL[feat.level]}
                                        </button>
                                    )}
                                </li>
                            )
                        })}
                    </ul>

                    <div className='feat-deck-row'>
                        <p className='feat-deck-line'>
                            <span className='section-kicker'>Feat deck in the app</span>{' '}
                            {character.featDeck.deck.length} in the deck,{' '}
                            {character.featDeck.discard.length} in the discard pile
                        </p>
                        {resetting && !inCombat ? (
                            <div
                                className='feat-deck-confirm'
                                role='group'
                                aria-label='Reset the feat deck'
                            >
                                <p>
                                    Put every feat card of {character.name} back in the feat deck?
                                </p>
                                <div className='toolbar align-start'>
                                    <button
                                        type='button'
                                        className='button button-danger button-small'
                                        onClick={() => {
                                            dispatch({ type: 'character/reset-feat-deck', ...ids })
                                            setResetting(false)
                                        }}
                                    >
                                        Confirm reset
                                    </button>
                                    <button
                                        type='button'
                                        className='button button-quiet button-small'
                                        onClick={() => {
                                            setResetting(false)
                                        }}
                                    >
                                        Keep it
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <button
                                type='button'
                                className='button button-quiet button-small'
                                disabled={inCombat || isFullFeatDeck(character.featDeck, progress)}
                                title={
                                    inCombat
                                        ? 'End the combat first'
                                        : 'Every feat card back in the deck, for example at the start of an adventure'
                                }
                                onClick={() => {
                                    setResetting(true)
                                }}
                            >
                                Reset feat deck
                            </button>
                        )}
                    </div>

                    {progress.ultimate ? (
                        <p className='ultimate-line'>
                            <span className='section-kicker'>Ultimate feat</span>{' '}
                            {progress.ultimate}
                            {takenUltimate && (
                                <>
                                    <span className='feat-source'>
                                        {' '}
                                        · {typeLabel(takenUltimate)}
                                    </span>{' '}
                                    <RuneSlots slots={takenUltimate.slots} />{' '}
                                    <FeatValuesText
                                        values={takenUltimate.values}
                                        either={takenUltimate.alsoType !== undefined}
                                    />
                                </>
                            )}
                        </p>
                    ) : ultimateOpen ? (
                        <div className='ultimate-choice'>
                            <h3 ref={ultimateHeading} tabIndex={-1}>
                                Choose an Ultimate feat
                            </h3>
                            <p className='edit-hint align-start'>
                                Every Level I feat is upgraded. Take 1 of the 2 Ultimate feats of
                                the class and remove the other from the game.
                            </p>
                            <div className='toolbar align-start'>
                                {choices.map((choice) => (
                                    <div key={choice.name} className='ultimate-option'>
                                        <button
                                            type='button'
                                            className='button button-secondary'
                                            onClick={() => {
                                                takeUltimate(choice.name)
                                            }}
                                        >
                                            {choice.name}
                                        </button>
                                        <span className='feat-source'>{typeLabel(choice)}</span>
                                        <RuneSlots slots={choice.slots} />
                                        <FeatValuesText
                                            values={choice.values}
                                            either={choice.alsoType !== undefined}
                                        />
                                    </div>
                                ))}
                            </div>
                            <form className='inline-form' onSubmit={submitUltimate}>
                                <label className='form-field'>
                                    <span>Ultimate feat name</span>
                                    <input
                                        className='text-input'
                                        value={ultimateName}
                                        maxLength={60}
                                        placeholder='Name on the card'
                                        onChange={(event) => {
                                            setUltimateName(event.target.value)
                                        }}
                                    />
                                </label>
                                <button
                                    type='submit'
                                    className='button button-secondary'
                                    disabled={ultimateName.trim() === ''}
                                >
                                    Take it
                                </button>
                            </form>
                        </div>
                    ) : null}

                    {progress.levelUps.length > 0 && (
                        <>
                            <h3 className='history-heading'>Level ups</h3>
                            <ol className='log-list level-up-list'>
                                {[...progress.levelUps].reverse().map((entry) => (
                                    <li key={entry.id}>
                                        <span className='log-time'>{formatDate(entry.at)}</span>
                                        <span className='log-kind'>
                                            {entry.to === 'Ultimate'
                                                ? 'Ultimate'
                                                : `To ${entry.to}`}
                                        </span>
                                        <span>{entry.name}</span>
                                    </li>
                                ))}
                            </ol>
                        </>
                    )}
                </div>
            )}
        </section>
    )
}

export default ProgressPanel
