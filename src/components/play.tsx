import { useContext, useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { AppContext } from '../store/app-context'
import { downloadJson, exportFile, exportFileName } from '../store/storage'
import type { Campaign } from '../types'
import AttackDeckPanel from './attack-deck-panel'
import EnemiesOnMapPanel from './enemies-on-map-panel'
import EnemyKindsPanel from './enemy-kinds-panel'
import CampaignNotes from './campaign-notes'
import CharacterBoard from './character-board'
import DisplayedRune from './displayed-rune'
import { isTyping } from './keyboard'
import UndoButton from './undo-button'
import EndAdventure from './end-adventure'
import { canLevelUp, heroLevel } from '../domain/progress'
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
import { useWakeLock } from './use-wake-lock'
import { healthOf, isDefeated, MAX_CHRONICLE_POINTS, maxHealthOf } from '../domain/health'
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
const combatStep = (combat: Combat, planning: HeroPlanning): string =>
    combat.resolution ? 'Resolution' : isPlanningOver(planning) ? 'Stopped' : 'Planning'

/** The short line of the switcher: "Health 7/9 · Chronicle 3/12". */
const tracksLine = (character: CampaignCharacter): string => {
    const max = maxHealthOf(character)
    const health = healthOf(character)
    const healthText =
        max === null || health === null ? 'Health not set' : `Health ${health}/${max}`
    return `${healthText} · Chronicle ${character.chroniclePoints}/${MAX_CHRONICLE_POINTS}`
}

const CharacterSwitcher = ({ campaign }: { campaign: Campaign }) => {
    const [, dispatch] = useContext(AppContext)
    const select = (characterId: string) => {
        dispatch({ type: 'character/select', campaignId: campaign.id, characterId })
    }
    const activeIndex = Math.max(
        0,
        campaign.characters.findIndex((character) => character.id === campaign.activeCharacterId)
    )

    // Shortcuts: 1 to 9 pick a character, the left and right arrows go to the previous and next one.
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return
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

    return (
        <nav className='character-switcher' aria-label='Characters'>
            {campaign.characters.map((character, index) => {
                const isActive = index === activeIndex
                const combat = combatOf(campaign, character.id)
                const planning = planningOf(campaign, character.id)
                const partyTest = partyTestOf(campaign, character.id)
                return (
                    <button
                        key={character.id}
                        type='button'
                        className={`switch-chip ${isActive ? 'is-active' : ''}`}
                        aria-pressed={isActive}
                        onClick={() => {
                            select(character.id)
                        }}
                        title={index < 9 ? `Shortcut: ${index + 1}` : undefined}
                    >
                        <span className='switch-name'>
                            {index < 9 && <kbd aria-hidden='true'>{index + 1}</kbd>}
                            <HeroClassIcon character={character} size={18} />
                            {character.name}
                            {character.exhausted && (
                                <span className='exhausted-mark' title='Hero card exhausted'>
                                    Exhausted
                                </span>
                            )}
                            {isDefeated(character) && (
                                <span className='defeated-mark' title='No health left'>
                                    Defeated
                                </span>
                            )}
                        </span>
                        <span className='switch-health'>{tracksLine(character)}</span>
                        <span className='switch-status'>
                            {character.bag.inBag.length} in bag · {character.bag.drawn.length} drawn
                            {' · '}Lv {heroLevel(character.progress)}
                            {canLevelUp(character.progress) && (
                                <span className='level-up-mark' title='Level up available'>
                                    {' '}
                                    ★<span className='visually-hidden'> level up available</span>
                                </span>
                            )}
                        </span>
                        {combat && planning && (
                            <span
                                className={`switch-combat ${isPlanningOver(planning) ? 'is-stopped' : 'is-planning'}`}
                            >
                                Combat {combat.number} · {combatStep(combat, planning)} · Miss{' '}
                                {missCount(planning)}/{MISS_TRACK_SIZE}
                            </span>
                        )}
                        {partyTest && (
                            <span
                                className={`switch-party-test ${character.test ? 'is-drawn' : 'is-to-draw'}`}
                            >
                                Party test {partyTest.number} ·{' '}
                                {character.test ? 'Drawn' : 'To draw'}
                            </span>
                        )}
                        <span className='switch-runes' aria-hidden='true'>
                            {character.bag.drawn.map((rune, runeIndex) => (
                                <DisplayedRune
                                    key={`${character.id}-${runeIndex}`}
                                    type={rune}
                                    size={16}
                                />
                            ))}
                        </span>
                    </button>
                )
            })}
        </nav>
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
