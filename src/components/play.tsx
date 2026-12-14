import { useContext, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { AppContext } from '../store/app-context'
import { downloadJson, exportFile, exportFileName } from '../store/storage'
import type { Campaign } from '../types'
import AttackDeckPanel from './attack-deck-panel'
import EnemiesOnMapPanel from './enemies-on-map-panel'
import EnemyKindsPanel from './enemy-kinds-panel'
import CampaignNotes from './campaign-notes'
import CharacterBoard from './character-board'
import { isRadio, isTyping } from './keyboard'
import UndoButton from './undo-button'
import EndAdventure from './end-adventure'
import { canLevelUp } from '../domain/progress'
import { HeroClassIcon } from './class-icon'
import {
    combatOf,
    combatParty,
    isPlanningOver,
    MISS_TRACK_SIZE,
    missCount,
    partyTestOf,
    planningOf
} from '../domain/combat'
import { heroTabId, useSelectHero } from './select-hero'
import { useWakeLock } from './use-wake-lock'
import { healthOf, isDefeated, maxHealthOf } from '../domain/health'
import type { CampaignCharacter, Combat, HeroPlanning } from '../types'

export const CampaignNotFound = () => (
    <main className='page-content'>
        <section className='page-intro'>
            <p className='eyebrow'>Lost in the mist</p>
            <h1>Campaign not found</h1>
            <p className='page-description'>
                It is not saved on this device. Import its JSON export to bring it back.
            </p>
        </section>
        <div className='form-footer'>
            <Link className='button button-primary' to='/'>
                All campaigns
            </Link>
        </div>
    </main>
)

/** Where a hero of a combat stands, for the switcher: planning, stopped, or resolution. */
const combatStep = (
    combat: Combat,
    planning: HeroPlanning
): 'planning' | 'stopped' | 'resolution' =>
    combat.resolution ? 'resolution' : isPlanningOver(planning) ? 'stopped' : 'planning'

/** What a tab of the switcher shows and says of a hero. */
type TabView = {
    /** "7/9", or a dash with no max health. */
    health: string
    /**
     * The one short state mark: "⚔ Miss 2/5" in planning, "✓ Miss 3/5" once stopped or in
     * resolution, "Test", "Exhausted" or "Defeated".
     */
    mark: { kind: 'defeated' | 'combat' | 'test' | 'exhausted'; text: string } | null
    /** True with a combat stopped or in resolution, for the color of the mark. */
    stopped: boolean
    levelUp: boolean
    /** The accessible name: "Volgr, health 7 of 11, combat 1, Miss 2 of 5". */
    label: string
}

/**
 * The tab of a hero in the switcher: the health and one short state mark. Defeated comes first,
 * then the combat, then a party test still to draw, then an exhausted hero card. The accessible
 * name says every state.
 */
const tabView = (campaign: Campaign, character: CampaignCharacter): TabView => {
    const max = maxHealthOf(character)
    const health = healthOf(character)
    const hasHealth = max !== null && health !== null
    const defeated = isDefeated(character)
    const combat = combatOf(campaign, character.id)
    const planning = planningOf(campaign, character.id)
    const partyTest = partyTestOf(campaign, character.id)
    const levelUp = canLevelUp(character.progress)
    const parts = [character.name, hasHealth ? `health ${health} of ${max}` : 'health not set']
    if (defeated) parts.push('defeated')
    let combatMark: string | null = null
    let stopped = false
    if (combat && planning) {
        const step = combatStep(combat, planning)
        const miss = missCount(planning)
        stopped = step !== 'planning'
        parts.push(`combat ${combat.number}`)
        if (stopped) parts.push(step)
        parts.push(`Miss ${miss} of ${MISS_TRACK_SIZE}`)
        combatMark = `${stopped ? '✓' : '⚔'} Miss ${miss}/${MISS_TRACK_SIZE}`
    }
    const testToDraw = partyTest !== undefined && !character.test
    if (partyTest)
        parts.push(`party test ${partyTest.number}`, character.test ? 'drawn' : 'to draw')
    if (character.exhausted) parts.push('exhausted')
    if (levelUp) parts.push('level up available')
    const mark: TabView['mark'] = defeated
        ? { kind: 'defeated', text: 'Defeated' }
        : combatMark
          ? { kind: 'combat', text: combatMark }
          : testToDraw
            ? { kind: 'test', text: 'Test' }
            : character.exhausted
              ? { kind: 'exhausted', text: 'Exhausted' }
              : null
    return {
        health: hasHealth ? `${health}/${max}` : '–',
        mark,
        stopped,
        levelUp,
        label: parts.join(', ')
    }
}

/**
 * Which ends of a scrolling row hide tabs, for the fade at that edge. The row is watched while it
 * scrolls and when it or its tabs change size.
 */
const useHiddenEdges = (count: number) => {
    const ref = useRef<HTMLElement>(null)
    const [edges, setEdges] = useState({ start: false, end: false })
    useEffect(() => {
        const row = ref.current
        if (!row) return
        const update = () => {
            const start = row.scrollLeft > 1
            const end = row.scrollLeft + row.clientWidth < row.scrollWidth - 1
            setEdges((current) =>
                current.start === start && current.end === end ? current : { start, end }
            )
        }
        update()
        row.addEventListener('scroll', update, { passive: true })
        const observer =
            typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update)
        observer?.observe(row)
        return () => {
            row.removeEventListener('scroll', update)
            observer?.disconnect()
        }
    }, [count])
    return [ref, edges] as const
}

/** The width of the fade at an edge of the switcher that hides tabs (32px in App.css). */
const EDGE_FADE = 32

const CharacterSwitcher = ({ campaign }: { campaign: Campaign }) => {
    const select = useSelectHero(campaign.id)
    const activeIndex = Math.max(
        0,
        campaign.characters.findIndex((character) => character.id === campaign.activeCharacterId)
    )
    const [rowRef, edges] = useHiddenEdges(campaign.characters.length)

    // Shortcuts: 1 to 9 pick a character, the left and right arrows go to the previous and next one.
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return
            // The arrow keys of a radio group move its choice.
            if (event.key.startsWith('Arrow') && isRadio(event.target)) return
            const count = campaign.characters.length
            if (count === 0) return
            let target: number | null = null
            if (/^[1-9]$/.test(event.key)) target = Number(event.key) - 1
            else if (event.key === 'ArrowRight') target = (activeIndex + 1) % count
            else if (event.key === 'ArrowLeft') target = (activeIndex - 1 + count) % count
            const character = target === null ? undefined : campaign.characters[target]
            if (character) {
                event.preventDefault()
                select(character.id)
            }
        }
        window.addEventListener('keydown', onKey)
        return () => {
            window.removeEventListener('keydown', onKey)
        }
    })

    // A row that scrolls (5 heroes or more on a phone) keeps the active tab in view, clear of the
    // fade at each edge.
    useEffect(() => {
        const row = rowRef.current
        const tab = row?.children[activeIndex]
        if (!row || !(tab instanceof HTMLElement)) return
        const left = tab.offsetLeft - EDGE_FADE
        const right = tab.offsetLeft + tab.offsetWidth + EDGE_FADE
        if (left < row.scrollLeft) row.scrollLeft = Math.max(0, left)
        else if (right > row.scrollLeft + row.clientWidth) row.scrollLeft = right - row.clientWidth
    }, [activeIndex, rowRef])

    const fade = `${edges.start ? 'has-more-before' : ''} ${edges.end ? 'has-more-after' : ''}`
    return (
        // The right end of the bar has room for one more control, next to the row of heroes.
        <div className='character-switcher-bar'>
            <nav ref={rowRef} className={`character-switcher ${fade}`} aria-label='Characters'>
                {campaign.characters.map((character, index) => {
                    const isActive = index === activeIndex
                    const view = tabView(campaign, character)
                    const state = [
                        isActive ? 'is-active' : '',
                        character.exhausted ? 'is-exhausted' : '',
                        isDefeated(character) ? 'is-defeated' : ''
                    ].join(' ')
                    return (
                        <button
                            key={character.id}
                            id={heroTabId(character.id)}
                            type='button'
                            className={`switch-chip ${state}`}
                            aria-pressed={isActive}
                            aria-label={view.label}
                            onClick={() => {
                                select(character.id)
                            }}
                            title={index < 9 ? `Shortcut: ${index + 1}` : undefined}
                        >
                            <span className='switch-name'>{character.name}</span>
                            <span className='switch-line'>
                                <span className='switch-meta'>
                                    <HeroClassIcon character={character} size={14} />
                                    <span className='switch-health'>
                                        <span className='switch-heart' aria-hidden='true'>
                                            ♥
                                        </span>
                                        {view.health}
                                    </span>
                                    {view.levelUp && (
                                        <span className='level-up-mark' title='Level up available'>
                                            ★
                                        </span>
                                    )}
                                </span>
                                {view.mark && (
                                    <span
                                        className={`switch-mark is-${view.mark.kind} ${view.stopped ? 'is-stopped' : ''}`}
                                    >
                                        {view.mark.text}
                                    </span>
                                )}
                            </span>
                        </button>
                    )
                })}
            </nav>
        </div>
    )
}

const Play = () => {
    const { campaignId } = useParams()
    const [state] = useContext(AppContext)
    const wakeLock = useWakeLock()
    const campaign = state.campaigns.find((item) => item.id === campaignId)
    if (!campaign) return <CampaignNotFound />

    const active =
        campaign.characters.find((character) => character.id === campaign.activeCharacterId) ??
        campaign.characters[0]

    return (
        <main className='page-content play-page'>
            <nav className='page-nav' aria-label='Page navigation'>
                <Link className='text-link' to='/'>
                    ← All campaigns
                </Link>
                <div className='page-nav-actions'>
                    <button
                        type='button'
                        className='text-link link-button'
                        onClick={() => {
                            downloadJson(exportFileName(campaign.name), exportFile([campaign]))
                        }}
                    >
                        Export JSON
                    </button>
                    <Link className='text-link' to={`/c/${campaign.id}/share`}>
                        Share
                    </Link>
                    <Link className='text-link' to={`/c/${campaign.id}/journal`}>
                        Journal
                    </Link>
                    <Link className='text-link' to={`/c/${campaign.id}/manage`}>
                        Manage
                    </Link>
                </div>
            </nav>
            <div className='campaign-bar'>
                <p className='campaign-title'>
                    <span className='section-kicker'>Campaign</span> {campaign.name}
                </p>
                <div className='campaign-bar-actions'>
                    {wakeLock.supported && (
                        <button
                            type='button'
                            className={`button button-quiet button-small ${wakeLock.enabled ? 'is-on' : ''}`}
                            aria-pressed={wakeLock.enabled}
                            onClick={() => {
                                void wakeLock.toggle()
                            }}
                        >
                            {wakeLock.enabled ? '☀ Screen stays on' : '☾ Keep screen on'}
                        </button>
                    )}
                    <EndAdventure campaign={campaign} />
                    <UndoButton campaign={campaign} />
                </div>
            </div>
            {active ? (
                <>
                    <CharacterSwitcher campaign={campaign} />
                    <CharacterBoard
                        key={active.id}
                        campaignId={campaign.id}
                        character={active}
                        planning={planningOf(campaign, active.id)}
                        party={combatParty(campaign, active.id)}
                    />
                    <AttackDeckPanel campaign={campaign} />
                    <EnemiesOnMapPanel campaign={campaign} />
                    <EnemyKindsPanel campaign={campaign} />
                    <CampaignNotes campaign={campaign} />
                    <p className='shortcut-hint'>
                        Keys: <kbd>1</kbd>–<kbd>9</kbd> or <kbd>←</kbd> <kbd>→</kbd> switch hero,{' '}
                        <kbd>C</kbd> start combat, <kbd>Esc</kbd> close the picker, <kbd>D</kbd>{' '}
                        draw, <kbd>S</kbd> stop drawing, <kbd>E</kbd> exhaust hero card,{' '}
                        <kbd>V</kbd> start resolution, <kbd>T</kbd> test, <kbd>P</kbd> party test,{' '}
                        <kbd>F</kbd> free draw, <kbd>R</kbd> put it back, <kbd>X</kbd> add XP,{' '}
                        <kbd>U</kbd> undo.
                    </p>
                </>
            ) : (
                <div className='empty-runes'>
                    <span className='empty-runes-mark' aria-hidden='true'>
                        ✧
                    </span>
                    <p>This campaign has no character</p>
                    <Link className='text-link' to={`/c/${campaign.id}/manage`}>
                        Add characters
                    </Link>
                </div>
            )}
        </main>
    )
}

export default Play
