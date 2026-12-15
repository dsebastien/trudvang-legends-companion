import type { CharacterName } from '../enums'
import { CLASS_FEATS, HERO_FEATS, type FeatCard, type FeatLevels } from '../data/feats'
import { charMap } from '../k'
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

/**
 * The class the roster gives a hero of the roster (src/k.ts), if any. It needs no feat card: a
 * class with no catalog (Warlock, Demon Hunter) is a class all the same.
 */
export const catalogClass = (template: CharacterName | null): string | null =>
    template ? (charMap.get(template)?.heroClass ?? null) : null

/**
 * The class of a hero: the one the players chose, else the one of the roster. Morkka has none of
 * his own: the players choose any class for him and he counts as that class (MU p.4).
 */
export const classOf = (progress: Progress, template: CharacterName | null): string | null =>
    progress.heroClass ?? catalogClass(template)

/** The other heroes of the list who have the class: only 1 hero of each class per game (R p.8, MU p.4). */
export const otherHeroesOfClass = (
    heroes: readonly {
        id: string
        name: string
        progress: Progress
        template: CharacterName | null
    }[],
    heroId: string,
    heroClass: string | null
): string[] =>
    heroClass === null
        ? []
        : heroes
              .filter(
                  (hero) =>
                      hero.id !== heroId && classOf(hero.progress, hero.template) === heroClass
              )
              .map((hero) => hero.name)

/** The feats (3 levels each) the catalog has for the hero (hero slots) or for its class (class slots). */
const catalogFeats = (
    kind: 'hero' | 'class',
    progress: Progress,
    template: CharacterName | null
): readonly (FeatLevels | null)[] =>
    kind === 'hero'
        ? template
            ? (HERO_FEATS[template]?.feats ?? [])
            : []
        : (CLASS_FEATS[classOf(progress, template) ?? '']?.feats ?? [])

/** The catalog feat for the slot of a feat, whatever name the players typed. */
const slotFeat = (
    feat: Feat,
    progress: Progress,
    template: CharacterName | null
): FeatLevels | null =>
    catalogFeats(isHeroSlot(feat.slot) ? 'hero' : 'class', progress, template)[
        slotIndex(feat.slot)
    ] ?? null

/** The name to show for a feat: typed by the players, else from the catalog, else a placeholder. */
export const featName = (
    feat: Feat,
    progress: Progress,
    template: CharacterName | null
): string => {
    if (feat.customName) return feat.customName
    const fromCatalog = slotFeat(feat, progress, template)
    if (fromCatalog) return fromCatalog.I.name
    const index = slotIndex(feat.slot)
    return isHeroSlot(feat.slot) ? `Hero feat ${index + 1}` : `Class feat ${index + 1}`
}

/**
 * A card name as printed, without case, without a leading "Legendary" or "Ultimate" and without a
 * trailing level ("Focus II" and "Legendary Focus" are "focus").
 */
const baseName = (name: string): string =>
    name
        .trim()
        .toLowerCase()
        .replace(/^(legendary|ultimate)\s+/, '')
        .replace(/\s+(i|ii|legendary)$/, '')

const sameName = (a: string, b: string): boolean => baseName(a) === baseName(b)

/**
 * The type, rune slots and values to show for a feat, at its current level. A typed name points to
 * the feat of that name among the feats of the hero and of the class (players may have typed their
 * cards in another order); a name the catalog does not know has none.
 */
export const featCard = (
    feat: Feat,
    progress: Progress,
    template: CharacterName | null
): FeatCard | null => {
    if (!feat.customName) return slotFeat(feat, progress, template)?.[feat.level] ?? null
    const typed = feat.customName
    const known = [
        ...catalogFeats('hero', progress, template),
        ...catalogFeats('class', progress, template)
    ]
    return known.find((item) => item !== null && sameName(item.I.name, typed))?.[feat.level] ?? null
}

/** The Ultimate cards the catalog has for the class of the hero. */
export const ultimateCards = (progress: Progress, template: CharacterName | null): FeatCard[] =>
    (CLASS_FEATS[classOf(progress, template) ?? '']?.ultimates ?? []).filter(
        (card): card is FeatCard => card !== null
    )

/** The Ultimate card the hero took, found by its name; null for a name the catalog does not know. */
export const ultimateCard = (
    progress: Progress,
    template: CharacterName | null
): FeatCard | null =>
    progress.ultimate === null
        ? null
        : (ultimateCards(progress, template).find((card) =>
              sameName(card.name, progress.ultimate ?? '')
          ) ?? null)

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

/** The feats and the XP of a hero on one line: "8 feats · 1 at II · 2 XP". */
export const featSummary = (progress: Progress): string => {
    const count = (level: FeatLevel) => progress.feats.filter((feat) => feat.level === level).length
    const second = count('II')
    const legendary = count('Legendary')
    return [
        `${String(progress.feats.length)} feat${progress.feats.length === 1 ? '' : 's'}`,
        second > 0 ? `${String(second)} at II` : null,
        legendary > 0 ? `${String(legendary)} Legendary` : null,
        `${String(progress.xp)} XP`
    ]
        .filter((part) => part !== null)
        .join(' · ')
}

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
