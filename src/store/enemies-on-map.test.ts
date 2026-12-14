import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_CHARACTERS } from '../k'
import { characterFromTemplate, createCampaign, customCharacter } from '../domain/campaign'
import type { AppData, Campaign, Enemy, EnemyKind } from '../types'
import { reducer } from './reducer'
import { decodeShare, encodeShare, parseShared } from './share'
import { exportFile, loadAppData, parseImport, saveAppData, STORAGE_KEY } from './storage'

const draugr: EnemyKind = {
    id: 'draugr',
    name: 'Draugr',
    health: 5,
    attack: 3,
    defense: 2,
    ability1: 'Poison',
    ability2: '',
    boss: false,
    elite: false
}

const standing = (id: string, damage: number, kindId = draugr.id): Enemy => ({
    id,
    kindId,
    damage,
    defeated: false
})

/** A campaign of 2 heroes with a Draugr kind and these enemies on the map. */
const withMap = (enemiesOnMap: unknown[]): Campaign => {
    const [first] = DEFAULT_CHARACTERS
    if (!first) throw new Error('The roster is empty')
    const campaign = createCampaign('Winter', [
        characterFromTemplate(first),
        customCharacter('Ulf')
    ])
    return { ...campaign, enemyKinds: [draugr], enemiesOnMap: enemiesOnMap as Enemy[] }
}

const campaignOf = (state: AppData): Campaign => {
    const campaign = state.campaigns[0]
    if (!campaign) throw new Error('No campaign')
    return campaign
}

const importOne = (campaign: unknown): Campaign => {
    const [imported] = parseImport(JSON.stringify({ campaigns: [campaign] }), [])
    if (!imported) throw new Error('No campaign imported')
    return imported
}

describe('enemies still on the map in the saved data', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('keeps the enemies on the map through a save, a load, a JSON export and a share link', async () => {
        const campaign = withMap([standing('a', 3), standing('b', 0)])
        const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        saveAppData(state)
        expect(campaignOf(loadAppData()).enemiesOnMap).toEqual([standing('a', 3), standing('b', 0)])
        const [imported] = parseImport(JSON.stringify(exportFile(state.campaigns)), [])
        expect(imported?.enemiesOnMap).toEqual([standing('a', 3), standing('b', 0)])
        const opened = parseShared(await decodeShare(await encodeShare(campaignOf(state))), [])
        expect(opened.enemiesOnMap).toEqual([standing('a', 3), standing('b', 0)])
    })

    it('loads an old save, an old export file and an old share link with an empty map', async () => {
        const { enemiesOnMap: _map, ...old } = withMap([standing('a', 3)])
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
        expect(campaignOf(loadAppData()).enemiesOnMap).toEqual([])
        expect(importOne(old).enemiesOnMap).toEqual([])
        const opened = parseShared(await decodeShare(await encodeShare(old as Campaign)), [])
        expect(opened.enemiesOnMap).toEqual([])
    })

    it('drops an enemy on the map that is not valid, defeated, or at the health of its kind', () => {
        const imported = importOne(
            withMap([
                standing('a', 2),
                standing('b', 0, 'gone'),
                { id: 'c', kindId: draugr.id, damage: -1, defeated: false },
                { id: 'd', kindId: draugr.id, damage: 1, defeated: true },
                // Health 5: the damage of a defeated enemy (R p.12).
                standing('e', 5),
                'Draugr',
                { ...standing('a', 1), attacks: 1, pending: 'plus1' }
            ])
        )
        // The attack count and the drawn card belong to a combat: an enemy on the map has none.
        expect(imported.enemiesOnMap.map(({ kindId, damage }) => [kindId, damage])).toEqual([
            [draugr.id, 2],
            [draugr.id, 1]
        ])
        expect(imported.enemiesOnMap[1]).toEqual({
            id: imported.enemiesOnMap[1]?.id,
            kindId: draugr.id,
            damage: 1,
            defeated: false
        })
        expect(imported.enemiesOnMap[1]?.id).not.toBe('a')
    })
})
