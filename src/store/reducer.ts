import type { RuneType } from '../enums'
import { applyRuneChange, freshBag } from '../domain/bag'
import {
    defaultRunesFor,
    MAX_LOG_ENTRIES,
    MAX_UNDO_ENTRIES,
    newId,
    nowIso
} from '../domain/campaign'
import { addDraw } from '../domain/luck'
import type {
    AppData,
    BagState,
    Campaign,
    CampaignCharacter,
    Journal,
    LogEntry,
    Progress,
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
          delta: 1 | -1
      }
    | { type: 'character/reset-runes'; campaignId: string; characterId: string }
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
          type: 'bag/set'
          campaignId: string
          characterId: string
          bag: BagState
          entry?: LogEntry | undefined
      }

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
        // A series of bag or XP changes on one character is one undo step: it keeps the state before the series.
        const last = campaign.undo.at(-1)
        if (
            (kind === 'edit' || kind === 'xp') &&
            last?.kind === kind &&
            last.characterId === characterId
        ) {
            return { ...campaign, characters }
        }
        const entry = {
            id: newId(),
            characterId,
            kind,
            runes: current.runes,
            bag: current.bag,
            log: current.log,
            luck: current.luck,
            progress: current.progress
        }
        return { ...campaign, characters, undo: [...campaign.undo, entry].slice(-MAX_UNDO_ENTRIES) }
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
                const undo = campaign.undo.filter(
                    (entry) => entry.characterId !== action.characterId
                )
                return { ...campaign, characters, activeCharacterId, undo }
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
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'edit',
                (character) => {
                    const current =
                        character.runes.find((rune) => rune.type === action.rune)?.count ?? 0
                    const count = current + action.delta
                    if (count < 0 || count > 99) return character
                    return {
                        ...character,
                        runes: character.runes.map((rune) =>
                            rune.type === action.rune ? { ...rune, count } : rune
                        ),
                        bag: applyRuneChange(character.bag, action.rune, action.delta)
                    }
                }
            )
        case 'character/reset-runes':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'reset-runes',
                (character) => {
                    const runes = defaultRunesFor(character)
                    return runes ? { ...character, runes, bag: freshBag(runes) } : character
                }
            )
        case 'bag/set': {
            const { entry } = action
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                entry?.kind ?? 'reset',
                (character) => ({
                    ...character,
                    bag: action.bag,
                    log: entry
                        ? [entry, ...character.log].slice(0, MAX_LOG_ENTRIES)
                        : character.log,
                    luck:
                        entry && (entry.kind === 'draw' || entry.kind === 'test')
                            ? addDraw(character.luck, character.bag.inBag, entry.runes)
                            : character.luck
                })
            )
        }
        case 'character/progress': {
            const update = (character: CampaignCharacter) =>
                character.progress === action.progress
                    ? character
                    : { ...character, progress: action.progress }
            return action.undoKind
                ? updateCharacterWithUndo(
                      state,
                      action.campaignId,
                      action.characterId,
                      action.undoKind,
                      update
                  )
                : updateCharacter(state, action.campaignId, action.characterId, update)
        }
        case 'campaign/journal':
            return updateCampaign(state, action.campaignId, (campaign) => ({
                ...campaign,
                journal: action.journal
            }))
        case 'campaign/undo':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const entry = campaign.undo.at(-1)
                if (!entry) return campaign
                const undo = campaign.undo.slice(0, -1)
                const index = campaign.characters.findIndex(
                    (character) => character.id === entry.characterId
                )
                const current = campaign.characters[index]
                if (!current) return { ...campaign, undo }
                const characters = [...campaign.characters]
                characters[index] = {
                    ...current,
                    runes: entry.runes,
                    bag: entry.bag,
                    log: entry.log,
                    luck: entry.luck,
                    // Names and the class are not undo steps: keep the ones typed since the snapshot.
                    progress: {
                        ...entry.progress,
                        heroClass: current.progress.heroClass,
                        feats: entry.progress.feats.map((feat) => ({
                            ...feat,
                            customName:
                                current.progress.feats.find((item) => item.slot === feat.slot)
                                    ?.customName ?? null
                        }))
                    }
                }
                return { ...campaign, characters, undo, activeCharacterId: current.id }
            })
    }
}
