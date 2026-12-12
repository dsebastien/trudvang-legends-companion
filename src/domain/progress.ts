import type { CharacterName } from '../enums'
import { CLASS_FEATS, HERO_FEATS, type FeatCard } from '../data/feats'
import type { Feat, FeatLevel, FeatSlot, LevelUp, Progress } from '../types'

/** XP tokens a hero spends to upgrade one feat. */
export const XP_PER_LEVEL = 3

export const FEAT_SLOTS: FeatSlot[] = [
    'hero-0',
    'hero-1',
    'hero-2',
    'hero-3',
    'class-0',
    'class-1',
    'class-2',
    'class-3'
]

const NEXT_LEVEL: Record<FeatLevel, FeatLevel | null> = {
    I: 'II',
    II: 'Legendary',
    Legendary: null
}

export const emptyProgress = (): Progress => ({
    xp: 0,
    totalXp: 0,
    heroClass: null,
    feats: FEAT_SLOTS.map((slot) => ({ slot, customName: null, level: 'I' })),
    ultimate: null,
    levelUps: []
})

const slotIndex = (slot: FeatSlot): number => Number(slot.slice(-1))

export const isHeroSlot = (slot: FeatSlot): boolean => slot.startsWith('hero-')

/** The class the catalog gives a hero of the roster, if any. */
export const catalogClass = (template: CharacterName | null): string | null =>
    template ? (HERO_FEATS[template]?.heroClass ?? null) : null

/** The class of a hero: the one the players chose, else the one of the catalog. */
export const classOf = (progress: Progress, template: CharacterName | null): string | null =>
    progress.heroClass ?? catalogClass(template)

/** The Level I cards the catalog has for the hero (hero slots) or for its class (class slots). */
const catalogCards = (
    kind: 'hero' | 'class',
    progress: Progress,
    template: CharacterName | null
): readonly (FeatCard | null)[] =>
    kind === 'hero'
        ? template
            ? (HERO_FEATS[template]?.feats ?? [])
            : []
        : (CLASS_FEATS[classOf(progress, template) ?? '']?.feats ?? [])

/** The Level I card the catalog has for the slot of a feat, whatever name the players typed. */
const slotCard = (
    feat: Feat,
    progress: Progress,
    template: CharacterName | null
): FeatCard | null =>
    catalogCards(isHeroSlot(feat.slot) ? 'hero' : 'class', progress, template)[
        slotIndex(feat.slot)
    ] ?? null

/** The name to show for a feat: typed by the players, else from the catalog, else a placeholder. */
export const featName = (
    feat: Feat,
    progress: Progress,
    template: CharacterName | null
): string => {
    if (feat.customName) return feat.customName
    const fromCatalog = slotCard(feat, progress, template)
    if (fromCatalog) return fromCatalog.name
    const index = slotIndex(feat.slot)
    return isHeroSlot(feat.slot) ? `Hero feat ${index + 1}` : `Class feat ${index + 1}`
}

/** A feat name as printed, without case and without a trailing level ("Focus II" is "focus"). */
const baseName = (name: string): string =>
    name
        .trim()
        .toLowerCase()
        .replace(/\s+(i|ii|legendary)$/, '')

const sameName = (a: string, b: string): boolean => baseName(a) === baseName(b)

/**
 * The type and rune slots to show for a feat. The catalog holds Level I cards only, so an upgraded
 * feat has none. A typed name points to the card of that name among the feats of the hero and of the
 * class (players may have typed their cards in another order); a name the catalog does not know has
 * none.
 */
export const featCard = (
    feat: Feat,
    progress: Progress,
    template: CharacterName | null
): FeatCard | null => {
    if (feat.level !== 'I') return null
    if (!feat.customName) return slotCard(feat, progress, template)
    const typed = feat.customName
    const known = [
        ...catalogCards('hero', progress, template),
        ...catalogCards('class', progress, template)
    ]
    return known.find((card) => card !== null && sameName(card.name, typed)) ?? null
}

export const ultimateChoices = (progress: Progress, template: CharacterName | null): string[] =>
    (CLASS_FEATS[classOf(progress, template) ?? '']?.ultimates ?? []).filter(
        (name): name is string => name !== null
    )

/**
 * The feats a hero may upgrade now. Level II cards come first: a feat reaches Legendary only
 * once every Level I feat is at Level II, as the upgrade deck holds the next level only.
 */
export const upgradeableFeats = (progress: Progress): Feat[] => {
    const levelOne = progress.feats.filter((feat) => feat.level === 'I')
    if (levelOne.length > 0) return levelOne
    return progress.feats.filter((feat) => feat.level === 'II')
}

export const canLevelUp = (progress: Progress): boolean =>
    progress.xp >= XP_PER_LEVEL && upgradeableFeats(progress).length > 0

/** The Ultimate feat opens once every Level I feat is upgraded. */
export const canChooseUltimate = (progress: Progress): boolean =>
    progress.ultimate === null && progress.feats.every((feat) => feat.level !== 'I')

const LEVEL_STEPS: Record<FeatLevel, number> = { I: 0, II: 1, Legendary: 2 }

/** 1, plus 1 for each feat upgrade. It comes from the feats, so it always matches them. */
export const heroLevel = (progress: Progress): number =>
    1 + progress.feats.reduce((sum, feat) => sum + LEVEL_STEPS[feat.level], 0)

export const changeXp = (progress: Progress, delta: number): Progress => {
    const xp = Math.max(0, progress.xp + delta)
    if (xp === progress.xp) return progress
    return { ...progress, xp, totalXp: Math.max(0, progress.totalXp + (xp - progress.xp)) }
}

export const levelUp = (
    progress: Progress,
    slot: FeatSlot,
    entry: Pick<LevelUp, 'id' | 'at'>,
    name: string
): Progress => {
    if (!canLevelUp(progress)) return progress
    const feat = upgradeableFeats(progress).find((item) => item.slot === slot)
    const next = feat ? NEXT_LEVEL[feat.level] : null
    if (!feat || !next) return progress
    return {
        ...progress,
        xp: progress.xp - XP_PER_LEVEL,
        feats: progress.feats.map((item) => (item.slot === slot ? { ...item, level: next } : item)),
        levelUps: [...progress.levelUps, { ...entry, slot, to: next, name }]
    }
}

export const chooseUltimate = (
    progress: Progress,
    name: string,
    entry: Pick<LevelUp, 'id' | 'at'>
): Progress => {
    const trimmed = name.trim()
    if (!canChooseUltimate(progress) || trimmed === '') return progress
    return {
        ...progress,
        ultimate: trimmed,
        levelUps: [...progress.levelUps, { ...entry, slot: null, to: 'Ultimate', name: trimmed }]
    }
}

export const renameFeat = (progress: Progress, slot: FeatSlot, name: string): Progress => ({
    ...progress,
    feats: progress.feats.map((feat) =>
        feat.slot === slot ? { ...feat, customName: name.trim() === '' ? null : name } : feat
    )
})

export const LEVEL_LABELS: Record<FeatLevel, string> = { I: 'I', II: 'II', Legendary: 'Legendary' }
