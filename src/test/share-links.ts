/**
 * Helpers for the tests of share links: a link of format 1 as the app made them before format 2,
 * and the equality of two campaigns apart from ids (a link of format 2 gives fresh ids, which
 * must refer to the same things as the ids of the original).
 */
import { expect } from 'vitest'
import type { Campaign } from '../types'

/** The payload of a link of format 1 (ADR 0002) of a campaign, as the app made them before. */
export const formatOneLink = async (campaign: Campaign): Promise<string> => {
    const json = JSON.stringify({
        ...campaign,
        undo: [],
        characters: campaign.characters.map((hero) => ({ ...hero, log: [] }))
    })
    const bytes = new Uint8Array(
        await new Response(
            new Response(json).body?.pipeThrough(new CompressionStream('deflate')) ?? null
        ).arrayBuffer()
    )
    let binary = ''
    for (const byte of bytes) binary += String.fromCharCode(byte)
    return `1.${btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`
}

/** The ids of a campaign below the campaign itself: heroes, items, combats, enemies and so on. */
export const idsOf = (value: unknown, root = true): string[] => {
    if (Array.isArray(value)) return value.flatMap((item) => idsOf(item, false))
    if (typeof value !== 'object' || value === null) return []
    return Object.entries(value).flatMap(([key, item]) => [
        ...(key === 'id' && !root && typeof item === 'string' ? [item] : []),
        ...idsOf(item, false)
    ])
}

/**
 * The campaign as a link shares it (no draw log, no undo step), with each id (from idsOf)
 * replaced by its place in the list of ids, wherever it shows: two campaigns are equal apart from
 * ids when these are equal.
 */
export const withoutIds = (campaign: Campaign): Campaign => {
    const shared = {
        ...campaign,
        undo: [],
        characters: campaign.characters.map((hero) => ({ ...hero, log: [] }))
    }
    const places = new Map(idsOf(shared).map((id, index) => [id, index]))
    return JSON.parse(
        JSON.stringify(shared, (_key, value: unknown) =>
            typeof value === 'string' && places.has(value)
                ? `<id ${String(places.get(value))}>`
                : value
        )
    ) as Campaign
}

/** The references between ids, which must point to the same things after a link. */
const referencesOf = (campaign: Campaign) => {
    const heroes = campaign.characters.map((hero) => hero.id)
    const place = (id: string | null | undefined, ids: string[]) => (id ? ids.indexOf(id) : -2)
    const kinds = campaign.enemyKinds.map((kind) => kind.id)
    return {
        active: place(campaign.activeCharacterId, heroes),
        combats: campaign.combats.map((combat) => ({
            heroes: combat.heroes.map((planning) => ({
                hero: place(planning.characterId, heroes),
                used: (planning.usedItems ?? []).map((id) =>
                    place(
                        id,
                        (
                            campaign.characters.find((hero) => hero.id === planning.characterId)
                                ?.items ?? []
                        ).map((item) => item.id)
                    )
                )
            })),
            resolution: (combat.resolution ?? []).map((effect) =>
                place(effect.characterId, heroes)
            ),
            enemies: (combat.enemies ?? []).map((enemy) => place(enemy.kindId, kinds))
        })),
        onMap: campaign.enemiesOnMap.map((enemy) => place(enemy.kindId, kinds)),
        partyTests: campaign.partyTests.map((test) => test.heroes.map((id) => place(id, heroes)))
    }
}

/**
 * Expects the campaign of a link to equal the original apart from ids: same data, the same
 * references, fresh ids for everything but the campaign.
 */
export const expectEqualApartFromIds = (imported: Campaign, original: Campaign) => {
    expect(withoutIds(imported)).toEqual(withoutIds(original))
    expect(referencesOf(imported)).toEqual(referencesOf(original))
    expect(JSON.stringify(referencesOf(imported))).not.toMatch(/-[12]\b/)
    expect(imported.id).toBe(original.id)
    const before = new Set(idsOf(original))
    expect(idsOf(imported).filter((id) => before.has(id))).toEqual([])
    expect(new Set(idsOf(imported)).size).toBe(new Set(idsOf(original)).size)
}
