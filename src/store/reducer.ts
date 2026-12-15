import type { RuneType } from '../enums'
import {
    addStartingRune,
    endAdventure,
    gainRune,
    removeRune,
    removeStartingRune,
    resetStartingRunes
} from '../domain/bag-contents'
import {
    addCompanion,
    readyCompanions,
    removeCompanion,
    renameCompanion,
    setCompanionUsed
} from '../domain/companions'
import { addTitle, canToggleTitle, removeTitle, toggleTitle } from '../domain/titles'
import { classOf } from '../domain/progress'
import {
    addItem,
    applyItemUse,
    canAddStartingItem,
    moveItem,
    newItem,
    removeItem,
    startingItem,
    type ItemPlace,
    type NewItem
} from '../domain/items'
import {
    defaultRunesFor,
    logEntry,
    MAX_LOG_ENTRIES,
    newId,
    nowIso,
    trimUndo
} from '../domain/campaign'
import { freeDraw, returnAll, returnRune } from '../domain/bag'
import { isUntouchedAttackDeck, revealAttackCard, shuffleAttackDeck } from '../domain/attack-deck'
import {
    canAttack,
    enemyAttackBlock,
    enemyDrawBlock,
    healthLoss,
    isValidDefense,
    recordEnemyAttack,
    withPendingCard
} from '../domain/enemy-attacks'
import {
    combatsAfterHeroCount,
    combatsAfterKindEdit,
    defeatEnemy,
    enemiesOf,
    enemyKindFrom,
    enemyViewsOf,
    heroesInGame,
    hitEnemy,
    isEnemyKindInUse,
    mapAfterHeroCount,
    mapAfterKindEdit,
    MAX_ENEMY_KINDS,
    survivorsOf,
    takeFromMap,
    withSurvivors,
    type EnemyKindInput,
    type EnemyPick
} from '../domain/enemies'
import { addDraw } from '../domain/luck'
import {
    backInTheGame,
    changeChroniclePoints,
    changeHealth,
    isDefeated,
    loseHealth,
    resetTracks,
    setMaxHealth
} from '../domain/health'
import { changeHumTokens, clearHumTokens } from '../domain/hum-tokens'
import { changeSheikStance, resetSheikStance } from '../domain/sheik-stance'
import { changeRotTokens, clearRotTokens } from '../domain/rot-tokens'
import {
    changeThornrootTokens,
    clearThornrootTokens,
    thornrootLeft
} from '../domain/thornroot-tokens'
import { changeGuardHealth, restoreGuards, toggleGuard, type GuardIndex } from '../domain/guards'
import {
    castHexes,
    consumeHexes,
    drawSizeOf,
    endHexRound,
    forecastHexes,
    restoreHexes,
    setBattlecry,
    spendBonusRunes,
    strengthenHexes,
    useHex
} from '../domain/hexes'
import { exhaustHeroCard, refreshHeroCard } from '../domain/hero-card'
import { setUpHero } from '../domain/hero-setup'
import {
    addStatus,
    applyStatusTotals,
    clearStatuses,
    isStatusToken,
    removeStatus,
    statusMoves
} from '../domain/statuses'
import { drawForTest, endTest, isValidTest, redrawForTest } from '../domain/hero-test'
import {
    canHoldHeroes,
    canJoinPartyTest,
    isOutcomePair,
    nextPartyTestNumber
} from '../domain/party-test'
import {
    canPickMore,
    discardFeats,
    drawFeats,
    drawnFeatCards,
    fullFeatDeck,
    handFeats,
    withHandLevels,
    isFullFeatDeck,
    togglePickedFeat,
    discardFeatCard,
    withTrueFeatDeck
} from '../domain/feat-deck'
import {
    canJoinCombat,
    canStartResolution,
    combatOf,
    endCombatForHero,
    exhaustInPlanning,
    moveRune,
    nextCombatNumber,
    partyTestOf,
    placeGroup,
    placeRune,
    planningOf,
    sendBackToBag,
    startPlanning,
    startResolution,
    stopPlanning,
    COMBAT_END_XP,
    type CombatEnd,
    type RunePlace,
    type RuneSource
} from '../domain/combat'
import type {
    AppData,
    AttackCardKind,
    AttackDeck,
    AttackDeckMode,
    BagState,
    Campaign,
    CampaignCharacter,
    Combat,
    Enemy,
    EnemyKind,
    FeatCardId,
    FeatMode,
    HeroPlanning,
    HeroTest,
    Item,
    Journal,
    LogEntry,
    LogKind,
    OutcomePair,
    PartyTest,
    Progress,
    Rune,
    SheikStance,
    SlotRef,
    StatusMoves,
    StatusToken,
    UndoEntry,
    UndoKind
} from '../types'

export type Action =
    | { type: 'campaign/create'; campaign: Campaign }
    | { type: 'campaign/import'; campaigns: Campaign[] }
    | { type: 'campaign/delete'; campaignId: string }
    | {
          type: 'campaign/update'
          campaignId: string
          changes: Partial<Pick<Campaign, 'name' | 'notes'>>
      }
    | { type: 'character/add'; campaignId: string; character: CampaignCharacter }
    | { type: 'character/remove'; campaignId: string; characterId: string }
    | { type: 'character/move'; campaignId: string; characterId: string; offset: -1 | 1 }
    | { type: 'character/select'; campaignId: string; characterId: string }
    | {
          type: 'character/update'
          campaignId: string
          characterId: string
          changes: Partial<Pick<CampaignCharacter, 'name' | 'notes'>>
      }
    | {
          type: 'character/rune'
          campaignId: string
          characterId: string
          rune: RuneType
          /** 1 gains a rune, -1 removes one (a gained rune first). */
          delta: 1 | -1
          /** Set to change the starting runes (the hero card) instead. */
          starting?: boolean | undefined
      }
    | { type: 'character/reset-runes'; campaignId: string; characterId: string }
    /**
     * A Title for a hero (R p.15). It is active when the hero has fewer than 4 active Titles.
     * With `fromGained`, a gained rune of each Title rune type becomes the Title rune.
     */
    | {
          type: 'title/add'
          campaignId: string
          characterId: string
          name: string
          runes: RuneType[]
          mandatory: boolean
          fromGained: boolean
      }
    /** A Companion for a hero (R p.13): the name the players typed. It starts ready. */
    | { type: 'companion/add'; campaignId: string; characterId: string; name: string }
    | {
          type: 'companion/rename'
          campaignId: string
          characterId: string
          companionId: string
          name: string
      }
    /** Marks a Companion used (R p.13) or ready again: at any time, the players check the rules. */
    | {
          type: 'companion/set-used'
          campaignId: string
          characterId: string
          companionId: string
          used: boolean
      }
    | { type: 'companion/remove'; campaignId: string; characterId: string; companionId: string }
    /** Turns a Title on or off: in no combat, no test and with no rune on the table. */
    | { type: 'title/toggle'; campaignId: string; characterId: string; titleId: string }
    /** Removes a Title. An active Title also takes its runes out of the bag. */
    | { type: 'title/remove'; campaignId: string; characterId: string; titleId: string }
    /**
     * An item for the Items deck of a hero, at the top or the bottom (R p.14): the starting item
     * of a class, or a typed item. Outside a combat and a test.
     */
    | { type: 'item/add'; campaignId: string; characterId: string; item: NewItem; at: ItemPlace }
    /** Moves an item 1 place up (-1) or down (1) in the deck: outside a combat and a test. */
    | { type: 'item/move'; campaignId: string; characterId: string; itemId: string; offset: -1 | 1 }
    /** Removes an item from the deck: outside a combat and a test. */
    | { type: 'item/remove'; campaignId: string; characterId: string; itemId: string }
    /**
     * Uses the active item in a combat: an Instant item in planning, any item in resolution, once
     * per combat. The hero pays its cost and the item goes to the bottom of the deck (R p.14).
     */
    | { type: 'item/use'; campaignId: string; characterId: string; itemId: string }
    /** A tap on the health track: 1 gains 1 health, -1 loses 1 (R p.12). */
    | { type: 'character/health'; campaignId: string; characterId: string; delta: 1 | -1 }
    /** A tap on the Chronicle points track: 1 gains 1 point, -1 loses 1 (R p.12). */
    | { type: 'character/chronicle'; campaignId: string; characterId: string; delta: 1 | -1 }
    /** A tap on the Hum tokens of Vorkal: 1 gains 1 token, -1 loses 1 (DW p.4). */
    | { type: 'character/hum-tokens'; campaignId: string; characterId: string; delta: 1 | -1 }
    /** A tap on a stance of Sheik, Dora's companion (LS p.3). */
    | {
          type: 'character/sheik-stance'
          campaignId: string
          characterId: string
          stance: SheikStance
      }
    /** A tap on the Rot tokens of Yrvvi: 1 gains 1 token, -1 discards 1 (LS p.3). */
    | { type: 'character/rot-tokens'; campaignId: string; characterId: string; delta: 1 | -1 }
    /** A Thornroot token gained (1) or spent (-1) by a hero; a gain stops at 12 tokens in the party. */
    | {
          type: 'character/thornroot-tokens'
          campaignId: string
          characterId: string
          delta: 1 | -1
      }
    /** "Thorn Beast in play": the hero boards show the Thornroot tokens. A setting, no undo. */
    | { type: 'campaign/thorn-beast'; campaignId: string; inPlay: boolean }
    /** A tap on the health of a guard of a Warlord: 1 gains 1 health, -1 loses 1 (WL p.4). */
    | {
          type: 'character/guard-health'
          campaignId: string
          characterId: string
          guard: GuardIndex
          delta: 1 | -1
      }
    /** Flips a guard of a Warlord between refreshed and exhausted (WL p.4). */
    | { type: 'character/guard-toggle'; campaignId: string; characterId: string; guard: GuardIndex }
    /**
     * A cast of a Warlock (WM p.5): these Hexes of the pool, face up, go to the first column. The
     * random pick, or the choice of a revealed Hex, happens outside the reducer.
     */
    | { type: 'hexes/cast'; campaignId: string; characterId: string; tokens: number[] }
    /** Consume (WM p.5): these Hexes of the card go back to the pool, face down. */
    | { type: 'hexes/consume'; campaignId: string; characterId: string; tokens: number[] }
    /** Forecast (WM p.5): these face-down Hexes of the pool are revealed, picked outside the reducer. */
    | { type: 'hexes/forecast'; campaignId: string; characterId: string; tokens: number[] }
    /** Strengthen (WM p.5): these Hexes of the second column move back to the first. */
    | { type: 'hexes/strengthen'; campaignId: string; characterId: string; tokens: number[] }
    /** Use (WM p.5): a Hex of the card works once, and flips face down. */
    | { type: 'hexes/use'; campaignId: string; characterId: string; token: number }
    /** End round (WM p.5): the second column leaves, the first moves to the second, face up. */
    | { type: 'hexes/end-round'; campaignId: string; characterId: string }
    /** The Battlecry toggle: each Hex works twice this round while it is on. The app checks nothing. */
    | { type: 'hexes/battlecry'; campaignId: string; characterId: string; on: boolean }
    /** The max health the players read on the hero card (R p.8). */
    | { type: 'character/max-health'; campaignId: string; characterId: string; maxHealth: number }
    /**
     * The setup card: the starting runes and the max health from the hero card, as one undo
     * step. Not in a combat or a test.
     */
    | {
          type: 'character/setup'
          campaignId: string
          characterId: string
          runes: Rune[]
          maxHealth: number
      }
    /** "Back in the game": a defeated hero returns with 6 health (R p.33). */
    | { type: 'character/back-in-game'; campaignId: string; characterId: string }
    /** "Add status": a status token in the leftmost slot of the status track (R p.20). */
    | { type: 'character/status-add'; campaignId: string; characterId: string; token: StatusToken }
    /** Removes the status token of one slot, from 0 for the leftmost. */
    | { type: 'character/status-remove'; campaignId: string; characterId: string; index: number }
    | { type: 'campaign/end-adventure'; campaignId: string }
    /**
     * The enemy attack card the players revealed or the app drew (R p.17). The random draw of
     * "Draw in the app" happens outside the reducer: the component dispatches the kind it drew.
     */
    | { type: 'attack-deck/reveal'; campaignId: string; kind: AttackCardKind }
    /** "Shuffle deck": every card goes back in the enemy attack deck. */
    | { type: 'attack-deck/shuffle'; campaignId: string }
    /** "Record my cards" or "Draw in the app". */
    | { type: 'attack-deck/mode'; campaignId: string; mode: AttackDeckMode }
    /** An enemy kind the players typed (R p.16). Ignored with no name or a stat out of range. */
    | { type: 'enemy-kind/add'; campaignId: string; kind: EnemyKindInput }
    /** New stats for an enemy kind, for a new Enemy card that replaces the old one. */
    | { type: 'enemy-kind/edit'; campaignId: string; kindId: string; kind: EnemyKindInput }
    /** Removes an enemy kind that no enemy of a combat uses. */
    | { type: 'enemy-kind/remove'; campaignId: string; kindId: string }
    /**
     * A hero attack on an enemy with its attack total: the enemy takes the total minus its
     * defense, at least 0, and the damage above its health left is lost (R p.12, p.27).
     */
    | {
          type: 'enemy/attack'
          campaignId: string
          combatId: string
          enemyId: string
          /** The hero who attacks: in the combat, and not defeated (R p.27). */
          characterId: string
          total: number
      }
    /** An effect that defeats an enemy at once. */
    | { type: 'enemy/defeat'; campaignId: string; combatId: string; enemyId: string }
    /** An enemy that is not in this combat after all: it leaves the combat, not defeated. */
    | { type: 'enemy/remove'; campaignId: string; combatId: string; enemyId: string }
    /**
     * An enemy attack in resolution (R p.27): the defending hero, the card of the enemy attack
     * deck (recorded, or drawn at random outside the reducer) and the defense of the hero. The
     * hero loses the attack plus the modifier minus the defense, at least 0.
     */
    | {
          type: 'enemy/attack-hero'
          campaignId: string
          combatId: string
          enemyId: string
          /** The defending hero: in the combat, and not defeated. */
          characterId: string
          card: AttackCardKind
          /** The total defense of the hero: Blocks and defense statuses. */
          defense: number
      }
    /**
     * "Draw the attack card" for the next attack of an enemy, in "Draw in the app" mode: the card
     * drawn at random outside the reducer, among the cards left. It stays on the enemy until its
     * attack is resolved.
     */
    | {
          type: 'enemy/draw-card'
          campaignId: string
          combatId: string
          enemyId: string
          card: AttackCardKind
      }
    /** Removes an enemy still on the map, for an effect that removes it. */
    | { type: 'enemy/remove-from-map'; campaignId: string; enemyId: string }
    | { type: 'campaign/journal'; campaignId: string; journal: Journal }
    | {
          type: 'character/progress'
          campaignId: string
          characterId: string
          progress: Progress
          /** Set for a change the players may undo (XP, level up). A feat rename is not undoable. */
          undoKind?: UndoKind | undefined
      }
    | { type: 'campaign/undo'; campaignId: string }
    | {
          /** A free draw for a card effect. Not in a combat, nor during a test. */
          type: 'free/draw'
          campaignId: string
          characterId: string
          /** The runes drawn at random from the bag, outside the reducer. */
          runes: RuneType[]
      }
    /** Puts one rune of a free draw back in the bag: `index` in the runes on the table. */
    | { type: 'free/return'; campaignId: string; characterId: string; index: number }
    /** Puts every rune of a free draw back in the bag. */
    | { type: 'free/return-all'; campaignId: string; characterId: string }
    | {
          type: 'combat/start'
          campaignId: string
          /** The id of the new combat, made outside the reducer. */
          combatId: string
          /** A hero of the region, not in a combat yet. */
          characterId: string
          /** The other heroes of that region who fight too. A hero already in a combat stays out. */
          others?: string[] | undefined
          /** The feat mode of each hero, by hero id. A hero not in it keeps its last mode. */
          featModes?: Record<string, FeatMode> | undefined
          /**
           * The feat cards drawn at random from the deck of each hero in draw mode, by hero id,
           * outside the reducer. A hero in draw mode not in it draws no card.
           */
          drawnFeats?: Record<string, FeatCardId[]> | undefined
          /** The enemies of the region (R p.24): a kind of the campaign and a count. */
          enemies?: EnemyPick[] | undefined
          /**
           * The ids of the enemies still on the map that fight in this combat: they leave the map
           * with their damage, before the new enemies.
           */
          fromMap?: string[] | undefined
      }
    | {
          type: 'combat/draw'
          campaignId: string
          characterId: string
          /** The runes drawn at random from the bag, outside the reducer. */
          runes: RuneType[]
      }
    | {
          type: 'combat/move'
          campaignId: string
          characterId: string
          from: RunePlace
          index: number
      }
    | {
          /**
           * A tap that places a rune to place, or moves a rune of the last group, on a free rune
           * slot (`to`), or "on a feat" with no known slot (`to` null).
           */
          type: 'combat/place'
          campaignId: string
          characterId: string
          source: RuneSource
          to: SlotRef | null
      }
    | { type: 'combat/stop'; campaignId: string; characterId: string }
    /** A tap on a feat card in pick mode: it picks the card, or unpicks a picked one. */
    | { type: 'combat/pick-feat'; campaignId: string; characterId: string; card: FeatCardId }
    | {
          /**
           * "Draw 1 more feat", for an effect that plays a feat (FAQ p.1). In draw mode, `card`
           * is drawn at random from the deck, outside the reducer; in pick mode, the players may
           * tap 1 more card.
           */
          type: 'combat/more-feat'
          campaignId: string
          characterId: string
          card?: FeatCardId | undefined
      }
    /**
     * "Discard" on a card in hand, for an effect that discards a feat card (WM p.5), in planning
     * or in resolution. Its runes stay out of the bag until the combat ends.
     */
    | { type: 'combat/discard-feat'; campaignId: string; characterId: string; card: FeatCardId }
    /** Puts every feat card of a hero back in the deck pile. Not in a combat. */
    | { type: 'character/reset-feat-deck'; campaignId: string; characterId: string }
    | {
          type: 'combat/send-back'
          campaignId: string
          characterId: string
          /** The index of the rune on the feats. */
          index: number
      }
    | {
          type: 'combat/end'
          campaignId: string
          /** The combat that ends. The other combats of the campaign go on. */
          combatId: string
          /** Enemies defeated (each hero in the combat gains 1 XP) or Combat over (no XP). */
          end: CombatEnd
      }
    /**
     * "Start resolution" for a combat whose heroes are all done planning: the effect of each
     * hero's Miss track is kept from then on.
     */
    | { type: 'combat/resolve'; campaignId: string; combatId: string }
    /** "Exhaust hero card" in planning: the card flips and the last group returns to the bag. */
    | { type: 'combat/exhaust'; campaignId: string; characterId: string }
    /** A forced exhaust: an effect flips the hero card, and no rune returns to the bag. */
    | { type: 'character/exhaust'; campaignId: string; characterId: string }
    | { type: 'character/refresh'; campaignId: string; characterId: string }
    | {
          /** The draw of a test: it starts the test. Not in a combat, nor during another test. */
          type: 'test/draw'
          campaignId: string
          characterId: string
          test: HeroTest
          /** The runes drawn at random from every rune of the bag, outside the reducer. */
          runes: RuneType[]
      }
    | {
          /** "Exhaust and draw again": the card flips, the runes drawn go back, `runes` come out. */
          type: 'test/redraw'
          campaignId: string
          characterId: string
          runes: RuneType[]
      }
    /** Ends the test of one hero. A hero in a party test ends with the party test. */
    | { type: 'test/end'; campaignId: string; characterId: string }
    | {
          /**
           * A party test: the heroes of one region test together (R p.21). Each hero then draws
           * in their own test, with the type and the difficulty of the party test.
           */
          type: 'party-test/start'
          campaignId: string
          /** The id of the new party test, made outside the reducer. */
          testId: string
          /**
           * The heroes of the region. A hero in a combat, a test or a party test refuses the
           * whole start.
           */
          characterIds: string[]
          test: HeroTest
          outcome: OutcomePair
      }
    /** "End test" of a party test: every rune of its heroes goes back in their bags. */
    | { type: 'party-test/end'; campaignId: string; testId: string }

/** The undo steps of taps: the taps of one hero in a row share one step. */
const TAP_KINDS: UndoKind[] = ['feat-pick', 'rune-place']

/** The undo steps of a series of changes: the changes of one hero in a row share one step. */
const SERIES_KINDS: UndoKind[] = [
    'edit',
    'xp',
    'health',
    'chronicle',
    'hum-tokens',
    'rot-tokens',
    'thornroot-tokens',
    'guard-1-health',
    'guard-2-health'
]

/** The undo step of the health of each guard: the taps in a row on one guard share one step. */
const GUARD_HEALTH_KINDS = ['guard-1-health', 'guard-2-health'] as const satisfies UndoKind[]

/** The undo step of a flip of each guard: one step per flip. */
const GUARD_STATE_KINDS = ['guard-1-state', 'guard-2-state'] as const satisfies UndoKind[]

/** The deck with a new item, or the same deck when the item is refused. */
const addNewItem = (character: CampaignCharacter, input: NewItem, at: ItemPlace) => {
    const item = newItem(newId(), input)
    return item ? addItem(character.items, item, at) : character.items
}

/** The undo step of each end of a combat. */
const END_UNDO_KINDS: Record<CombatEnd, UndoKind> = {
    victory: 'combat-victory',
    over: 'combat-end'
}

/** The free draw actions. */
type FreeAction = Extract<Action, { type: 'free/draw' | 'free/return' | 'free/return-all' }>

/** The single source of the undo step and the log entry of each free draw action. */
const FREE_KINDS = {
    'free/draw': 'free',
    'free/return': 'return',
    'free/return-all': 'reset'
} as const satisfies Record<FreeAction['type'], LogKind & UndoKind>

/** The change of a character/rune action: a gain or a removal, of any rune or of a starting rune. */
const RUNE_CHANGES = {
    [1]: { bag: gainRune, starting: addStartingRune },
    [-1]: { bag: removeRune, starting: removeStartingRune }
} as const

const updateCampaign = (
    state: AppData,
    campaignId: string,
    update: (campaign: Campaign) => Campaign
): AppData => {
    const index = state.campaigns.findIndex((campaign) => campaign.id === campaignId)
    const current = state.campaigns[index]
    if (!current) return state
    const next = update(current)
    if (next === current) return state
    const campaigns = [...state.campaigns]
    campaigns[index] = { ...next, updatedAt: nowIso() }
    return { ...state, campaigns }
}

const updateCharacter = (
    state: AppData,
    campaignId: string,
    characterId: string,
    update: (character: CampaignCharacter) => CampaignCharacter
): AppData =>
    updateCampaign(state, campaignId, (campaign) => {
        const index = campaign.characters.findIndex((character) => character.id === characterId)
        const current = campaign.characters[index]
        if (!current) return campaign
        const next = update(current)
        if (next === current) return campaign
        const characters = [...campaign.characters]
        characters[index] = next
        return { ...campaign, characters }
    })

/** The state of a character before an action, for the undo list. */
const snapshot = (character: CampaignCharacter, kind: UndoKind, group?: string): UndoEntry => ({
    id: newId(),
    characterId: character.id,
    kind,
    ...(group === undefined ? {} : { group }),
    runes: character.runes,
    gained: character.gained,
    titles: character.titles,
    companions: character.companions,
    items: character.items,
    bag: character.bag,
    log: character.log,
    luck: character.luck,
    progress: character.progress,
    exhausted: character.exhausted,
    test: character.test,
    featDeck: character.featDeck,
    featMode: character.featMode,
    maxHealth: character.maxHealth,
    health: character.health,
    chroniclePoints: character.chroniclePoints,
    statuses: character.statuses,
    humTokens: character.humTokens,
    sheikStance: character.sheikStance,
    rotTokens: character.rotTokens,
    thornrootTokens: character.thornrootTokens,
    guards: character.guards,
    hexes: character.hexes
})

const restore = (current: CampaignCharacter, entry: UndoEntry): CampaignCharacter => ({
    ...current,
    runes: entry.runes,
    gained: entry.gained,
    // A step saved before Titles keeps the Titles the character has now.
    titles: entry.titles ?? current.titles,
    // A step saved before Companions keeps the Companions the character has now.
    companions: entry.companions ?? current.companions,
    // A step saved before items keeps the Items deck the character has now.
    items: entry.items ?? current.items,
    bag: entry.bag,
    log: entry.log,
    luck: entry.luck,
    exhausted: entry.exhausted,
    test: entry.test ?? null,
    featDeck: entry.featDeck,
    featMode: entry.featMode,
    // A step saved before health tracking keeps the tracks the character has now.
    maxHealth: entry.maxHealth === undefined ? current.maxHealth : entry.maxHealth,
    health: entry.health === undefined ? current.health : entry.health,
    chroniclePoints: entry.chroniclePoints ?? current.chroniclePoints,
    // A step saved before status tokens keeps the tokens the character has now.
    statuses: entry.statuses ?? current.statuses,
    // A step saved before Hum tokens keeps the tokens the character has now.
    humTokens: entry.humTokens ?? current.humTokens,
    // A step saved before the Sheik stance keeps the stance the character has now.
    sheikStance: entry.sheikStance ?? current.sheikStance,
    // A step saved before Rot tokens keeps the tokens the character has now.
    rotTokens: entry.rotTokens ?? current.rotTokens,
    // A step saved before Thornroot tokens keeps the tokens the character has now.
    thornrootTokens: entry.thornrootTokens ?? current.thornrootTokens,
    // A step saved before guards keeps the guards the character has now.
    guards: entry.guards ?? current.guards,
    // A step saved before Hexes keeps the Hexes the character has now.
    hexes: entry.hexes ?? current.hexes,
    // Names and the class are not undo steps: keep the ones typed since the snapshot.
    progress: {
        ...entry.progress,
        heroClass: current.progress.heroClass,
        feats: entry.progress.feats.map((feat) => ({
            ...feat,
            customName:
                current.progress.feats.find((item) => item.slot === feat.slot)?.customName ?? null
        }))
    }
})

/**
 * Updates one character and keeps its state before the change in the undo list of the campaign.
 */
const updateCharacterWithUndo = (
    state: AppData,
    campaignId: string,
    characterId: string,
    kind: UndoKind,
    update: (character: CampaignCharacter) => CampaignCharacter
): AppData =>
    updateCampaign(state, campaignId, (campaign) => {
        const index = campaign.characters.findIndex((character) => character.id === characterId)
        const current = campaign.characters[index]
        if (!current) return campaign
        const next = update(current)
        if (next === current) return campaign
        const characters = [...campaign.characters]
        characters[index] = next
        // A series of bag, XP, health, Chronicle point, Hum token or guard health changes on one
        // character is one undo step: it keeps the state before the series.
        const last = campaign.undo.at(-1)
        if (
            SERIES_KINDS.includes(kind) &&
            last?.kind === kind &&
            last.characterId === characterId
        ) {
            return { ...campaign, characters }
        }
        const entry = snapshot(current, kind)
        return { ...campaign, characters, undo: trimUndo([...campaign.undo, entry]) }
    })

/** The hero that owns a step of the whole campaign: the selected hero, or the first one. */
const stepOwner = (campaign: Campaign): CampaignCharacter | undefined =>
    campaign.characters.find((character) => character.id === campaign.activeCharacterId) ??
    campaign.characters[0]

/**
 * Replaces the enemy kinds of a campaign, as one undo step that keeps the kinds before the
 * change, in the same way as the enemy attack deck. An edit that defeats enemies also changes
 * the combats: the same step keeps them.
 */
const withEnemyKinds = (
    campaign: Campaign,
    kind: UndoKind,
    enemyKinds: EnemyKind[],
    combats: Combat[] = campaign.combats,
    enemiesOnMap: Enemy[] = campaign.enemiesOnMap
): Campaign => {
    const owner = stepOwner(campaign)
    const changedCombats = combats !== campaign.combats
    const changedMap = enemiesOnMap !== campaign.enemiesOnMap
    if (!owner) return { ...campaign, enemyKinds, combats, enemiesOnMap }
    const entry: UndoEntry = {
        ...snapshot(owner, kind, newId()),
        enemyKinds: campaign.enemyKinds,
        ...(changedCombats ? { combats: campaign.combats } : {}),
        ...(changedMap ? { enemiesOnMap: campaign.enemiesOnMap } : {})
    }
    return {
        ...campaign,
        enemyKinds,
        combats,
        enemiesOnMap,
        undo: trimUndo([...campaign.undo, entry])
    }
}

/**
 * Replaces the enemies still on the map, as one undo step that keeps the list before the change,
 * owned like a step of the enemy kinds.
 */
const withEnemiesOnMap = (campaign: Campaign, kind: UndoKind, enemiesOnMap: Enemy[]): Campaign => {
    const owner = stepOwner(campaign)
    if (!owner) return { ...campaign, enemiesOnMap }
    const entry: UndoEntry = {
        ...snapshot(owner, kind, newId()),
        enemiesOnMap: campaign.enemiesOnMap
    }
    return { ...campaign, enemiesOnMap, undo: trimUndo([...campaign.undo, entry]) }
}

/**
 * Changes one enemy of a combat, as one undo step that keeps the combats before the change. The
 * step belongs to the hero who acts (the attacker of a hero attack), else to the selected hero
 * when that hero is in the combat, else to its first hero, in a group so that an undo does not
 * change the selection and its label names no hero. Unchanged when the enemy is not there
 * or the change does nothing.
 */
const withEnemy = (
    campaign: Campaign,
    kind: UndoKind,
    combatId: string,
    enemyId: string,
    update: (enemy: Enemy, enemyKind: EnemyKind) => Enemy,
    /** The hero who acts, such as the attacker: the step is theirs. The active hero otherwise. */
    actorId?: string
): Campaign => {
    const combat = campaign.combats.find((item) => item.id === combatId)
    const view = combat
        ? enemyViewsOf(campaign, combat).find((item) => item.enemy.id === enemyId)
        : undefined
    if (!combat || !view || view.defeated) return campaign
    const next = update(view.enemy, view.kind)
    if (next === view.enemy) return campaign
    const inIt = (id: string) => combat.heroes.some((item) => item.characterId === id)
    const owner =
        campaign.characters.find((character) => character.id === actorId && inIt(character.id)) ??
        campaign.characters.find(
            (character) => character.id === campaign.activeCharacterId && inIt(character.id)
        ) ??
        campaign.characters.find((character) => inIt(character.id))
    const changed: Combat = {
        ...combat,
        enemies: enemiesOf(combat).map((enemy) => (enemy.id === enemyId ? next : enemy))
    }
    const combats = campaign.combats.map((item) => (item === combat ? changed : item))
    if (!owner) return { ...campaign, combats }
    const entry: UndoEntry = { ...snapshot(owner, kind, newId()), combats: campaign.combats }
    return { ...campaign, combats, undo: trimUndo([...campaign.undo, entry]) }
}

/**
 * Takes a standing enemy out of a combat, not defeated. An enemy that "Start combat" took from the
 * map goes back there with its damage, as the newest enemy; a new enemy just leaves. A combat
 * whose last enemy goes has no enemy in the app. One undo step, as for an attack.
 */
const withoutEnemy = (campaign: Campaign, combatId: string, enemyId: string): Campaign => {
    const combat = campaign.combats.find((item) => item.id === combatId)
    const view = combat
        ? enemyViewsOf(campaign, combat).find((item) => item.enemy.id === enemyId)
        : undefined
    if (!combat || !view || view.defeated) return campaign
    const { enemies: _enemies, ...rest } = combat
    const left = enemiesOf(combat).filter((enemy) => enemy.id !== enemyId)
    const changed: Combat = left.length > 0 ? { ...rest, enemies: left } : rest
    const combats = campaign.combats.map((item) => (item === combat ? changed : item))
    // Back on the map with its damage, with no attack count and no drawn card (R p.27).
    const enemiesOnMap = view.enemy.fromMap
        ? withSurvivors(campaign.enemiesOnMap, survivorsOf([view.enemy]))
        : campaign.enemiesOnMap
    const mapChanged = enemiesOnMap !== campaign.enemiesOnMap
    const inIt = (id: string) => combat.heroes.some((item) => item.characterId === id)
    const owner =
        campaign.characters.find(
            (character) => character.id === campaign.activeCharacterId && inIt(character.id)
        ) ?? campaign.characters.find((character) => inIt(character.id))
    if (!owner) return { ...campaign, combats, enemiesOnMap }
    const entry: UndoEntry = {
        ...snapshot(owner, 'enemy-remove', newId()),
        combats: campaign.combats,
        ...(mapChanged ? { enemiesOnMap: campaign.enemiesOnMap } : {})
    }
    return { ...campaign, combats, enemiesOnMap, undo: trimUndo([...campaign.undo, entry]) }
}

/**
 * An enemy attack on a defending hero, in resolution (R p.27): the card leaves the enemy attack
 * deck, the hero loses health through the health rules, and the enemy uses 1 attack. One undo
 * step, owned by the defender in a group so that an undo keeps the selection. Unchanged when the
 * combat is not in resolution, the enemy has no attack left, the hero is not a standing hero of
 * the combat, or no such card is left.
 */
const withEnemyAttack = (
    campaign: Campaign,
    action: Extract<Action, { type: 'enemy/attack-hero' }>
): Campaign => {
    if (enemyAttackBlock(campaign, action) !== null) return campaign
    const combat = campaign.combats.find((item) => item.id === action.combatId)
    const view =
        combat && enemyViewsOf(campaign, combat).find((item) => item.enemy.id === action.enemyId)
    const defender = campaign.characters.find((item) => item.id === action.characterId)
    if (!combat || !view || !defender) return campaign
    const hero = loseHealth(defender, healthLoss(view.kind, action.card, action.defense))
    const changed: Combat = {
        ...combat,
        enemies: enemiesOf(combat).map((enemy) =>
            enemy === view.enemy ? recordEnemyAttack(enemy) : enemy
        )
    }
    const entry: UndoEntry = {
        ...snapshot(defender, 'enemy-attack', newId()),
        combats: campaign.combats,
        attackDeck: campaign.attackDeck
    }
    return {
        ...campaign,
        characters: campaign.characters.map((item) => (item === defender ? hero : item)),
        combats: campaign.combats.map((item) => (item === combat ? changed : item)),
        // A card drawn in the app already left the deck at the draw.
        attackDeck:
            view.enemy.pending === undefined
                ? revealAttackCard(campaign.attackDeck, action.card)
                : campaign.attackDeck,
        undo: trimUndo([...campaign.undo, entry])
    }
}

/**
 * "Draw the attack card" in "Draw in the app" mode: the card drawn at random outside the reducer
 * leaves the deck at once, a +3 or a Miss reshuffling it then (R p.17), and stays on the enemy
 * until its attack is resolved. One undo step keeps the deck and the combats before the draw.
 */
const withDrawnCard = (
    campaign: Campaign,
    action: Extract<Action, { type: 'enemy/draw-card' }>
): Campaign => {
    if (campaign.attackDeck.mode !== 'draw') return campaign
    if (enemyDrawBlock(campaign, action, action.card) !== null) return campaign
    const next = withEnemy(campaign, 'enemy-card', action.combatId, action.enemyId, (enemy) =>
        withPendingCard(enemy, action.card)
    )
    if (next === campaign) return campaign
    const last = next.undo.at(-1)
    const undo =
        last && next.undo !== campaign.undo
            ? [...next.undo.slice(0, -1), { ...last, attackDeck: campaign.attackDeck }]
            : next.undo
    return { ...next, attackDeck: revealAttackCard(campaign.attackDeck, action.card), undo }
}

/** True when an enemy of the combat still stands: the region is not free. */
const hasEnemyLeft = (campaign: Campaign, combat: Combat): boolean =>
    enemyViewsOf(campaign, combat).some((view) => !view.defeated)

/**
 * Replaces the enemy attack deck of a campaign. One undo step keeps the deck before the change:
 * it belongs to the first hero of the step list (the selected hero), in a group so that an undo
 * does not change the selection. A campaign with no hero has no undo.
 */
const withAttackDeck = (campaign: Campaign, kind: UndoKind, attackDeck: AttackDeck): Campaign => {
    if (attackDeck === campaign.attackDeck) return campaign
    const owner = stepOwner(campaign)
    if (!owner) return { ...campaign, attackDeck }
    const entry: UndoEntry = {
        ...snapshot(owner, kind, newId()),
        attackDeck: campaign.attackDeck
    }
    return { ...campaign, attackDeck, undo: trimUndo([...campaign.undo, entry]) }
}

/**
 * The undo steps without those of a removed hero. A step that holds the enemy attack deck belongs
 * to the campaign, so it stays: it joins a remaining step of its group, or goes to the first
 * remaining hero, with the state that hero has when the step is undone (taken from its next
 * step, or from now). With no hero left, it goes.
 */
const withoutHeroSteps = (
    campaign: Campaign,
    heroes: CampaignCharacter[],
    removedId: string
): UndoEntry[] => {
    const owner = heroes[0]
    const kept = campaign.undo.map((entry) => ({ ...entry }))
    const result: UndoEntry[] = []
    campaign.undo.forEach((entry, index) => {
        if (entry.characterId !== removedId) {
            const copy = kept[index]
            if (copy) result.push(copy)
            return
        }
        // The parts of the whole campaign that the step keeps: the attack deck and the enemy kinds.
        // A kind step also keeps the combats when its edit defeated enemies, and an enemy attack
        // keeps them with the deck: the card and the attack of the enemy go back together.
        // The enemies on the map go with the step when its combats go too, or when it has none:
        // they never come back without the combat they left.
        const parts: Pick<UndoEntry, 'attackDeck' | 'enemyKinds' | 'combats' | 'enemiesOnMap'> = {
            ...(entry.attackDeck ? { attackDeck: entry.attackDeck } : {}),
            ...(entry.enemyKinds ? { enemyKinds: entry.enemyKinds } : {}),
            ...((entry.enemyKinds ?? entry.attackDeck) && entry.combats
                ? { combats: entry.combats }
                : {})
        }
        if (entry.enemiesOnMap && (!entry.combats || parts.combats))
            parts.enemiesOnMap = entry.enemiesOnMap
        if ((!parts.attackDeck && !parts.enemyKinds && !parts.enemiesOnMap) || !owner) return
        const sibling =
            entry.group === undefined
                ? undefined
                : kept.find(
                      (other) => other.group === entry.group && other.characterId !== removedId
                  )
        if (sibling) {
            Object.assign(sibling, parts)
            return
        }
        const next = campaign.undo.slice(index + 1).find((other) => other.characterId === owner.id)
        const {
            attackDeck: _deck,
            enemyKinds: _kinds,
            enemiesOnMap: _map,
            ...base
        } = next ?? snapshot(owner, entry.kind)
        result.push({
            ...base,
            id: entry.id,
            characterId: owner.id,
            kind: entry.kind,
            ...(entry.group === undefined ? {} : { group: entry.group }),
            ...parts
        })
    })
    return result
}

const isInCombat = (state: AppData, campaignId: string, characterId: string): boolean => {
    const campaign = state.campaigns.find((item) => item.id === campaignId)
    return campaign !== undefined && planningOf(campaign, characterId) !== undefined
}

/** True when the combat of the hero is in resolution: planning actions are over for it. */
const isInResolution = (state: AppData, campaignId: string, characterId: string): boolean => {
    const campaign = state.campaigns.find((item) => item.id === campaignId)
    return campaign !== undefined && combatOf(campaign, characterId)?.resolution !== undefined
}

/** The combats with the planning of one hero replaced in the combat the hero is in. */
const withPlanning = (combats: Combat[], planning: HeroPlanning): Combat[] =>
    combats.map((combat) =>
        combat.heroes.some((item) => item.characterId === planning.characterId)
            ? {
                  ...combat,
                  heroes: combat.heroes.map((item) =>
                      item.characterId === planning.characterId ? planning : item
                  )
              }
            : combat
    )

/** The combats without the heroes that are not in the campaign any more. An empty combat goes. */
const keepKnownHeroes = (combats: Combat[], characters: CampaignCharacter[]): Combat[] => {
    const known = (id: string) => characters.some((character) => character.id === id)
    return combats.flatMap((combat): Combat[] => {
        const heroes = combat.heroes.filter((planning) => known(planning.characterId))
        if (heroes.length === combat.heroes.length) return [combat]
        if (heroes.length === 0) return []
        const { resolution, ...rest } = combat
        const kept = resolution?.filter((effect) => known(effect.characterId))
        return [{ ...rest, heroes, ...(kept ? { resolution: kept } : {}) }]
    })
}

type CombatChange = { character: CampaignCharacter; planning: HeroPlanning }

/**
 * Updates one hero and its planning in the combat of the campaign, and keeps the state of both
 * before the change in the undo list.
 */
const updateCombatWithUndo = (
    state: AppData,
    campaignId: string,
    characterId: string,
    kind: UndoKind,
    update: (character: CampaignCharacter, planning: HeroPlanning) => CombatChange | null
): AppData =>
    updateCampaign(state, campaignId, (campaign) => {
        const index = campaign.characters.findIndex((character) => character.id === characterId)
        const current = campaign.characters[index]
        const planning = planningOf(campaign, characterId)
        if (!current || !planning) return campaign
        const change = update(current, planning)
        if (!change) return campaign
        const characters = [...campaign.characters]
        characters[index] = change.character
        const combats = withPlanning(campaign.combats, change.planning)
        // Feat card taps, or rune placement taps, of one hero in a row, in one combat, are one
        // undo step: the top step keeps the state before the first tap, so the taps never push
        // older steps out.
        const last = campaign.undo.at(-1)
        const combatId = combatOf(campaign, characterId)?.id
        if (
            TAP_KINDS.includes(kind) &&
            last?.kind === kind &&
            last.characterId === characterId &&
            last.combats?.some((combat) => combat.id === combatId)
        )
            return { ...campaign, characters, combats }
        const entry: UndoEntry = { ...snapshot(current, kind), combats: campaign.combats }
        return { ...campaign, characters, combats, undo: trimUndo([...campaign.undo, entry]) }
    })

const withLog = (character: CampaignCharacter, entry: LogEntry): LogEntry[] =>
    [entry, ...character.log].slice(0, MAX_LOG_ENTRIES)

/** True when the hero is in a test: their own test, or a party test, drawn or not. */
const isInTest = (state: AppData, campaignId: string, characterId: string): boolean => {
    const campaign = state.campaigns.find((item) => item.id === campaignId)
    return (
        campaign !== undefined &&
        (Boolean(campaign.characters.find((character) => character.id === characterId)?.test) ||
            partyTestOf(campaign, characterId) !== undefined)
    )
}

/** The party test of a hero, or undefined. */
const partyTestOfHero = (
    state: AppData,
    campaignId: string,
    characterId: string
): PartyTest | undefined => {
    const campaign = state.campaigns.find((item) => item.id === campaignId)
    return campaign && partyTestOf(campaign, characterId)
}

/** The party tests without the heroes that are not in the campaign any more. An empty one goes. */
const keepKnownTestHeroes = (tests: PartyTest[], characters: CampaignCharacter[]): PartyTest[] =>
    tests.flatMap((test): PartyTest[] => {
        const heroes = test.heroes.filter((id) =>
            characters.some((character) => character.id === id)
        )
        if (heroes.length === test.heroes.length) return [test]
        return heroes.length === 0 ? [] : [{ ...test, heroes }]
    })

/** A change that puts every rune back in the bag also ends the test of the hero. */
const withoutTest = (character: CampaignCharacter): CampaignCharacter =>
    character.test === null ? character : { ...character, test: null }

/** Every feat card back in the deck pile (R p.10). The same hero when the deck is full. */
const withFullDeck = (character: CampaignCharacter): CampaignCharacter =>
    isFullFeatDeck(character.featDeck, character.progress)
        ? character
        : { ...character, featDeck: fullFeatDeck(character.progress) }

/** The runes of a free draw leave the bag for the table, with a log entry and the luck stats. */
const drawFree = (character: CampaignCharacter, runes: RuneType[]): CampaignCharacter => {
    const bag = freeDraw(character.bag, runes)
    if (!bag) return character
    return {
        ...character,
        bag,
        log: withLog(character, logEntry(FREE_KINDS['free/draw'], runes)),
        luck: addDraw(character.luck, character.bag.inBag, runes)
    }
}

/** Puts runes of a free draw back in the bag, with a log entry. Nothing returned: no change. */
const putBackFree = (
    character: CampaignCharacter,
    type: 'free/return' | 'free/return-all',
    result: { bag: BagState; returned: RuneType[] }
): CampaignCharacter =>
    result.returned.length === 0
        ? character
        : {
              ...character,
              bag: result.bag,
              log: withLog(character, logEntry(FREE_KINDS[type], result.returned))
          }

/**
 * Applies a free draw action to its hero, with its undo step. A hero in a combat or a test keeps
 * its runes: the free draw waits for the end.
 */
const updateFreeDraw = (
    state: AppData,
    action: FreeAction,
    update: (character: CampaignCharacter) => CampaignCharacter
): AppData =>
    isInCombat(state, action.campaignId, action.characterId) ||
    isInTest(state, action.campaignId, action.characterId)
        ? state
        : updateCharacterWithUndo(
              state,
              action.campaignId,
              action.characterId,
              FREE_KINDS[action.type],
              update
          )

/**
 * Changes the Items deck of a hero, as one undo step. The players change the deck between
 * combats and tests (R p.14): a hero in a combat or a test keeps it.
 */
const updateItems = (
    state: AppData,
    { campaignId, characterId }: { campaignId: string; characterId: string },
    kind: UndoKind,
    change: (character: CampaignCharacter) => Item[]
): AppData =>
    isInCombat(state, campaignId, characterId) || isInTest(state, campaignId, characterId)
        ? state
        : updateCharacterWithUndo(state, campaignId, characterId, kind, (character) => {
              const items = change(character)
              return items === character.items ? character : { ...character, items }
          })

export const reducer = (state: AppData, action: Action): AppData => {
    switch (action.type) {
        case 'campaign/create':
            return { ...state, campaigns: [...state.campaigns, action.campaign] }
        case 'campaign/import':
            return { ...state, campaigns: [...state.campaigns, ...action.campaigns] }
        case 'campaign/delete':
            return {
                ...state,
                campaigns: state.campaigns.filter((campaign) => campaign.id !== action.campaignId)
            }
        case 'campaign/update':
            return updateCampaign(state, action.campaignId, (campaign) => ({
                ...campaign,
                ...action.changes
            }))
        case 'character/add':
            return updateCampaign(state, action.campaignId, (campaign) => ({
                ...campaign,
                characters: [...campaign.characters, action.character],
                activeCharacterId: campaign.activeCharacterId ?? action.character.id
            }))
        case 'character/remove':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const characters = campaign.characters.filter(
                    (character) => character.id !== action.characterId
                )
                if (characters.length === campaign.characters.length) return campaign
                const activeCharacterId =
                    campaign.activeCharacterId === action.characterId
                        ? (characters[0]?.id ?? null)
                        : campaign.activeCharacterId
                const undo = withoutHeroSteps(campaign, characters, action.characterId)
                // A Boss has less health with one hero less in the game (R p.17).
                const combats = combatsAfterHeroCount(
                    keepKnownHeroes(campaign.combats, characters),
                    campaign.enemyKinds,
                    heroesInGame({ characters })
                )
                const enemiesOnMap = mapAfterHeroCount(
                    campaign.enemiesOnMap,
                    campaign.enemyKinds,
                    heroesInGame({ characters })
                )
                const partyTests = keepKnownTestHeroes(campaign.partyTests, characters)
                return {
                    ...campaign,
                    characters,
                    activeCharacterId,
                    undo,
                    combats,
                    enemiesOnMap,
                    partyTests
                }
            })
        case 'character/move':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const from = campaign.characters.findIndex(
                    (character) => character.id === action.characterId
                )
                const to = from + action.offset
                if (from === -1 || to < 0 || to >= campaign.characters.length) return campaign
                const characters = [...campaign.characters]
                const [moved] = characters.splice(from, 1)
                if (!moved) return campaign
                characters.splice(to, 0, moved)
                return { ...campaign, characters }
            })
        case 'character/select':
            return updateCampaign(state, action.campaignId, (campaign) =>
                campaign.activeCharacterId === action.characterId ||
                !campaign.characters.some((character) => character.id === action.characterId)
                    ? campaign
                    : { ...campaign, activeCharacterId: action.characterId }
            )
        case 'character/update':
            return updateCharacter(state, action.campaignId, action.characterId, (character) => ({
                ...character,
                ...action.changes
            }))
        case 'character/rune':
            // In a combat or a test, the runes on the table belong to it: only a rune in the bag can go.
            if (
                action.delta === -1 &&
                (isInCombat(state, action.campaignId, action.characterId) ||
                    isInTest(state, action.campaignId, action.characterId)) &&
                !state.campaigns
                    .find((campaign) => campaign.id === action.campaignId)
                    ?.characters.find((character) => character.id === action.characterId)
                    ?.bag.inBag.includes(action.rune)
            )
                return state
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'edit',
                (character) =>
                    RUNE_CHANGES[action.delta][action.starting ? 'starting' : 'bag'](
                        character,
                        action.rune
                    )
            )
        case 'title/add':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'title-add',
                (character) =>
                    addTitle(character, {
                        id: newId(),
                        name: action.name,
                        runes: action.runes,
                        mandatory: action.mandatory,
                        fromGained: action.fromGained
                    })
            )
        case 'title/toggle':
        case 'title/remove': {
            const toggle = action.type === 'title/toggle'
            const character = state.campaigns
                .find((campaign) => campaign.id === action.campaignId)
                ?.characters.find((item) => item.id === action.characterId)
            const title = character?.titles.find((item) => item.id === action.titleId)
            // A Title that is on, or that goes on, moves runes: not in a combat or a test.
            if (
                !character ||
                !title ||
                ((toggle || title.active) &&
                    (isInCombat(state, action.campaignId, action.characterId) ||
                        isInTest(state, action.campaignId, action.characterId))) ||
                (toggle && !canToggleTitle(character, action.titleId))
            )
                return state
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                toggle ? 'title-toggle' : 'title-remove',
                (hero) =>
                    toggle ? toggleTitle(hero, action.titleId) : removeTitle(hero, action.titleId)
            )
        }
        case 'companion/add':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'companion-add',
                (character) => addCompanion(character, newId(), action.name)
            )
        case 'companion/rename':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'companion-rename',
                (character) => renameCompanion(character, action.companionId, action.name)
            )
        case 'companion/set-used':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                action.used ? 'companion-use' : 'companion-ready',
                (character) => setCompanionUsed(character, action.companionId, action.used)
            )
        case 'companion/remove':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'companion-remove',
                (character) => removeCompanion(character, action.companionId)
            )
        case 'item/add':
            return updateItems(state, action, 'item-add', (character) =>
                addNewItem(character, action.item, action.at)
            )
        case 'item/move':
            return updateItems(state, action, 'item-move', (character) =>
                moveItem(character.items, action.itemId, action.offset)
            )
        case 'item/remove':
            return updateItems(state, action, 'item-remove', (character) =>
                removeItem(character.items, action.itemId)
            )
        case 'item/use':
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'item-use',
                (character, planning) => {
                    const campaign = state.campaigns.find((item) => item.id === action.campaignId)
                    const resolution =
                        campaign !== undefined &&
                        combatOf(campaign, character.id)?.resolution !== undefined
                    const used = applyItemUse(character, action.itemId, {
                        resolution,
                        drawn: planning.groups > 0,
                        used: planning.usedItems ?? [],
                        out: isDefeated(character)
                    })
                    return (
                        used && {
                            character: used.hero,
                            planning: { ...planning, usedItems: used.used }
                        }
                    )
                }
            )
        case 'character/reset-runes':
            if (isInCombat(state, action.campaignId, action.characterId)) return state
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'reset-runes',
                (character) => {
                    const runes = defaultRunesFor(character)
                    return runes ? withoutTest(resetStartingRunes(character, runes)) : character
                }
            )
        case 'character/health':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'health',
                (character) => changeHealth(character, action.delta)
            )
        case 'character/chronicle':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'chronicle',
                (character) => changeChroniclePoints(character, action.delta)
            )
        case 'character/hum-tokens':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'hum-tokens',
                (character) => changeHumTokens(character, action.delta)
            )
        case 'character/sheik-stance':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'sheik-stance',
                (character) => changeSheikStance(character, action.stance)
            )
        case 'character/rot-tokens':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'rot-tokens',
                (character) => changeRotTokens(character, action.delta)
            )
        case 'character/thornroot-tokens': {
            const left = thornrootLeft(
                state.campaigns.find((campaign) => campaign.id === action.campaignId)?.characters ??
                    []
            )
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'thornroot-tokens',
                (character) => changeThornrootTokens(character, action.delta, left)
            )
        }
        case 'campaign/thorn-beast':
            // The choice is a setting, not a game step: no undo.
            return updateCampaign(state, action.campaignId, (campaign) =>
                campaign.thornBeast === action.inPlay
                    ? campaign
                    : { ...campaign, thornBeast: action.inPlay }
            )
        case 'character/guard-health':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                GUARD_HEALTH_KINDS[action.guard],
                (character) => changeGuardHealth(character, action.guard, action.delta)
            )
        case 'character/guard-toggle':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                GUARD_STATE_KINDS[action.guard],
                (character) => toggleGuard(character, action.guard)
            )
        case 'hexes/cast':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'hex-cast',
                (character) => castHexes(character, action.tokens)
            )
        case 'hexes/consume':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'hex-consume',
                (character) => consumeHexes(character, action.tokens)
            )
        case 'hexes/forecast':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'hex-forecast',
                (character) => forecastHexes(character, action.tokens)
            )
        case 'hexes/strengthen':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'hex-strengthen',
                (character) => strengthenHexes(character, action.tokens)
            )
        case 'hexes/use':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'hex-use',
                (character) => useHex(character, action.token)
            )
        case 'hexes/end-round':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'hex-round',
                endHexRound
            )
        case 'hexes/battlecry':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'hex-battlecry',
                (character) => setBattlecry(character, action.on)
            )
        case 'character/max-health':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'max-health',
                (character) => setMaxHealth(character, action.maxHealth)
            )
        case 'character/setup':
            if (
                isInCombat(state, action.campaignId, action.characterId) ||
                isInTest(state, action.campaignId, action.characterId)
            )
                return state
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'hero-setup',
                (character) => setUpHero(character, action.runes, action.maxHealth)
            )
        case 'character/back-in-game':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'back-in-game',
                backInTheGame
            )
        case 'character/status-add': {
            const { token } = action
            if (!isStatusToken(token)) return state
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'status-add',
                (character) => ({ ...character, statuses: addStatus(character.statuses, token) })
            )
        }
        case 'character/status-remove':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'status-remove',
                (character) => {
                    const statuses = removeStatus(character.statuses, action.index)
                    return statuses === character.statuses ? character : { ...character, statuses }
                }
            )
        case 'campaign/end-adventure':
            return updateCampaign(state, action.campaignId, (campaign) => {
                // The end of an adventure would break the planning of a combat: end every combat first.
                if (campaign.combats.length > 0) return campaign
                // One undo step for the whole party: every entry of the action shares a group.
                const group = newId()
                const entries: UndoEntry[] = []
                const characters = campaign.characters.map((character) => {
                    // Every feat card goes back in the deck pile too (R p.10), health goes back to
                    // the max, Chronicle points to 0 (R p.9, p.33), every status token goes back
                    // to the box (R p.33), the Hum tokens leave (DW p.4), the Rot tokens go back
                    // to the pool (LS p.3), the Thornroot tokens go back to the box (R p.33), and
                    // the guards of a Warlord come back to 5 health, refreshed, hidden or not (the reading of the owner: WL p.4 does not say),
                    // and every Hex goes back to the pool, face down (the same reading: WM p.5
                    // does not say).
                    // Sheik goes back to Vulnerable (LS p.3). Every Companion is ready again (R p.13).
                    const next = readyCompanions(
                        resetSheikStance(
                            restoreGuards(
                                restoreHexes(
                                    clearThornrootTokens(
                                        clearRotTokens(
                                            clearHumTokens(
                                                clearStatuses(
                                                    resetTracks(
                                                        withFullDeck(endAdventure(character))
                                                    )
                                                )
                                            )
                                        )
                                    )
                                )
                            )
                        )
                    )
                    if (next === character) return character
                    entries.push(snapshot(character, 'end-adventure', group))
                    return withoutTest(next)
                })
                // The enemy attack deck is shuffled too (R p.9, p.33), in the same undo step.
                const attackDeck = shuffleAttackDeck(campaign.attackDeck)
                const deckChanged = !isUntouchedAttackDeck(campaign.attackDeck)
                // Every enemy still on the map goes back to the box (R p.33): the next adventure
                // starts from its own setup (R p.9). Same undo step.
                const mapChanged = campaign.enemiesOnMap.length > 0
                // Every party test ends too, as the test of each hero. Same undo step.
                const testsChanged = campaign.partyTests.length > 0
                if (entries.length === 0 && !deckChanged && !mapChanged && !testsChanged)
                    return campaign
                const first = campaign.characters[0]
                if ((deckChanged || mapChanged || testsChanged) && (entries[0] ?? first)) {
                    const owner = entries[0] ?? (first && snapshot(first, 'end-adventure', group))
                    if (owner)
                        entries[0] = {
                            ...owner,
                            ...(deckChanged ? { attackDeck: campaign.attackDeck } : {}),
                            ...(mapChanged ? { enemiesOnMap: campaign.enemiesOnMap } : {}),
                            ...(testsChanged ? { partyTests: campaign.partyTests } : {})
                        }
                }
                return {
                    ...campaign,
                    characters,
                    attackDeck,
                    enemiesOnMap: mapChanged ? [] : campaign.enemiesOnMap,
                    partyTests: [],
                    undo: trimUndo([...campaign.undo, ...entries])
                }
            })
        case 'free/draw':
            return updateFreeDraw(state, action, (character) => drawFree(character, action.runes))
        case 'free/return':
            return updateFreeDraw(state, action, (character) =>
                putBackFree(character, action.type, returnRune(character.bag, action.index))
            )
        case 'free/return-all':
            return updateFreeDraw(state, action, (character) =>
                putBackFree(character, action.type, returnAll(character.bag))
            )
        case 'character/progress': {
            const campaign = state.campaigns.find((item) => item.id === action.campaignId)
            const hero = campaign?.characters.find((item) => item.id === action.characterId)
            // A hero with no class who gets a first class gets its starting item, at the top
            // (R p.8). A later change of class leaves the deck alone.
            const firstClass =
                hero && classOf(hero.progress, hero.template) === null
                    ? classOf(action.progress, hero.template)
                    : null
            const joining =
                hero && canAddStartingItem(hero.items, firstClass)
                    ? startingItem(firstClass, newId())
                    : null
            // The Ultimate feat joins the feat deck when the hero takes it (R p.32).
            const update = (character: CampaignCharacter) => {
                if (character.progress === action.progress || !campaign) return character
                const next = withTrueFeatDeck(campaign, {
                    ...character,
                    progress: action.progress
                })
                return joining ? { ...next, items: addItem(next.items, joining, 'top') } : next
            }
            // The starting item that joins makes the change one undo step.
            const undoKind = action.undoKind ?? (joining ? 'item-add' : undefined)
            return undoKind
                ? updateCharacterWithUndo(
                      state,
                      action.campaignId,
                      action.characterId,
                      undoKind,
                      update
                  )
                : updateCharacter(state, action.campaignId, action.characterId, update)
        }
        case 'combat/start':
            return updateCampaign(state, action.campaignId, (campaign) => {
                // The heroes of one region start a new combat. A hero is in one combat at most.
                if (campaign.combats.some((combat) => combat.id === action.combatId))
                    return campaign
                const ids = [action.characterId, ...(action.others ?? [])]
                const heroes = campaign.characters.filter(
                    (character) => ids.includes(character.id) && canJoinCombat(campaign, character)
                )
                if (heroes.length === 0) return campaign
                // The feat cards of each hero: drawn from its deck in draw mode, none to pick yet.
                const feats = new Map<
                    string,
                    Pick<CampaignCharacter, 'featDeck' | 'featMode'> & { featCards: FeatCardId[] }
                >()
                for (const character of heroes) {
                    const featMode = action.featModes?.[character.id] ?? character.featMode
                    const featCards =
                        featMode === 'draw' ? (action.drawnFeats?.[character.id] ?? []) : []
                    const featDeck = drawFeats(character.featDeck, featCards)
                    // Feat cards that the deck of a hero cannot give: no start.
                    if (!featDeck) return campaign
                    feats.set(character.id, { featDeck, featMode, featCards })
                }
                // The enemies of the region: every hero of the combat fights each one (R p.24).
                // The enemies still on the map that the players picked come first, with their damage.
                const { enemies, onMap } = takeFromMap(
                    campaign.enemiesOnMap,
                    action.fromMap ?? [],
                    action.enemies ?? [],
                    campaign.enemyKinds,
                    newId
                )
                const mapChanged = onMap !== campaign.enemiesOnMap
                // One undo step for every hero of the start.
                const group = heroes.length > 1 ? newId() : undefined
                const entries: UndoEntry[] = []
                const plannings: HeroPlanning[] = []
                const characters = campaign.characters.map((character) => {
                    const feat = feats.get(character.id)
                    if (!feat) return character
                    entries.push({
                        ...snapshot(character, 'combat-start', group),
                        combats: campaign.combats,
                        ...(mapChanged ? { enemiesOnMap: campaign.enemiesOnMap } : {})
                    })
                    const result = startPlanning(character.bag, character.id)
                    const { featDeck, featMode, featCards } = feat
                    plannings.push(
                        withHandLevels(
                            { ...result.planning, featMode, featCards },
                            character.progress,
                            featCards
                        )
                    )
                    return {
                        ...character,
                        featDeck,
                        featMode,
                        bag: result.bag,
                        log:
                            result.returned.length > 0
                                ? withLog(character, logEntry('reset', result.returned))
                                : character.log
                    }
                })
                return {
                    ...campaign,
                    characters,
                    combats: [
                        ...campaign.combats,
                        {
                            id: action.combatId,
                            number: nextCombatNumber(campaign.combats),
                            heroes: plannings,
                            ...(enemies.length > 0 ? { enemies } : {})
                        }
                    ],
                    enemiesOnMap: onMap,
                    undo: trimUndo([...campaign.undo, ...entries])
                }
            })
        case 'combat/draw':
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'combat-draw',
                (character, planning) => {
                    const feats = handFeats(planning, character.progress, character.template)
                    // The rune Hexes used since the last draw add runes to this one (WM p.5).
                    const result = placeGroup(
                        character.bag,
                        planning,
                        action.runes,
                        feats,
                        drawSizeOf(character)
                    )
                    if (result.planning === planning) return null
                    return {
                        character: spendBonusRunes({
                            ...character,
                            bag: result.bag,
                            log: withLog(character, logEntry('draw', action.runes)),
                            luck: addDraw(character.luck, character.bag.inBag, action.runes)
                        }),
                        planning: result.planning
                    }
                }
            )
        case 'combat/move':
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'combat-move',
                (character, planning) => {
                    const feats = handFeats(planning, character.progress, character.template)
                    const result = moveRune(
                        character.bag,
                        planning,
                        action.from,
                        action.index,
                        feats
                    )
                    if (result.planning === planning) return null
                    return {
                        character: { ...character, bag: result.bag },
                        planning: result.planning
                    }
                }
            )
        case 'combat/place':
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'rune-place',
                (character, planning) => {
                    const feats = handFeats(planning, character.progress, character.template)
                    const result = placeRune(
                        character.bag,
                        planning,
                        feats,
                        action.source,
                        action.to
                    )
                    if (result.planning === planning) return null
                    return {
                        character: { ...character, bag: result.bag },
                        planning: result.planning
                    }
                }
            )
        case 'combat/stop':
            // "Stop drawing" is a planning action: no more once the combat is in resolution.
            if (isInResolution(state, action.campaignId, action.characterId)) return state
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'combat-stop',
                (character, planning) => {
                    const stopped = stopPlanning(planning)
                    return stopped === planning ? null : { character, planning: stopped }
                }
            )
        case 'combat/pick-feat':
            // Feat cards are a planning matter: no change once the combat is in resolution.
            if (isInResolution(state, action.campaignId, action.characterId)) return state
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'feat-pick',
                (character, planning) => {
                    const next = togglePickedFeat(planning, action.card, character.progress)
                    return next === planning ? null : { character, planning: next }
                }
            )
        case 'combat/more-feat':
            if (isInResolution(state, action.campaignId, action.characterId)) return state
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'feat-more',
                (character, planning) => {
                    const extraFeats = planning.extraFeats + 1
                    if (planning.featMode === 'pick')
                        return canPickMore(planning, character.progress)
                            ? { character, planning: { ...planning, extraFeats } }
                            : null
                    const featDeck = action.card
                        ? drawFeats(character.featDeck, [action.card])
                        : null
                    if (!featDeck || !action.card) return null
                    return {
                        character: { ...character, featDeck },
                        planning: withHandLevels(
                            {
                                ...planning,
                                extraFeats,
                                featCards: [...planning.featCards, action.card]
                            },
                            character.progress,
                            [action.card]
                        )
                    }
                }
            )
        case 'combat/discard-feat':
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'feat-discard',
                (character, planning) => {
                    const result = discardFeatCard(planning, character.featDeck, action.card)
                    if (!result) return null
                    return {
                        character: { ...character, featDeck: result.featDeck },
                        planning: result.planning
                    }
                }
            )
        case 'character/reset-feat-deck':
            if (isInCombat(state, action.campaignId, action.characterId)) return state
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'feat-deck-reset',
                withFullDeck
            )
        case 'combat/send-back':
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'combat-return',
                (character, planning) => {
                    const result = sendBackToBag(character.bag, planning, action.index)
                    if (result.planning === planning) return null
                    return {
                        character: { ...character, bag: result.bag },
                        planning: result.planning
                    }
                }
            )
        case 'combat/end':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const combat = campaign.combats.find((item) => item.id === action.combatId)
                if (!combat) return campaign
                // The region is free only when its last enemy has fallen (R p.27).
                if (action.end === 'victory' && hasEnemyLeft(campaign, combat)) return campaign
                const inIt = (id: string) => combat.heroes.some((item) => item.characterId === id)
                // One undo step for every hero in the combat; the steps keep the combats too.
                const group = newId()
                const kind = END_UNDO_KINDS[action.end]
                const xp = COMBAT_END_XP[action.end]
                // The enemies that survive stay in the region, with their damage (R p.27).
                const enemiesOnMap = withSurvivors(
                    campaign.enemiesOnMap,
                    survivorsOf(enemiesOf(combat))
                )
                const mapChanged = enemiesOnMap !== campaign.enemiesOnMap
                const entries: UndoEntry[] = []
                const characters = campaign.characters.map((character) => {
                    if (!inIt(character.id)) return character
                    entries.push({
                        ...snapshot(character, kind, group),
                        combats: campaign.combats,
                        ...(mapChanged ? { enemiesOnMap: campaign.enemiesOnMap } : {})
                    })
                    const ended = endCombatForHero(character, xp)
                    // The cards drawn in the app go to the discard pile (R p.27).
                    const planning = combat.heroes.find((item) => item.characterId === character.id)
                    const hero = {
                        ...ended.hero,
                        featDeck: discardFeats(ended.hero.featDeck, drawnFeatCards(planning))
                    }
                    const { returned } = ended
                    return returned.length > 0
                        ? { ...hero, log: withLog(hero, logEntry('reset', returned)) }
                        : hero
                })
                return {
                    ...campaign,
                    characters,
                    combats: campaign.combats.filter((item) => item !== combat),
                    enemiesOnMap,
                    undo: trimUndo([...campaign.undo, ...entries])
                }
            })
        case 'combat/resolve':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const combat = campaign.combats.find((item) => item.id === action.combatId)
                if (!combat || !canStartResolution(combat)) return campaign
                const inIt = (id: string) => combat.heroes.some((item) => item.characterId === id)
                const isExhausted = (id: string) =>
                    campaign.characters.find((character) => character.id === id)?.exhausted ?? false
                // One undo step for every hero in the combat; the steps keep the combats.
                const group = combat.heroes.length > 1 ? newId() : undefined
                const entries = campaign.characters
                    .filter((character) => inIt(character.id))
                    .map((character): UndoEntry => ({
                        ...snapshot(character, 'combat-resolve', group),
                        combats: campaign.combats
                    }))
                const statusesOf = (id: string) =>
                    campaign.characters.find((character) => character.id === id)?.statuses ?? []
                const started = startResolution(combat, isExhausted, statusesOf)
                // The health and Chronicle point effects of the statuses move the markers at once
                // (FAQ p.1), in the same undo step.
                // The combat keeps what really moved, after the limits of the tracks.
                const moves = new Map<string, StatusMoves>()
                const characters = campaign.characters.map((character) => {
                    const totals = started.resolution?.find(
                        (item) => item.characterId === character.id
                    )?.statuses
                    if (!totals) return character
                    const next = applyStatusTotals(character, totals)
                    moves.set(character.id, statusMoves(character, next))
                    return next
                })
                const resolved: Combat = {
                    ...started,
                    ...(started.resolution && {
                        resolution: started.resolution.map((effect) => {
                            const moved = moves.get(effect.characterId)
                            return moved ? { ...effect, moved } : effect
                        })
                    })
                }
                return {
                    ...campaign,
                    characters,
                    combats: campaign.combats.map((item) => (item === combat ? resolved : item)),
                    undo: trimUndo([...campaign.undo, ...entries])
                }
            })
        case 'combat/exhaust':
            // "Exhaust hero card" is a planning action: no more once the combat is in resolution.
            if (isInResolution(state, action.campaignId, action.characterId)) return state
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'exhaust-card',
                (character, planning) => {
                    const result = exhaustInPlanning(character, planning)
                    if (!result) return null
                    return {
                        character: {
                            ...result.hero,
                            log: withLog(character, logEntry('exhaust', result.returned))
                        },
                        planning: result.planning
                    }
                }
            )
        case 'character/exhaust':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'forced-exhaust',
                exhaustHeroCard
            )
        case 'character/refresh':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'refresh',
                refreshHeroCard
            )
        case 'test/draw': {
            const { runes } = action
            // A hero in a party test draws for the test of the party.
            const test =
                partyTestOfHero(state, action.campaignId, action.characterId)?.test ?? action.test
            if (!isValidTest(test) || isInCombat(state, action.campaignId, action.characterId))
                return state
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'test-draw',
                (character) => {
                    if (character.test) return character
                    const result = drawForTest(character.bag, runes)
                    if (!result) return character
                    const log =
                        result.returned.length > 0
                            ? withLog(character, logEntry('reset', result.returned))
                            : character.log
                    const before = [...character.bag.inBag, ...character.bag.drawn]
                    return {
                        ...character,
                        test: { type: test.type, difficulty: test.difficulty },
                        bag: result.bag,
                        log: withLog({ ...character, log }, logEntry('test', runes)),
                        luck: addDraw(character.luck, before, runes)
                    }
                }
            )
        }
        case 'test/redraw':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'test-redraw',
                (character) => {
                    if (!character.test) return character
                    const result = redrawForTest(character, action.runes)
                    if (!result) return character
                    const exhausted = withLog(character, logEntry('exhaust', result.returned))
                    const before = [...character.bag.inBag, ...result.returned]
                    return {
                        ...result.hero,
                        log: withLog(
                            { ...character, log: exhausted },
                            logEntry('test', action.runes)
                        ),
                        luck: addDraw(character.luck, before, action.runes)
                    }
                }
            )
        case 'test/end':
            if (partyTestOfHero(state, action.campaignId, action.characterId)) return state
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'test-end',
                (character) => {
                    if (!character.test) return character
                    const result = endTest(character.bag)
                    return {
                        ...character,
                        test: null,
                        bag: result.bag,
                        log:
                            result.returned.length > 0
                                ? withLog(character, logEntry('reset', result.returned))
                                : character.log
                    }
                }
            )
        case 'party-test/start':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const { test, outcome } = action
                if (
                    !isValidTest(test) ||
                    !isOutcomePair(outcome) ||
                    campaign.partyTests.some((item) => item.id === action.testId)
                )
                    return campaign
                // The heroes of the region, in party order. A hero is in one test at most, and
                // never in a test and a combat at the same time: a hero who cannot join, an
                // unknown hero, a hero named twice or the wrong count for the pair refuses the
                // whole start.
                const ids = new Set(action.characterIds)
                const heroes = campaign.characters.filter((character) => ids.has(character.id))
                if (
                    ids.size !== action.characterIds.length ||
                    heroes.length !== ids.size ||
                    !heroes.every((character) => canJoinPartyTest(campaign, character)) ||
                    !canHoldHeroes(outcome, heroes.length)
                )
                    return campaign
                // One undo step for every hero of the start.
                const group = heroes.length > 1 ? newId() : undefined
                const entries = heroes.map((character): UndoEntry => ({
                    ...snapshot(character, 'party-test-start', group),
                    partyTests: campaign.partyTests
                }))
                const partyTest: PartyTest = {
                    id: action.testId,
                    number: nextPartyTestNumber(campaign.partyTests),
                    heroes: heroes.map((character) => character.id),
                    test: { type: test.type, difficulty: test.difficulty },
                    outcome
                }
                return {
                    ...campaign,
                    partyTests: [...campaign.partyTests, partyTest],
                    undo: trimUndo([...campaign.undo, ...entries])
                }
            })
        case 'party-test/end':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const partyTest = campaign.partyTests.find((item) => item.id === action.testId)
                if (!partyTest) return campaign
                // One undo step for every hero of the test: the runes of each go back.
                const group = partyTest.heroes.length > 1 ? newId() : undefined
                const entries: UndoEntry[] = []
                const characters = campaign.characters.map((character) => {
                    if (!partyTest.heroes.includes(character.id)) return character
                    entries.push({
                        ...snapshot(character, 'party-test-end', group),
                        partyTests: campaign.partyTests
                    })
                    if (!character.test) return character
                    const result = endTest(character.bag)
                    return {
                        ...character,
                        test: null,
                        bag: result.bag,
                        log:
                            result.returned.length > 0
                                ? withLog(character, logEntry('reset', result.returned))
                                : character.log
                    }
                })
                return {
                    ...campaign,
                    characters,
                    partyTests: campaign.partyTests.filter((item) => item !== partyTest),
                    undo: trimUndo([...campaign.undo, ...entries])
                }
            })
        case 'attack-deck/reveal':
            return updateCampaign(state, action.campaignId, (campaign) =>
                withAttackDeck(
                    campaign,
                    'attack-card',
                    revealAttackCard(campaign.attackDeck, action.kind)
                )
            )
        case 'attack-deck/shuffle':
            return updateCampaign(state, action.campaignId, (campaign) =>
                isUntouchedAttackDeck(campaign.attackDeck)
                    ? campaign
                    : withAttackDeck(
                          campaign,
                          'attack-shuffle',
                          shuffleAttackDeck(campaign.attackDeck)
                      )
            )
        case 'attack-deck/mode':
            // The choice is a setting, not a game step: no undo.
            return updateCampaign(state, action.campaignId, (campaign) =>
                campaign.attackDeck.mode === action.mode
                    ? campaign
                    : { ...campaign, attackDeck: { ...campaign.attackDeck, mode: action.mode } }
            )
        case 'enemy-kind/add':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const kind = enemyKindFrom(action.kind)
                if (!kind || campaign.enemyKinds.length >= MAX_ENEMY_KINDS) return campaign
                return withEnemyKinds(campaign, 'enemy-kind-add', [
                    ...campaign.enemyKinds,
                    { id: newId(), ...kind }
                ])
            })
        case 'enemy-kind/edit':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const kind = enemyKindFrom(action.kind)
                const current = campaign.enemyKinds.find((item) => item.id === action.kindId)
                if (!kind || !current) return campaign
                const edited: EnemyKind = { id: current.id, ...kind }
                if (JSON.stringify(edited) === JSON.stringify(current)) return campaign
                // A lower health defeats the enemies whose damage reaches it (R p.12).
                return withEnemyKinds(
                    campaign,
                    'enemy-kind-edit',
                    campaign.enemyKinds.map((item) => (item === current ? edited : item)),
                    combatsAfterKindEdit(campaign.combats, edited, heroesInGame(campaign)),
                    mapAfterKindEdit(campaign.enemiesOnMap, edited, heroesInGame(campaign))
                )
            })
        case 'enemy-kind/remove':
            return updateCampaign(state, action.campaignId, (campaign) =>
                !campaign.enemyKinds.some((item) => item.id === action.kindId) ||
                isEnemyKindInUse(campaign.combats, action.kindId, campaign.enemiesOnMap)
                    ? campaign
                    : withEnemyKinds(
                          campaign,
                          'enemy-kind-remove',
                          campaign.enemyKinds.filter((item) => item.id !== action.kindId)
                      )
            )
        case 'enemy/attack':
            if (!Number.isInteger(action.total)) return state
            return updateCampaign(state, action.campaignId, (campaign) => {
                // A defeated hero, or a hero of another combat, does not attack (R p.27).
                const combat = campaign.combats.find((item) => item.id === action.combatId)
                const hero = campaign.characters.find((item) => item.id === action.characterId)
                if (!combat || !hero || !canAttack(combat, hero)) return campaign
                return withEnemy(
                    campaign,
                    'enemy-damage',
                    action.combatId,
                    action.enemyId,
                    (enemy, kind) => hitEnemy(enemy, kind, action.total, heroesInGame(campaign)),
                    hero.id
                )
            })
        case 'enemy/defeat':
            return updateCampaign(state, action.campaignId, (campaign) =>
                withEnemy(campaign, 'enemy-defeat', action.combatId, action.enemyId, defeatEnemy)
            )
        case 'enemy/remove':
            return updateCampaign(state, action.campaignId, (campaign) =>
                withoutEnemy(campaign, action.combatId, action.enemyId)
            )
        case 'enemy/draw-card':
            return updateCampaign(state, action.campaignId, (campaign) =>
                withDrawnCard(campaign, action)
            )
        case 'enemy/attack-hero':
            if (!isValidDefense(action.defense)) return state
            return updateCampaign(state, action.campaignId, (campaign) =>
                withEnemyAttack(campaign, action)
            )
        case 'enemy/remove-from-map':
            return updateCampaign(state, action.campaignId, (campaign) =>
                campaign.enemiesOnMap.some((enemy) => enemy.id === action.enemyId)
                    ? withEnemiesOnMap(
                          campaign,
                          'enemy-map-remove',
                          campaign.enemiesOnMap.filter((enemy) => enemy.id !== action.enemyId)
                      )
                    : campaign
            )
        case 'campaign/journal':
            return updateCampaign(state, action.campaignId, (campaign) => ({
                ...campaign,
                journal: action.journal
            }))
        case 'campaign/undo':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const last = campaign.undo.at(-1)
                if (!last) return campaign
                let start = campaign.undo.length - 1
                while (last.group !== undefined && campaign.undo[start - 1]?.group === last.group)
                    start--
                const entries = campaign.undo.slice(start)
                const undo = campaign.undo.slice(0, start)
                const characters = campaign.characters.map((character) => {
                    const entry = entries.find((item) => item.characterId === character.id)
                    return entry ? restore(character, entry) : character
                })
                // A step that changed the enemy kinds restores them.
                const enemyKinds =
                    entries.find((item) => item.enemyKinds !== undefined)?.enemyKinds ??
                    campaign.enemyKinds
                // A step that changed the combats restores them; any other step leaves them as they
                // are. The heroes of the campaign may have changed since the step: a Boss whose
                // damage reaches its health now is defeated (R p.12, p.17).
                const withCombats = entries.find((item) => item.combats !== undefined)
                const combats = withCombats?.combats
                    ? combatsAfterHeroCount(
                          keepKnownHeroes(withCombats.combats, characters),
                          enemyKinds,
                          heroesInGame({ characters })
                      )
                    : campaign.combats
                // A step saved before feat decks can leave cards out: the restored decks get them.
                const restored = { ...campaign, combats }
                const synced = characters.map((character) =>
                    entries.some((item) => item.characterId === character.id)
                        ? withTrueFeatDeck(restored, character)
                        : character
                )
                // A single step selects its character again; a party step keeps the selection.
                const owner = characters.find((character) => character.id === last.characterId)
                const activeCharacterId =
                    last.group === undefined && owner ? owner.id : campaign.activeCharacterId
                // A step that changed the enemy attack deck restores it, with the choice made since.
                const before = entries.find((item) => item.attackDeck !== undefined)?.attackDeck
                const attackDeck = before
                    ? { ...before, mode: campaign.attackDeck.mode }
                    : campaign.attackDeck
                // A step that changed the enemies on the map restores them, settled with the heroes
                // now, as the combats.
                const mapBefore = entries.find(
                    (item) => item.enemiesOnMap !== undefined
                )?.enemiesOnMap
                const enemiesOnMap = mapBefore
                    ? mapAfterHeroCount(mapBefore, enemyKinds, heroesInGame({ characters }))
                    : campaign.enemiesOnMap
                // A step that changed the party tests restores them, with the heroes now.
                const testsBefore = entries.find(
                    (item) => item.partyTests !== undefined
                )?.partyTests
                const partyTests = testsBefore
                    ? keepKnownTestHeroes(testsBefore, characters)
                    : campaign.partyTests
                return {
                    ...campaign,
                    characters: synced,
                    undo,
                    combats,
                    attackDeck,
                    enemyKinds,
                    enemiesOnMap,
                    partyTests,
                    activeCharacterId
                }
            })
    }
}
