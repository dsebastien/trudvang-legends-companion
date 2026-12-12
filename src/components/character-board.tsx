import { useContext, useEffect, useState } from 'react'
import {
    canDraw,
    canExhaust,
    canTest,
    DRAW_SIZE,
    drawRunes,
    exhaust,
    pickRunes,
    regularDrawSize,
    returnAll,
    returnRune,
    TEST_SIZE
} from '../domain/bag'
import {
    canDrawGroup,
    canJoinCombat,
    type CombatEnd,
    type CombatParty,
    type RunePlace
} from '../domain/combat'
import { testDrawSize } from '../domain/hero-test'
import { logEntry, newId } from '../domain/campaign'
import { AppContext } from '../store/app-context'
import type { BagState, CampaignCharacter, HeroPlanning, LogEntry, LogKind } from '../types'
import CombatPanel from './combat-panel'
import TestPanel, { type TestChoice } from './test-panel'
import CombatStart from './combat-start'
import HeroCard from './hero-card'
import DisplayedRune from './displayed-rune'
import OddsPanel from './odds-panel'
import RenderDraw from './render-draw'
import BagContents from './bag-contents'
import RuneList from './rune-list'
import { isTyping } from './keyboard'
import LuckPanel from './luck-panel'
import ProgressPanel from './progress-panel'
import { changeXp, heroLevel } from '../domain/progress'
import { HeroClassIcon } from './class-icon'
import { formatTime } from './utils'

const LOG_LABELS: Record<LogKind, string> = {
    draw: 'Drew',
    test: 'Tested',
    exhaust: 'Exhausted',
    return: 'Put back',
    reset: 'Put all back',
    free: 'Free draw'
}

/** What the board shows: the planning of a combat, a test, or the free draw. */
type BoardMode = 'combat' | 'test' | 'free'

type Props = {
    campaignId: string
    character: CampaignCharacter
    /** The planning of this hero when the hero is in a combat. */
    planning?: HeroPlanning | undefined
    /** The combat this hero is in, as the combat panel shows it. */
    party?: CombatParty | undefined
}

const CharacterBoard = ({ campaignId, character, planning, party }: Props) => {
    const [state, dispatch] = useContext(AppContext)
    const [picking, setPicking] = useState(false)
    const campaign = state.campaigns.find((item) => item.id === campaignId)
    // The heroes who can start a combat: a hero is in one combat at most, and not in a test.
    const free = (campaign?.characters ?? []).filter(
        (item) => campaign && canJoinCombat(campaign, item)
    )
    const { bag } = character
    const ids = { campaignId, characterId: character.id }
    const drawSize = regularDrawSize(bag)
    const { test: heroTest } = character
    // The test the player sets up before the draw: open, and its type and difficulty (the last used).
    const [choosing, setChoosing] = useState(false)
    const [choice, setChoice] = useState<TestChoice>({ type: null, difficulty: 1 })
    const mode: BoardMode = planning ? 'combat' : heroTest !== null || choosing ? 'test' : 'free'

    const commit = (next: BagState, entry?: LogEntry) => {
        dispatch({ type: 'bag/set', ...ids, bag: next, entry })
    }

    const draw = (amount: number) => {
        if (!canDraw(bag, amount)) return
        const result = drawRunes(bag, amount, 'free')
        commit(result.bag, logEntry('draw', result.drawn))
    }

    const test = () => {
        if (!canTest(bag)) return
        const result = drawRunes(bag, TEST_SIZE, 'test')
        commit(result.bag, logEntry('test', result.drawn))
    }

    const onExhaust = () => {
        if (!canExhaust(bag)) return
        const result = exhaust(bag)
        commit(result.bag, logEntry('exhaust', result.returned))
    }

    const onReturnAll = () => {
        if (bag.drawn.length === 0) return
        const result = returnAll(bag)
        commit(result.bag, logEntry('reset', result.returned))
    }

    const onReturnOne = (index: number) => {
        const result = returnRune(bag, index)
        if (result.returned.length > 0) commit(result.bag, logEntry('return', result.returned))
    }

    // With other heroes free to fight, the player picks the heroes of the region first.
    const startCombat = () => {
        if (free.some((item) => item.id !== character.id)) setPicking(true)
        else dispatch({ type: 'combat/start', ...ids, combatId: newId() })
    }

    const startCombatWith = (characterIds: string[]) => {
        const [first, ...others] = characterIds
        setPicking(false)
        if (first)
            dispatch({
                type: 'combat/start',
                campaignId,
                combatId: newId(),
                characterId: first,
                others
            })
    }

    // The draw is random, so it happens here; the reducer places the runes it receives.
    const combatDraw = () => {
        if (!planning || !canDrawGroup(bag, planning)) return
        dispatch({ type: 'combat/draw', ...ids, runes: pickRunes(bag.inBag, DRAW_SIZE).picked })
    }

    const combatMove = (from: RunePlace, index: number) => {
        dispatch({ type: 'combat/move', ...ids, from, index })
    }

    const combatStop = () => {
        dispatch({ type: 'combat/stop', ...ids })
    }

    const combatSendBack = (index: number) => {
        dispatch({ type: 'combat/send-back', ...ids, index })
    }

    const combatExhaust = () => {
        dispatch({ type: 'combat/exhaust', ...ids })
    }

    const forcedExhaust = () => {
        dispatch({ type: 'character/exhaust', ...ids })
    }

    const refresh = () => {
        dispatch({ type: 'character/refresh', ...ids })
    }

    const startResolution = () => {
        if (party) dispatch({ type: 'combat/resolve', campaignId, combatId: party.combatId })
    }

    const endCombat = (end: CombatEnd) => {
        if (party) dispatch({ type: 'combat/end', campaignId, combatId: party.combatId, end })
    }

    // A test draws from every rune of the bag: the runes on the table go back first.
    const testPick = () => {
        const all = [...bag.inBag, ...bag.drawn]
        return pickRunes(all, testDrawSize(all.length)).picked
    }

    const testDraw = () => {
        const { type, difficulty } = choice
        if (heroTest || planning || type === null) return
        const runes = testPick()
        if (runes.length === 0) return
        dispatch({ type: 'test/draw', ...ids, test: { type, difficulty }, runes })
    }

    const testRedraw = () => {
        if (!heroTest || character.exhausted || bag.drawn.length === 0) return
        dispatch({ type: 'test/redraw', ...ids, runes: testPick() })
    }

    const testEnd = () => {
        dispatch({ type: 'test/end', ...ids })
        setChoosing(false)
    }

    const drawPanel = () => {
        if (planning && party)
            return (
                <CombatPanel
                    bag={bag}
                    planning={planning}
                    party={party}
                    exhausted={character.exhausted}
                    onDraw={combatDraw}
                    onStop={combatStop}
                    onMove={combatMove}
                    onSendBack={combatSendBack}
                    onExhaust={combatExhaust}
                    onResolve={startResolution}
                    onEnd={endCombat}
                />
            )
        if (mode === 'test')
            return (
                <TestPanel
                    bag={bag}
                    test={heroTest}
                    choice={choice}
                    onChoose={setChoice}
                    exhausted={character.exhausted}
                    onDraw={testDraw}
                    onRedraw={testRedraw}
                    onEnd={testEnd}
                    onCancel={() => {
                        setChoosing(false)
                    }}
                />
            )
        return (
            <section className='rune-panel drawn-panel' aria-label='Drawn runes'>
                <div className='panel-heading'>
                    <div>
                        <span className='section-kicker'>
                            {bag.mode === 'test' ? 'Test' : 'Your turn'}
                        </span>
                        <h2>Drawn runes</h2>
                    </div>
                    <span className='panel-count'>{bag.drawn.length} / 7</span>
                </div>
                {bag.drawn.length === 0 ? (
                    <div className='empty-runes'>
                        <span className='empty-runes-mark' aria-hidden='true'>
                            ✧
                        </span>
                        <p>Your runes will appear here</p>
                        <span>Choose Draw or Test to begin</span>
                    </div>
                ) : bag.mode === 'test' ? (
                    <RuneList runes={bag.drawn} size={48} />
                ) : (
                    <>
                        <RenderDraw runes={bag.drawn} onReturn={onReturnOne} />
                        <p className='edit-hint'>Tap a rune to put it back in the bag.</p>
                    </>
                )}
            </section>
        )
    }

    // Shortcuts for the table: D draws, S draws one, T tests, E exhausts, R puts all back.
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return
            const addXp = () => {
                dispatch({
                    type: 'character/progress',
                    ...ids,
                    progress: changeXp(character.progress, 1),
                    undoKind: 'xp'
                })
            }
            // In a combat, D draws the next group of 3 and the free draw keys do nothing.
            // In a test, D draws the test runes and E exhausts the hero card to draw again.
            const keys: Record<BoardMode, Record<string, () => void>> = {
                combat: { d: combatDraw, e: combatExhaust, x: addXp },
                test: { d: testDraw, e: testRedraw, x: addXp },
                free: {
                    d: () => {
                        draw(drawSize)
                    },
                    s: () => {
                        draw(1)
                    },
                    t: test,
                    e: onExhaust,
                    r: onReturnAll,
                    x: addXp
                }
            }
            const action = keys[mode][event.key.toLowerCase()]
            if (action) {
                event.preventDefault()
                action()
            }
        }
        window.addEventListener('keydown', onKey)
        return () => {
            window.removeEventListener('keydown', onKey)
        }
    })

    return (
        <div className='character-board'>
            <header className='draw-header'>
                <div>
                    <p className='eyebrow'>
                        {character.template ? 'Hero of the roster' : 'Custom hero'}
                    </p>
                    <div className='hero-title'>
                        <HeroClassIcon character={character} size={32} />
                        <h1>{character.name}</h1>
                    </div>
                </div>
                <div className='draw-summary' aria-label='Rune bag status'>
                    <div>
                        <span>In bag</span>
                        <strong>{bag.inBag.length}</strong>
                    </div>
                    <div>
                        <span>Drawn</span>
                        <strong>
                            {bag.drawn.length}
                            {mode !== 'combat' && <small> / 7</small>}
                        </strong>
                    </div>
                    <div>
                        <span>Level</span>
                        <strong>{heroLevel(character.progress)}</strong>
                    </div>
                    <div>
                        <span>XP</span>
                        <strong>
                            {character.progress.xp}
                            <small> / 3</small>
                        </strong>
                    </div>
                </div>
            </header>
            <HeroCard
                exhausted={character.exhausted}
                onForcedExhaust={forcedExhaust}
                onRefresh={refresh}
            />
            {mode === 'combat' && (
                <div className='test-lock'>
                    <button
                        type='button'
                        className='button button-quiet button-small'
                        disabled
                        aria-describedby='test-lock-note'
                    >
                        Test
                    </button>
                    <span id='test-lock-note' className='lock-note'>
                        No test during a combat
                    </span>
                </div>
            )}
            {mode === 'free' && (
                <section className='draw-controls' aria-label='Rune actions'>
                    <div className='action-copy'>
                        <span className='section-kicker'>Take your turn</span>
                        <strong>What will fate reveal?</strong>
                    </div>
                    <div className='action-buttons'>
                        <button
                            type='button'
                            className='button button-secondary'
                            onClick={startCombat}
                        >
                            <span aria-hidden='true'>⚔</span> Start combat
                        </button>
                        <button
                            type='button'
                            className='button button-secondary'
                            onClick={() => {
                                setChoosing(true)
                            }}
                        >
                            <span aria-hidden='true'>◈</span> Test
                        </button>
                        <button
                            type='button'
                            className='button button-primary'
                            disabled={!canDraw(bag, drawSize)}
                            onClick={() => {
                                draw(drawSize)
                            }}
                            title='Shortcut: D'
                        >
                            <span aria-hidden='true'>✦</span> Draw {drawSize === 0 ? 3 : drawSize}
                        </button>
                        <button
                            type='button'
                            className='button button-secondary'
                            disabled={!canDraw(bag, 1)}
                            onClick={() => {
                                draw(1)
                            }}
                            title='Shortcut: S'
                        >
                            Draw 1
                        </button>
                        <button
                            type='button'
                            className='button button-secondary'
                            disabled={!canTest(bag)}
                            onClick={test}
                            title='Shortcut: T'
                        >
                            Test 7
                        </button>
                        <button
                            type='button'
                            className='button button-quiet'
                            disabled={!canExhaust(bag)}
                            onClick={onExhaust}
                            title='Shortcut: E'
                        >
                            <span aria-hidden='true'>↶</span> Exhaust 3
                        </button>
                        <button
                            type='button'
                            className='button button-quiet'
                            disabled={bag.drawn.length === 0}
                            onClick={onReturnAll}
                            title='Shortcut: R'
                        >
                            Put all back
                        </button>
                    </div>
                </section>
            )}
            {mode === 'free' && picking && (
                <CombatStart
                    heroes={free}
                    activeId={character.id}
                    onStart={startCombatWith}
                    onCancel={() => {
                        setPicking(false)
                    }}
                />
            )}
            <div className='draw-board'>
                {drawPanel()}
                <section className='rune-panel bag-panel' aria-label='In the bag'>
                    <div className='panel-heading'>
                        <div>
                            <span className='section-kicker'>Ready when you are</span>
                            <h2>In the bag</h2>
                        </div>
                        <span className='panel-count'>{bag.inBag.length} runes</span>
                    </div>
                    {bag.inBag.length > 0 ? (
                        <RuneList runes={bag.inBag} size={34} />
                    ) : (
                        <p className='bag-empty'>The bag is empty. Put runes back to draw again.</p>
                    )}
                </section>
            </div>
            <OddsPanel
                key={`${character.id}-${mode}`}
                inBag={bag.inBag}
                defaultDraws={{ combat: DRAW_SIZE, test: TEST_SIZE, free: drawSize }[mode]}
            />
            <LuckPanel
                luck={character.luck}
                kicker='Fate so far'
                title='Luck'
                headingId='luck-heading'
            />
            <ProgressPanel campaignId={campaignId} character={character} />
            <BagContents
                campaignId={campaignId}
                character={character}
                lockedBy={mode === 'free' ? undefined : mode}
            />
            <div className='board-columns'>
                <section className='rune-panel' aria-labelledby='log-heading'>
                    <div className='panel-heading'>
                        <div>
                            <span className='section-kicker'>What happened</span>
                            <h2 id='log-heading'>Recent draws</h2>
                        </div>
                    </div>
                    {character.log.length === 0 ? (
                        <p className='bag-empty'>No draw yet.</p>
                    ) : (
                        <ol className='log-list'>
                            {character.log.slice(0, 12).map((entry) => (
                                <li key={entry.id}>
                                    <span className='log-time'>{formatTime(entry.at)}</span>
                                    <span className='log-kind'>{LOG_LABELS[entry.kind]}</span>
                                    <span className='log-runes'>
                                        {entry.runes.map((rune, index) => (
                                            <DisplayedRune
                                                key={`${entry.id}-${index}`}
                                                type={rune}
                                                size={20}
                                            />
                                        ))}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    )}
                </section>
                <section className='rune-panel' aria-labelledby='notes-heading'>
                    <div className='panel-heading'>
                        <div>
                            <span className='section-kicker'>Remember</span>
                            <h2 id='notes-heading'>Notes on {character.name}</h2>
                        </div>
                    </div>
                    <textarea
                        className='text-input notes-area'
                        aria-label={`Notes for ${character.name}`}
                        placeholder='Wounds, items, quests, anything to remember'
                        value={character.notes}
                        onChange={(event) => {
                            dispatch({
                                type: 'character/update',
                                ...ids,
                                changes: { notes: event.target.value }
                            })
                        }}
                    />
                </section>
            </div>
        </div>
    )
}

export default CharacterBoard
