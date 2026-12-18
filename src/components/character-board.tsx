import { useContext, useEffect, useRef, useState } from 'react'
import { canFreeDraw, DRAW_SIZE, freeDrawSize, pickRunes, TEST_SIZE } from '../domain/bag'
import {
    canDrawGroup,
    canJoinCombat,
    partyTestOf,
    type CombatEnd,
    type CombatParty,
    type RunePlace,
    type RuneSource
} from '../domain/combat'
import { testDrawSize } from '../domain/hero-test'
import { canJoinPartyTest } from '../domain/party-test'
import { newId } from '../domain/campaign'
import { AppContext } from '../store/app-context'
import type {
    CampaignCharacter,
    FeatCardId,
    FeatMode,
    FeatSlot,
    HeroPlanning,
    HeroTest,
    LogKind,
    OutcomePair,
    SlotRef
} from '../types'
import {
    canPickMore,
    chooseFeats,
    FEAT_HAND_SIZE,
    featCardView,
    heroFeatCards,
    pickLimit
} from '../domain/feat-deck'
import CombatHeroStrip from './combat-hero-strip'
import CombatPanel from './combat-panel'
import TestPanel, { type TestChoice } from './test-panel'
import CombatStart from './combat-start'
import PartyTestPanel from './party-test-panel'
import PartyTestStart from './party-test-start'
import CombatEnemies from './combat-enemies'
import {
    enemiesLeftIn,
    enemiesLine,
    enemyViews,
    enemyViewsOf,
    heroesInGame,
    type EnemyPick
} from '../domain/enemies'
import { isDefeated } from '../domain/health'
import FreeDrawPanel from './free-draw-panel'
import HeroCard from './hero-card'
import GuardsPanel from './guards-panel'
import HexesPanel from './hexes-panel'
import { drawSizeOf } from '../domain/hexes'
import HealthPanel from './health-panel'
import { thornrootLeft } from '../domain/thornroot-tokens'
import HeroSetup from './hero-setup'
import { needsSetup, runeTotal, setupKey } from '../domain/hero-setup'
import { heroRunes } from '../domain/bag-contents'
import StatusPanel from './status-panel'
import DisplayedRune from './displayed-rune'
import OddsPanel from './odds-panel'
import BagContents from './bag-contents'
import TitlesPanel from './titles-panel'
import CompanionsPanel, { CombatCompanions } from './companions-panel'
import ItemsPanel, { CombatItems } from './items-panel'
import RuneList from './rune-list'
import { isTyping } from './keyboard'
import LuckPanel from './luck-panel'
import ProgressPanel from './progress-panel'
import FoldHeading from './fold-heading'
import { HERO_NOTES_OPEN_KEY, RECENT_DRAWS_OPEN_KEY } from './fold-keys'
import { useDeviceFlag } from './use-device-flag'
import { changeXp, classOf, heroLevel } from '../domain/progress'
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
    const [logOpen, setLogOpen] = useDeviceFlag(RECENT_DRAWS_OPEN_KEY, false)
    const [notesOpen, setNotesOpen] = useDeviceFlag(HERO_NOTES_OPEN_KEY, false)
    const campaign = state.campaigns.find((item) => item.id === campaignId)
    // The heroes who can start a combat: a hero is in one combat at most, and not in a test.
    const available = (campaign?.characters ?? []).filter(
        (item) => campaign && canJoinCombat(campaign, item)
    )
    const { bag } = character
    // The setup card of a hero with no starting runes or no max health, above the health.
    const setupShown = needsSetup(character)
    const ids = { campaignId, characterId: character.id }
    const { test: heroTest } = character
    // The party test of this hero: the hero draws in their own test, with its type and difficulty.
    const partyTest = campaign ? partyTestOf(campaign, character.id) : undefined
    // The picker of a party test, and the heroes who can take part in a new one.
    const [partyPicking, setPartyPicking] = useState(false)
    const partyTestCandidates = (campaign?.characters ?? []).filter(
        (item) => campaign && canJoinPartyTest(campaign, item)
    )
    const inTest = heroTest !== null || partyTest !== undefined
    // The test the player sets up before the draw: open, and its type and difficulty (the last used).
    const [choosing, setChoosing] = useState(false)
    const [choice, setChoice] = useState<TestChoice>({ type: null, difficulty: 1 })
    const mode: BoardMode = planning ? 'combat' : inTest || choosing ? 'test' : 'free'
    // The number of runes of the next free draw, kept within the runes in the bag.
    const [freeCount, setFreeCount] = useState(1)
    const freeSize = freeDrawSize(bag, freeCount)
    // The free draw is there only out of a combat and a test.
    const freeOpen = mode === 'free'
    // In a combat, the combat panel comes right under the hero card; "Start the combat" scrolls
    // to it, since the player tapped it further down the page.
    // The focus goes to the heading of the combat panel too, for a keyboard or a screen reader.
    const drawBoardRef = useRef<HTMLDivElement>(null)
    const combatHeadingRef = useRef<HTMLHeadingElement>(null)
    const scrollToCombat = useRef(false)
    useEffect(() => {
        if (!scrollToCombat.current || mode !== 'combat') return
        scrollToCombat.current = false
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        drawBoardRef.current?.scrollIntoView({
            behavior: reduced ? 'auto' : 'smooth',
            block: 'start'
        })
        combatHeadingRef.current?.focus({ preventScroll: true })
    }, [mode])

    // The draw is random, so it happens here; the reducer moves the runes it receives.
    const freeDraw = () => {
        if (!freeOpen || !canFreeDraw(bag, freeSize)) return
        dispatch({ type: 'free/draw', ...ids, runes: pickRunes(bag.inBag, freeSize).picked })
    }

    const freeReturn = (index: number) => {
        if (!freeOpen || bag.drawn[index] === undefined) return
        dispatch({ type: 'free/return', ...ids, index })
    }

    const freeReturnAll = () => {
        if (!freeOpen || bag.drawn.length === 0) return
        dispatch({ type: 'free/return-all', ...ids })
    }

    // The player picks the heroes of the region and the feat mode of each first.
    const startCombat = () => {
        setPartyPicking(false)
        setPicking(true)
    }

    // One picker at a time: the party test closes the picker of a combat.
    const openPartyTest = () => {
        setPicking(false)
        setPartyPicking(true)
    }

    const startPartyTest = (characterIds: string[], test: HeroTest, outcome: OutcomePair) => {
        setPartyPicking(false)
        if (characterIds.length === 0) return
        dispatch({
            type: 'party-test/start',
            campaignId,
            testId: newId(),
            characterIds,
            test,
            outcome
        })
    }

    const endPartyTest = () => {
        if (partyTest) dispatch({ type: 'party-test/end', campaignId, testId: partyTest.id })
    }

    // The draws of feat cards are random, so they happen here; the reducer takes the cards drawn.
    const startCombatWith = (
        characterIds: string[],
        featModes: Record<string, FeatMode>,
        enemies: EnemyPick[],
        fromMap: string[] = []
    ) => {
        const [first, ...others] = characterIds
        setPicking(false)
        if (!first) return
        scrollToCombat.current = characterIds.includes(character.id)
        const drawnFeats: Record<string, FeatCardId[]> = {}
        for (const hero of available) {
            if (characterIds.includes(hero.id) && featModes[hero.id] === 'draw')
                drawnFeats[hero.id] = chooseFeats(hero.featDeck, FEAT_HAND_SIZE)
        }
        dispatch({
            type: 'combat/start',
            campaignId,
            combatId: newId(),
            characterId: first,
            others,
            featModes,
            drawnFeats,
            enemies,
            fromMap
        })
    }

    const pickFeat = (card: FeatCardId) => {
        dispatch({ type: 'combat/pick-feat', ...ids, card })
    }

    const discardFeat = (card: FeatCardId) => {
        dispatch({ type: 'combat/discard-feat', ...ids, card })
    }

    // In draw mode, the extra card comes from the deck at random, here.
    const moreFeat = () => {
        if (!planning) return
        if (planning.featMode === 'pick') {
            dispatch({ type: 'combat/more-feat', ...ids })
            return
        }
        const [card] = chooseFeats(character.featDeck, 1)
        if (card) dispatch({ type: 'combat/more-feat', ...ids, card })
    }

    // The draw is random, so it happens here; the reducer places the runes it receives.
    const combatDraw = () => {
        if (!planning || !canDrawGroup(bag, planning)) return
        dispatch({
            type: 'combat/draw',
            ...ids,
            runes: pickRunes(bag.inBag, drawSizeOf(character)).picked
        })
    }

    const combatMove = (from: RunePlace, index: number) => {
        dispatch({ type: 'combat/move', ...ids, from, index })
    }

    const combatPlace = (source: RuneSource, to: SlotRef | null) => {
        dispatch({ type: 'combat/place', ...ids, source, to })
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
        if (party?.phase === 'ready')
            dispatch({ type: 'combat/resolve', campaignId, combatId: party.combatId })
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
        // A hero in a party test draws for the test of the party.
        const { type, difficulty } = partyTest ? partyTest.test : choice
        if (heroTest || planning || type === null) return
        // From an empty bag, the draw is a draw of 0 runes: the hero has drawn and fails.
        const runes = testPick()
        dispatch({ type: 'test/draw', ...ids, test: { type, difficulty }, runes })
    }

    const testRedraw = () => {
        if (!heroTest || character.exhausted || bag.drawn.length === 0) return
        dispatch({ type: 'test/redraw', ...ids, runes: testPick() })
    }

    // A test closes the picker of a combat: one flow at a time.
    const openTest = () => {
        setPicking(false)
        setPartyPicking(false)
        setChoosing(true)
    }

    const testEnd = () => {
        dispatch({ type: 'test/end', ...ids })
        setChoosing(false)
    }

    const drawPanel = () => {
        if (mode === 'combat' && planning && party) {
            // The cards in hand, each at the level it had when it joined the hand.
            const hand = planning.featCards.map((card) =>
                featCardView(
                    card,
                    character.progress,
                    character.template,
                    planning.featLevels?.[card as FeatSlot]
                )
            )
            return (
                <CombatPanel
                    bag={bag}
                    planning={planning}
                    party={party}
                    exhausted={character.exhausted}
                    drawSize={drawSizeOf(character)}
                    attackDeck={campaign?.attackDeck}
                    onDraw={combatDraw}
                    onStop={combatStop}
                    onMove={combatMove}
                    onPlace={combatPlace}
                    onSendBack={combatSendBack}
                    onExhaust={combatExhaust}
                    onResolve={startResolution}
                    onEnd={endCombat}
                    feats={{
                        mode: planning.featMode,
                        hand,
                        discarded: (planning.discarded ?? []).map((item) => ({
                            view: featCardView(
                                item.card,
                                character.progress,
                                character.template,
                                item.level
                            ),
                            runes: item.runes
                        })),
                        choices: heroFeatCards(character.progress).map((card) =>
                            featCardView(card, character.progress, character.template)
                        ),
                        limit: pickLimit(planning),
                        heroClass: classOf(character.progress, character.template),
                        canDrawMore:
                            planning.featMode === 'pick'
                                ? canPickMore(planning, character.progress)
                                : character.featDeck.deck.length +
                                      character.featDeck.discard.length >
                                  0
                    }}
                    onPickFeat={pickFeat}
                    onDiscardFeat={discardFeat}
                    onMoreFeat={moreFeat}
                    enemiesLine={
                        campaign
                            ? enemiesLine(
                                  enemyViewsOf(
                                      campaign,
                                      campaign.combats.find(
                                          (item) => item.id === party.combatId
                                      ) ?? {
                                          id: '',
                                          number: 0,
                                          heroes: []
                                      }
                                  )
                              )
                            : undefined
                    }
                    heroStrip={
                        <CombatHeroStrip
                            campaignId={campaignId}
                            character={character}
                            zone={party.resolution?.zone}
                        />
                    }
                    items={
                        <>
                            <CombatItems
                                campaignId={campaignId}
                                character={character}
                                planning={planning}
                                resolution={party.phase === 'resolution'}
                            />
                            <CombatCompanions campaignId={campaignId} character={character} />
                        </>
                    }
                    enemies={
                        campaign && (
                            <CombatEnemies
                                campaign={campaign}
                                combatId={party.combatId}
                                characterId={character.id}
                            />
                        )
                    }
                    enemiesLeft={campaign ? enemiesLeftIn(campaign, party.combatId) : undefined}
                    out={isDefeated(character)}
                    heroName={character.name}
                    headingRef={combatHeadingRef}
                />
            )
        }
        if (mode === 'test')
            return (
                <TestPanel
                    bag={bag}
                    test={heroTest}
                    choice={partyTest ? partyTest.test : choice}
                    onChoose={setChoice}
                    party={partyTest !== undefined}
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
            <FreeDrawPanel
                bag={bag}
                count={freeSize}
                onCount={setFreeCount}
                onDraw={freeDraw}
                onReturn={freeReturn}
                onReturnAll={freeReturnAll}
            />
        )
    }

    // In resolution, health, Chronicle points and statuses come before the bag, under the combat
    // panel: the players read them when an enemy attack or an item changes them. Planning keeps
    // them where they are, and the rows of the class (Hum, Rot, stance) stay in place.
    const vitalsUp = mode === 'combat' && planning !== undefined && party?.phase === 'resolution'
    const healthPanel = (rows: 'all' | 'vitals' | 'class') => (
        <HealthPanel
            campaignId={campaignId}
            character={character}
            setupShown={setupShown}
            thornroot={campaign?.thornBeast ? { left: thornrootLeft(campaign.characters) } : null}
            rows={rows}
        />
    )

    // The panel of the draw (a combat, a test, or the free draw) beside the runes in the bag.
    const drawBoard = (
        <div className={`draw-board${vitalsUp ? ' has-vitals' : ''}`} ref={drawBoardRef}>
            {drawPanel()}
            {vitalsUp && (
                <div className='draw-board-vitals'>
                    {healthPanel('vitals')}
                    <StatusPanel key={character.id} campaignId={campaignId} character={character} />
                </div>
            )}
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
                    <p className='bag-empty'>
                        {runeTotal(heroRunes(character)) === 0
                            ? 'No starting runes yet: set them up above.'
                            : 'The bag is empty. Put runes back to draw again.'}
                    </p>
                )}
            </section>
        </div>
    )

    // Shortcuts for the table. Out of a combat and a test: C starts a combat (or opens the picker
    // of heroes), T opens a test, P opens the picker of a party test, F makes a free draw, R puts
    // it back. While a picker is open, only Escape (close it, checked first) and X act. In a combat: D draws 3, S stops, E exhausts the hero card,
    // V starts resolution. In a test: D or T draws, E exhausts and draws again. X adds 1 XP.
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            // Escape closes the picker of heroes, also after a tap on one of its check boxes.
            if ((picking || partyPicking) && event.key === 'Escape') {
                event.preventDefault()
                setPicking(false)
                setPartyPicking(false)
                return
            }
            // A held key repeats its keydown: one press is one action, so a held F or D draws once.
            if (
                event.repeat ||
                event.ctrlKey ||
                event.metaKey ||
                event.altKey ||
                isTyping(event.target)
            )
                return
            const addXp = () => {
                dispatch({
                    type: 'character/progress',
                    ...ids,
                    progress: changeXp(character.progress, 1),
                    undoKind: 'xp'
                })
            }
            const keys: Record<BoardMode | 'picking', Record<string, () => void>> = {
                combat: {
                    d: combatDraw,
                    s: combatStop,
                    e: combatExhaust,
                    v: startResolution,
                    x: addXp
                },
                test: { d: testDraw, t: testDraw, e: testRedraw, x: addXp },
                free: {
                    c: startCombat,
                    t: openTest,
                    p: openPartyTest,
                    f: freeDraw,
                    r: freeReturnAll,
                    x: addXp
                },
                picking: { x: addXp }
            }
            const action =
                keys[mode === 'free' && (picking || partyPicking) ? 'picking' : mode][
                    event.key.toLowerCase()
                ]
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
                            {mode === 'test' && <small> / {TEST_SIZE}</small>}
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
            {mode === 'combat' && drawBoard}
            {setupShown && (
                <HeroSetup
                    // A change of the starting runes elsewhere (Edit starting runes) reloads the form.
                    key={`setup-${character.id}-${setupKey(character.runes)}`}
                    campaignId={campaignId}
                    character={character}
                    lockedBy={planning ? 'combat' : inTest ? 'test' : undefined}
                />
            )}
            {healthPanel(vitalsUp ? 'class' : 'all')}
            <GuardsPanel campaignId={campaignId} character={character} />
            <HexesPanel
                campaignId={campaignId}
                character={character}
                phase={party?.phase ?? null}
            />
            {!vitalsUp && (
                <StatusPanel key={character.id} campaignId={campaignId} character={character} />
            )}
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
                        {/* The Event draw rule of the Engage phase (R p.24, p.30, p.32): a line only,
                            the app has no map to count the regions (#82). Not in a party test. */}
                        {!partyPicking && !partyTest && (
                            <p className='engage-hint'>
                                Engage: heroes in a region with enemies fight them. Each dry-land
                                region with heroes and no enemies draws 1 Event card, none on a Ship
                                or an Adventure Map.
                            </p>
                        )}
                    </div>
                    <div className='action-buttons'>
                        <button
                            type='button'
                            className='button button-primary'
                            onClick={startCombat}
                            title='Shortcut: C'
                        >
                            <span aria-hidden='true'>⚔</span> Start combat
                        </button>
                        <button
                            type='button'
                            className='button button-secondary'
                            onClick={openTest}
                            title='Shortcut: T'
                        >
                            <span aria-hidden='true'>◈</span> Test
                        </button>
                        <button
                            type='button'
                            className='button button-secondary'
                            onClick={openPartyTest}
                            title='Shortcut: P. The heroes of a region test together'
                        >
                            <span aria-hidden='true'>◈</span> Party test
                        </button>
                    </div>
                </section>
            )}
            {mode === 'free' && picking && (
                <CombatStart
                    heroes={available}
                    enemyKinds={campaign?.enemyKinds ?? []}
                    onMap={
                        campaign
                            ? enemyViews(
                                  campaign.enemiesOnMap,
                                  campaign.enemyKinds,
                                  heroesInGame(campaign)
                              )
                            : []
                    }
                    activeId={character.id}
                    onStart={startCombatWith}
                    onCancel={() => {
                        setPicking(false)
                    }}
                />
            )}
            {mode === 'free' && partyPicking && (
                <PartyTestStart
                    heroes={partyTestCandidates}
                    activeId={character.id}
                    onStart={startPartyTest}
                    onCancel={() => {
                        setPartyPicking(false)
                    }}
                />
            )}
            {campaign && partyTest && (
                <PartyTestPanel campaign={campaign} partyTest={partyTest} onEnd={endPartyTest} />
            )}
            {mode !== 'combat' && drawBoard}
            {/* Resolution draws no rune: the odds and "What do you need?" are for planning. */}
            {party?.phase !== 'resolution' && (
                <OddsPanel
                    key={`${character.id}-${mode}`}
                    inBag={bag.inBag}
                    defaultDraws={{ combat: DRAW_SIZE, test: TEST_SIZE, free: freeSize }[mode]}
                />
            )}
            <LuckPanel
                luck={character.luck}
                kicker='Fate so far'
                title='Luck'
                headingId='luck-heading'
                foldable
            />
            <ProgressPanel
                campaignId={campaignId}
                character={character}
                inCombat={planning !== undefined}
            />
            <BagContents
                campaignId={campaignId}
                character={character}
                lockedBy={planning ? 'combat' : inTest ? 'test' : undefined}
            />
            <TitlesPanel
                campaignId={campaignId}
                character={character}
                lockedBy={planning ? 'combat' : inTest ? 'test' : undefined}
            />
            <CompanionsPanel
                key={`companions-${character.id}`}
                campaignId={campaignId}
                character={character}
            />
            <ItemsPanel
                key={`items-${character.id}`}
                campaignId={campaignId}
                character={character}
                lockedBy={planning ? 'combat' : inTest ? 'test' : undefined}
            />
            <div className='board-columns'>
                <section
                    className={`rune-panel${logOpen ? '' : ' is-folded'}`}
                    aria-labelledby='log-heading'
                >
                    <div className='panel-heading'>
                        <div>
                            <span className='section-kicker'>What happened</span>
                            <FoldHeading
                                id='log-heading'
                                bodyId='log-body'
                                open={logOpen}
                                onToggle={() => {
                                    setLogOpen(!logOpen)
                                }}
                            >
                                Recent draws
                            </FoldHeading>
                        </div>
                        {!logOpen && (
                            <span className='panel-count'>
                                {character.log.length === 0
                                    ? 'No draw yet'
                                    : `${String(character.log.length)} ${character.log.length === 1 ? 'draw' : 'draws'}`}
                            </span>
                        )}
                    </div>
                    {logOpen &&
                        (character.log.length === 0 ? (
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
                        ))}
                </section>
                <section
                    className={`rune-panel${notesOpen ? '' : ' is-folded'}`}
                    aria-labelledby='notes-heading'
                >
                    <div className='panel-heading'>
                        <div>
                            <span className='section-kicker'>Remember</span>
                            <FoldHeading
                                id='notes-heading'
                                bodyId='notes-body'
                                open={notesOpen}
                                onToggle={() => {
                                    setNotesOpen(!notesOpen)
                                }}
                            >
                                {`Notes on ${character.name}`}
                            </FoldHeading>
                        </div>
                        {!notesOpen && (
                            <span className='panel-count'>
                                {character.notes.trim() === '' ? 'Empty' : 'Has notes'}
                            </span>
                        )}
                    </div>
                    {notesOpen && (
                        <textarea
                            id='notes-body'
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
                    )}
                </section>
            </div>
        </div>
    )
}

export default CharacterBoard
