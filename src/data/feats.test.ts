import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { CLASS_FEATS, HERO_FEATS, LEVEL_I_DIFFERS, type FeatLevels } from './feats'

const heroFeats = (hero: CharacterName): FeatLevels[] =>
    (HERO_FEATS[hero]?.feats ?? []).filter((item): item is FeatLevels => item !== null)

/** Every distinct feat of the catalog (a class feat has 2 copies: it counts once). */
const allFeats = (): FeatLevels[] => [
    ...new Set(
        [
            ...Object.values(HERO_FEATS).flatMap((hero) => hero.feats),
            ...Object.values(CLASS_FEATS).flatMap((cls) => cls?.feats ?? [])
        ].filter((item): item is FeatLevels => item !== null)
    )
]

const { Earth, Fire, Water, Wind } = RuneType

describe('feat catalog data', () => {
    it('holds 4 feats at 3 levels for each hero of the core box, and for the 10 classes', () => {
        const core = ['Volgr', 'Maelling', 'Lydana', 'Kattly', 'Briya', 'Felerion'] as const
        for (const hero of core) expect(heroFeats(CharacterName[hero])).toHaveLength(4)
        expect(Object.keys(CLASS_FEATS).sort()).toEqual([
            'Bard',
            'Demon Hunter',
            'Dimwalker',
            'Ranger',
            'Rogue',
            'Sentinel',
            'Vitner Weaver',
            'Warlock',
            'Warlord',
            'Warrior'
        ])
        for (const cls of Object.values(CLASS_FEATS)) {
            expect(cls?.feats.filter((item) => item !== null)).toHaveLength(4)
            expect(cls?.ultimates.filter((item) => item !== null)).toHaveLength(2)
        }
    })

    it('names the cards "<feat>", "<feat> II" and "Legendary <feat>", and the Ultimate cards', () => {
        for (const feat of allFeats()) {
            expect(feat.II.name).toBe(`${feat.I.name} II`)
            expect(feat.Legendary.name).toBe(`Legendary ${feat.I.name}`)
        }
        for (const cls of Object.values(CLASS_FEATS))
            for (const card of cls?.ultimates ?? []) expect(card?.name).toMatch(/^Ultimate /)
    })

    it('gives 3 slots to 80 Legendary cards, and keeps the slots of Level I at Level II', () => {
        const feats = allFeats()
        expect(feats.filter((feat) => feat.Legendary.slots.length === 3)).toHaveLength(80)
        for (const feat of feats) {
            // A feat of LEVEL_I_DIFFERS prints other slots at Level I, as on the card.
            if (!LEVEL_I_DIFFERS.includes(feat.I.name)) expect(feat.II.slots).toEqual(feat.I.slots)
            expect(feat.I.slots.length).toBeGreaterThanOrEqual(2)
        }
    })

    it('gives every Ultimate card 3 dual slots', () => {
        for (const cls of Object.values(CLASS_FEATS))
            for (const card of cls?.ultimates ?? [])
                expect(card?.slots.map((slot) => slot.length)).toEqual([2, 2, 2])
    })

    it('holds the Demon Hunter cards as on the owner photos', () => {
        const demonHunter = CLASS_FEATS['Demon Hunter']
        const [combustion, , bloodlust] = demonHunter?.feats ?? []
        expect(demonHunter?.feats.map((item) => item?.I.name)).toEqual([
            'Combustion',
            'Combustion',
            'Bloodlust',
            'Bloodlust'
        ])
        expect(combustion?.Legendary).toMatchObject({
            name: 'Legendary Combustion',
            type: 'Block',
            slots: [[Wind], [Earth, Wind]],
            values: { block: 6, effects: ['Lose 1 health'] }
        })
        expect(bloodlust?.I.values?.damage).toBe(3)
        expect(bloodlust?.II.values?.damage).toBe(4)
        expect(bloodlust?.Legendary).toMatchObject({
            slots: [[Fire], [Water], [Fire, Water]],
            values: { damage: 6 }
        })
        expect(demonHunter?.ultimates.map((item) => item?.name)).toEqual([
            'Ultimate Sacrifice by Blood',
            'Ultimate Hunting'
        ])
        for (const ultimate of demonHunter?.ultimates ?? [])
            expect(ultimate?.slots).toEqual([
                [Earth, Fire],
                [Earth, Fire],
                [Earth, Fire]
            ])
    })

    it('holds the Sentinel cards as on the owner photos', () => {
        const sentinel = CLASS_FEATS['Sentinel']
        const [thrust, , steadiness] = sentinel?.feats ?? []
        expect(sentinel?.feats.map((item) => item?.I.name)).toEqual([
            'Thrust',
            'Thrust',
            'Steadiness',
            'Steadiness'
        ])
        expect(thrust?.I).toMatchObject({ type: 'Attack', slots: [[Wind], [Fire, Wind]] })
        expect([thrust?.I, thrust?.II, thrust?.Legendary].map((c) => c?.values?.damage)).toEqual([
            3, 3, 4
        ])
        expect(thrust?.Legendary.slots).toEqual([[Fire], [Wind], [Fire, Wind]])
        expect(steadiness?.Legendary).toMatchObject({
            name: 'Legendary Steadiness',
            type: 'Block',
            slots: [[Earth], [Earth, Wind]],
            values: { block: 4 }
        })
        expect(sentinel?.ultimates.map((item) => item?.name)).toEqual([
            'Ultimate Skillset',
            'Ultimate Whirlwind'
        ])
        for (const ultimate of sentinel?.ultimates ?? [])
            expect(ultimate?.slots).toEqual([
                [Earth, Wind],
                [Earth, Wind],
                [Earth, Wind]
            ])
    })

    it('holds the Warlord cards as on the owner photos', () => {
        const warlord = CLASS_FEATS['Warlord']
        const [hit, , safeguard] = warlord?.feats ?? []
        expect(warlord?.feats.map((item) => item?.I.name)).toEqual([
            'Combined Hit',
            'Combined Hit',
            'Safeguard',
            'Safeguard'
        ])
        expect(hit?.I).toMatchObject({ type: 'Attack', slots: [[Fire], [Fire, Wind]] })
        expect([hit?.I, hit?.II, hit?.Legendary].map((c) => c?.values?.damage)).toEqual([2, 3, 4])
        expect(hit?.Legendary.slots).toEqual([[Fire], [Fire, Wind], [Fire, Wind]])
        expect(
            [safeguard?.I, safeguard?.II, safeguard?.Legendary].map((c) => c?.values?.block)
        ).toEqual([1, 2, 3])
        expect(safeguard?.Legendary).toMatchObject({
            name: 'Legendary Safeguard',
            type: 'Block',
            slots: [[Earth], [Earth, Wind]]
        })
        const [combo, preparation] = warlord?.ultimates ?? []
        expect(combo).toMatchObject({ name: 'Ultimate Combo', type: 'Attack' })
        expect(combo?.values?.damage).toBeUndefined()
        expect(combo?.slots).toEqual([
            [Earth, Fire],
            [Earth, Fire],
            [Earth, Fire]
        ])
        expect(preparation).toMatchObject({ name: 'Ultimate Preparation', type: 'Skill' })
        expect(preparation?.slots).toEqual([
            [Earth, Wind],
            [Earth, Wind],
            [Earth, Wind]
        ])
    })

    it('holds the Warlock cards as on the owner photos', () => {
        const warlock = CLASS_FEATS['Warlock']
        const [immolation, , bloodSpawn] = warlock?.feats ?? []
        expect(warlock?.feats.map((item) => item?.I.name)).toEqual([
            'Immolation',
            'Immolation',
            'Blood Spawn',
            'Blood Spawn'
        ])
        expect(immolation?.I).toMatchObject({
            type: 'Attack',
            slots: [
                [Fire, Wind],
                [Fire, Wind]
            ]
        })
        const damages = [immolation?.I, immolation?.II, immolation?.Legendary]
        expect(damages.map((c) => c?.values?.damage)).toEqual([2, 3, 4])
        expect(immolation?.Legendary.slots).toEqual([
            [Fire, Wind],
            [Fire, Wind],
            [Fire, Wind]
        ])
        expect(bloodSpawn?.I).toMatchObject({ type: 'Skill', slots: [[Fire], [Water]] })
        expect(bloodSpawn?.Legendary).toMatchObject({
            name: 'Legendary Blood Spawn',
            slots: [[Fire], [Water]]
        })
        expect(bloodSpawn?.I.values?.damage).toBeUndefined()
        const [mutation, battlecry] = warlock?.ultimates ?? []
        expect(mutation).toMatchObject({ name: 'Ultimate Mutation', type: 'Skill' })
        expect(battlecry).toMatchObject({ name: 'Ultimate Battlecry', type: 'Skill' })
        for (const card of [mutation, battlecry])
            expect(card?.slots).toEqual([
                [Fire, Water],
                [Fire, Water],
                [Fire, Water]
            ])
    })

    it('holds the cards of Briya and the Rogue as on the owner photos', () => {
        const [energy, evasion, assassination, shadowstep] = heroFeats(CharacterName.Briya)
        expect(energy?.I.slots).toEqual([
            [Earth, Fire],
            [Earth, Fire]
        ])
        expect(evasion?.Legendary).toMatchObject({
            name: 'Legendary Evasion',
            slots: [[Earth], [Water], [Earth, Water]],
            values: {
                block: 4,
                effects: ['Exhaust: +4 block', 'If already exhausted: gain 1 Chronicle point']
            }
        })
        expect(assassination?.II.values).toMatchObject({ damage: 4 })
        expect(shadowstep?.I.values).toEqual({
            damage: 2,
            fast: true,
            effects: ['If exhausted: +2 damage']
        })
        const rogue = CLASS_FEATS['Rogue']
        expect(rogue?.feats.map((feat) => feat?.I.name)).toEqual([
            'Jump',
            'Jump',
            'Great Strike',
            'Great Strike'
        ])
        expect(rogue?.feats[2]?.Legendary.slots).toHaveLength(3)
        expect(rogue?.ultimates.map((card) => card?.name)).toEqual([
            'Ultimate Uppercut',
            'Ultimate Shiv'
        ])
    })

    it('holds the cards of Lydana and the Dimwalker as on the owner photos', () => {
        const [troll, silence, lindwurm, hand] = heroFeats(CharacterName.Lydana)
        expect(troll?.I.slots).toEqual([[Wind], [Fire, Wind]])
        expect(silence?.Legendary.slots).toEqual([
            [Water, Wind],
            [Water, Wind],
            [Water, Wind]
        ])
        expect(lindwurm?.Legendary.slots).toHaveLength(2)
        expect(hand?.II.values).toMatchObject({ damage: 4 })
        expect(hand?.Legendary.slots).toEqual([[Earth], [Water], [Earth, Water]])
        const dimwalker = CLASS_FEATS['Dimwalker']
        expect(dimwalker?.feats.map((feat) => feat?.I.name)).toEqual([
            'Healing Flood',
            'Healing Flood',
            'Soul Shatter',
            'Soul Shatter'
        ])
        expect(dimwalker?.feats[2]?.Legendary.values).toMatchObject({ damage: 6 })
        expect(dimwalker?.ultimates.map((card) => card?.name)).toEqual([
            'Ultimate Healing Nova',
            'Ultimate Discharge'
        ])
    })

    it('holds the cards of Kattly and the Vitner Weaver as on the owner photos', () => {
        const [focus, ghost, sight, tendrils] = heroFeats(CharacterName.Kattly)
        expect(focus?.Legendary.slots).toEqual([[Water], [Wind]])
        expect(ghost?.Legendary.slots).toEqual([[Wind], [Earth, Wind], [Earth]])
        expect(sight?.Legendary.slots).toHaveLength(3)
        expect(tendrils?.I.values).toMatchObject({ damage: 1, times: 2 })
        expect(tendrils?.Legendary.values).toMatchObject({ damage: 3, times: 2 })
        const weaver = CLASS_FEATS['Vitner Weaver']
        expect(weaver?.feats[0]?.Legendary).toMatchObject({
            name: 'Legendary Vitner Blast',
            values: { damage: 6 }
        })
        expect(weaver?.feats[0]?.Legendary.slots).toHaveLength(3)
        expect(weaver?.feats[2]?.II.values).toMatchObject({ block: 2 })
        expect(weaver?.ultimates.map((card) => card?.name)).toEqual([
            'Ultimate Sustain',
            'Ultimate Invigoration'
        ])
    })

    it('holds the 12 cards of Ivor as on the owner photos (batch 15 on #89)', () => {
        const ivor = heroFeats(CharacterName.Ivor)
        expect(ivor.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Quiver Deflect', 'Quiver Deflect II', 'Legendary Quiver Deflect'],
            ['Defensive Shot', 'Defensive Shot II', 'Legendary Defensive Shot'],
            ['Barrier', 'Barrier II', 'Legendary Barrier'],
            ['Defensive Stance', 'Defensive Stance II', 'Legendary Defensive Stance']
        ])
        const [quiver, shot, barrier, stance] = ivor
        const discard = 'Top card of the feat deck to the discard pile: if a Block, gain'
        expect(quiver).toEqual({
            I: {
                name: 'Quiver Deflect',
                type: 'Skill',
                slots: [[Water], [Fire, Water]],
                values: {
                    effects: ['Next Block +1 block', `${discard} 1 positive defense token`]
                }
            },
            II: {
                name: 'Quiver Deflect II',
                type: 'Skill',
                slots: [[Water], [Fire, Water]],
                values: {
                    effects: [
                        'Next Block +1 block',
                        `${discard} 1 positive defense token and 1 Chronicle point`
                    ]
                }
            },
            Legendary: {
                name: 'Legendary Quiver Deflect',
                type: 'Skill',
                slots: [[Water], [Fire, Water]],
                values: {
                    effects: [
                        'Next Block +2 block',
                        `${discard} 2 positive defense tokens and 1 Chronicle point`
                    ]
                }
            }
        })
        const tokens =
            'In this Attack, each positive defense token also works as a positive attack token'
        expect(shot).toEqual({
            I: {
                name: 'Defensive Shot',
                type: 'Attack',
                slots: [[Fire], [Fire, Wind]],
                values: { damage: 3, effects: [tokens] }
            },
            II: {
                name: 'Defensive Shot II',
                type: 'Attack',
                slots: [[Fire], [Fire, Wind]],
                values: { damage: 4, effects: [tokens] }
            },
            Legendary: {
                name: 'Legendary Defensive Shot',
                type: 'Attack',
                slots: [[Fire], [Fire, Wind], [Fire, Wind]],
                values: { damage: 6, effects: [tokens] }
            }
        })
        expect(barrier).toEqual({
            I: {
                name: 'Barrier',
                type: 'Skill',
                slots: [
                    [Earth, Wind],
                    [Earth, Wind]
                ],
                values: { effects: ['Gain 1 Chronicle point', 'Next Block +1 block'] }
            },
            II: {
                name: 'Barrier II',
                type: 'Skill',
                slots: [
                    [Earth, Wind],
                    [Earth, Wind]
                ],
                values: { effects: ['Gain 1 Chronicle point', 'Next Block +2 block'] }
            },
            // The card prints "Barrier II" as its title: 3 slots and higher values make it Legendary.
            Legendary: {
                name: 'Legendary Barrier',
                type: 'Skill',
                slots: [
                    [Earth, Wind],
                    [Earth, Wind],
                    [Earth, Wind]
                ],
                values: { effects: ['Gain 2 Chronicle points', 'Next Block +3 block'] }
            }
        })
        const heal = (n: number) => `1 Chronicle point: if all damage is blocked, gain ${n} health`
        expect(stance).toEqual({
            I: {
                name: 'Defensive Stance',
                type: 'Block',
                slots: [[Earth], [Earth, Wind]],
                values: { block: 2, effects: [heal(2)] }
            },
            II: {
                name: 'Defensive Stance II',
                type: 'Block',
                slots: [[Earth], [Earth, Wind]],
                values: { block: 3, effects: [heal(2)] }
            },
            Legendary: {
                name: 'Legendary Defensive Stance',
                type: 'Block',
                slots: [[Earth], [Earth, Wind]],
                values: { block: 3, effects: [heal(3)] }
            }
        })
    })

    it('holds the 12 cards of Snorri as on the owner photos (batch 16 on #89)', () => {
        const snorri = heroFeats(CharacterName.Snorri)
        expect(snorri.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Manipulate', 'Manipulate II', 'Legendary Manipulate'],
            ['Bloodlust', 'Bloodlust II', 'Legendary Bloodlust'],
            ['Advantage', 'Advantage II', 'Legendary Advantage'],
            ['Frenzy Strike', 'Frenzy Strike II', 'Legendary Frenzy Strike']
        ])
        const [manipulate, bloodlust, advantage, frenzy] = snorri
        const double = 'This round, double the effect of your positive attack tokens'
        const dual = [
            [Earth, Water],
            [Earth, Water]
        ]
        expect(manipulate).toEqual({
            I: { name: 'Manipulate', type: 'Skill', slots: dual, values: { effects: [double] } },
            II: {
                name: 'Manipulate II',
                type: 'Skill',
                slots: dual,
                values: { effects: [double, '2 Chronicle points: gain 1 positive attack token'] }
            },
            Legendary: {
                name: 'Legendary Manipulate',
                type: 'Skill',
                slots: dual,
                values: { effects: [double, '1 Chronicle point: gain 1 positive attack token'] }
            }
        })
        const second = (gain: string) => `As your 2nd Attack card this round: gain ${gain}`
        expect(bloodlust).toEqual({
            I: {
                name: 'Bloodlust',
                type: 'Attack',
                slots: [
                    [Fire, Wind],
                    [Fire, Wind]
                ],
                values: { damage: 3, effects: [second('1 Chronicle point')] }
            },
            II: {
                name: 'Bloodlust II',
                type: 'Attack',
                slots: [
                    [Fire, Wind],
                    [Fire, Wind]
                ],
                values: { damage: 4, effects: [second('1 Chronicle point')] }
            },
            Legendary: {
                name: 'Legendary Bloodlust',
                type: 'Attack',
                slots: [
                    [Fire, Wind],
                    [Fire, Wind],
                    [Fire, Wind]
                ],
                values: { damage: 5, effects: [second('2 Chronicle points')] }
            }
        })
        const token = 'Or 1 positive attack token'
        expect(advantage).toEqual({
            I: {
                name: 'Advantage',
                type: 'Skill',
                slots: [[Water], [Water, Wind]],
                values: { effects: ['Gain 1 Chronicle point', token] }
            },
            II: {
                name: 'Advantage II',
                type: 'Skill',
                slots: [[Water], [Water, Wind]],
                values: { effects: ['Gain 2 Chronicle points', token] }
            },
            Legendary: {
                name: 'Legendary Advantage',
                type: 'Skill',
                slots: [[Water], [Water, Wind]],
                values: { effects: ['Gain 3 Chronicle points', token] }
            }
        })
        const repeat = '1 Chronicle point: use again, with no limit'
        expect(frenzy).toEqual({
            I: {
                name: 'Frenzy Strike',
                type: 'Attack',
                slots: [[Wind], [Fire, Wind]],
                values: { damage: 1, repeatCost: '1 Chronicle point', effects: [repeat] }
            },
            II: {
                name: 'Frenzy Strike II',
                type: 'Attack',
                slots: [[Wind], [Fire, Wind]],
                values: { damage: 2, repeatCost: '1 Chronicle point', effects: [repeat] }
            },
            Legendary: {
                name: 'Legendary Frenzy Strike',
                type: 'Attack',
                slots: [[Wind], [Fire, Wind], [Fire, Wind]],
                values: { damage: 3, repeatCost: '1 Chronicle point', effects: [repeat] }
            }
        })
    })

    it('holds the 12 cards of Ketil as on the owner photos (batch 17 on #89)', () => {
        const ketil = heroFeats(CharacterName.Ketil)
        expect(ketil.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Drive', 'Drive II', 'Legendary Drive'],
            ['Fire Strike', 'Fire Strike II', 'Legendary Fire Strike'],
            ['Recharge', 'Recharge II', 'Legendary Recharge'],
            ['Gloom', 'Gloom II', 'Legendary Gloom']
        ])
        const [drive, fireStrike, recharge, gloom] = ketil
        const token = 'Gain 1 positive Chronicle token'
        const driveSlots = [[Water], [Water, Wind]]
        expect(drive).toEqual({
            I: {
                name: 'Drive',
                type: 'Skill',
                slots: driveSlots,
                values: { effects: [token, 'Lose 2 health'] }
            },
            II: {
                name: 'Drive II',
                type: 'Skill',
                slots: driveSlots,
                values: { effects: [token, 'Lose 1 health'] }
            },
            Legendary: {
                name: 'Legendary Drive',
                type: 'Skill',
                slots: driveSlots,
                values: { effects: [token] }
            }
        })
        const low = (health: number, bonus: number) =>
            `At ${health} health or fewer: +${bonus} damage`
        const dual = [
            [Fire, Wind],
            [Fire, Wind]
        ]
        expect(fireStrike).toEqual({
            I: {
                name: 'Fire Strike',
                type: 'Attack',
                slots: dual,
                values: { damage: 3, effects: [low(5, 1)] }
            },
            II: {
                name: 'Fire Strike II',
                type: 'Attack',
                slots: dual,
                values: { damage: 4, effects: [low(5, 2)] }
            },
            Legendary: {
                name: 'Legendary Fire Strike',
                type: 'Attack',
                slots: [...dual, [Fire, Wind]],
                values: { damage: 4, effects: [low(6, 3)] }
            }
        })
        const rechargeSlots = [[Earth], [Earth, Wind]]
        expect(recharge).toEqual({
            I: {
                name: 'Recharge',
                type: 'Skill',
                slots: rechargeSlots,
                values: { effects: ['Gain 2 Chronicle points', 'Lose 1 health'] }
            },
            II: {
                name: 'Recharge II',
                type: 'Skill',
                slots: rechargeSlots,
                values: { effects: ['Gain 3 Chronicle points', 'Lose 2 health'] }
            },
            Legendary: {
                name: 'Legendary Recharge',
                type: 'Skill',
                slots: rechargeSlots,
                values: { effects: ['Gain 4 Chronicle points', 'Lose 3 health'] }
            }
        })
        const missDraw = ['Instant', '1 rune from the bag to your Miss track']
        expect(gloom).toEqual({
            I: {
                name: 'Gloom',
                type: 'Skill',
                slots: [[Earth], [Wind]],
                values: { effects: [...missDraw, 'Each hero gains 1 positive health token'] }
            },
            II: {
                name: 'Gloom II',
                type: 'Skill',
                slots: [[Earth], [Wind]],
                values: {
                    effects: [...missDraw, 'Each hero picks 1 positive health or defense token']
                }
            },
            Legendary: {
                name: 'Legendary Gloom',
                type: 'Skill',
                slots: [[Earth], [Wind], [Earth, Wind]],
                values: {
                    effects: [...missDraw, 'Each hero picks 1 positive status token of any type']
                }
            }
        })
    })

    it('holds the 12 cards of Iona as on the owner photos (batch 18 on #89)', () => {
        const iona = heroFeats(CharacterName.Iona)
        expect(iona.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Water Barrier', 'Water Barrier II', 'Legendary Water Barrier'],
            ['Untouchable', 'Untouchable II', 'Legendary Untouchable'],
            ['Vitner Charge', 'Vitner Charge II', 'Legendary Vitner Charge'],
            ['Discharge', 'Discharge II', 'Legendary Discharge']
        ])
        const [barrier, untouchable, charge, discharge] = iona
        const token = 'Gain 1 positive defense token'
        const barrierSlots = [[Water], [Earth, Water]]
        expect(barrier).toEqual({
            I: {
                name: 'Water Barrier',
                type: 'Skill',
                slots: barrierSlots,
                values: { effects: [token] }
            },
            II: {
                name: 'Water Barrier II',
                type: 'Skill',
                slots: barrierSlots,
                values: { effects: [token, '2 Chronicle points: 1 more positive defense token'] }
            },
            Legendary: {
                name: 'Legendary Water Barrier',
                type: 'Skill',
                slots: barrierSlots,
                values: { effects: [token, '1 Chronicle point: 1 more positive defense token'] }
            }
        })
        const cancel = (points: string) =>
            `Or ${points}, or 1 positive defense token: cancel the whole Attack`
        expect(untouchable).toEqual({
            I: {
                name: 'Untouchable',
                type: 'Block',
                slots: [[Earth], [Earth, Wind]],
                values: { block: 1, effects: [cancel('2 Chronicle points')] }
            },
            II: {
                name: 'Untouchable II',
                type: 'Block',
                slots: [[Earth], [Earth, Wind]],
                values: { block: 2, effects: [cancel('2 Chronicle points')] }
            },
            Legendary: {
                name: 'Legendary Untouchable',
                type: 'Block',
                slots: [[Earth], [Earth, Wind], [Earth, Wind]],
                values: { block: 3, effects: [cancel('1 Chronicle point')] }
            }
        })
        const drop = 'Remove 1 of your positive status tokens'
        const chargeSlots = [[Water], [Water, Wind]]
        expect(charge).toEqual({
            I: {
                name: 'Vitner Charge',
                type: 'Skill',
                slots: chargeSlots,
                values: { effects: ['Gain 2 Chronicle points', drop] }
            },
            II: {
                name: 'Vitner Charge II',
                type: 'Skill',
                slots: chargeSlots,
                values: { effects: ['Gain 3 Chronicle points', drop] }
            },
            Legendary: {
                name: 'Legendary Vitner Charge',
                type: 'Skill',
                slots: chargeSlots,
                values: { effects: ['Gain 4 Chronicle points', drop] }
            }
        })
        const allIn = (n: number) => `Or all your Chronicle points: ${n} damage instead`
        const dual = [Earth, Fire]
        expect(discharge).toEqual({
            I: {
                name: 'Discharge',
                type: 'Attack',
                slots: [dual, dual],
                values: { damage: 2, effects: [allIn(5)] }
            },
            II: {
                name: 'Discharge II',
                type: 'Attack',
                slots: [dual, dual],
                values: { damage: 3, effects: [allIn(6)] }
            },
            Legendary: {
                name: 'Legendary Discharge',
                type: 'Attack',
                slots: [dual, dual, dual],
                values: { damage: 4, effects: [allIn(8)] }
            }
        })
    })

    it('holds the 12 cards of Dora as on the owner photos (batch 19 on #89)', () => {
        const dora = heroFeats(CharacterName.Dora)
        expect(dora.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Stance Swap', 'Stance Swap II', 'Legendary Stance Swap'],
            ['Squeal Attack', 'Squeal Attack II', 'Legendary Squeal Attack'],
            ['Shriek Block', 'Shriek Block II', 'Legendary Shriek Block'],
            ['Duet', 'Duet II', 'Legendary Duet']
        ])
        const [stanceSwap, squeal, shriek, duet] = dora
        const skillSlots = [[Wind], [Water, Wind]]
        const vulnerable = 'Not active at resolution: Sheik turns vulnerable'
        const swap = 'Sheik turns defensive or aggressive'
        expect(stanceSwap).toEqual({
            I: {
                name: 'Stance Swap',
                type: 'Skill',
                slots: skillSlots,
                values: { effects: [`1 Chronicle point: ${swap}`, vulnerable] }
            },
            II: {
                name: 'Stance Swap II',
                type: 'Skill',
                slots: skillSlots,
                values: { effects: [swap, vulnerable] }
            },
            Legendary: {
                name: 'Legendary Stance Swap',
                type: 'Skill',
                slots: skillSlots,
                values: { effects: ['Gain 2 Chronicle points', swap, vulnerable] }
            }
        })
        const aggressive = (n: number) =>
            `Sheik aggressive: +${n} damage, then Sheik turns defensive`
        expect(squeal).toEqual({
            I: {
                name: 'Squeal Attack',
                type: 'Attack',
                slots: [[Fire], [Fire, Wind]],
                values: { damage: 3, effects: [aggressive(1)] }
            },
            II: {
                name: 'Squeal Attack II',
                type: 'Attack',
                slots: [[Fire], [Fire, Wind]],
                values: { damage: 4, effects: [aggressive(2)] }
            },
            Legendary: {
                name: 'Legendary Squeal Attack',
                type: 'Attack',
                slots: [[Fire], [Fire, Wind], [Fire, Wind]],
                values: { damage: 5, effects: [aggressive(2)] }
            }
        })
        const defensive = (n: number) => `Sheik defensive: +${n} block, then Sheik turns aggressive`
        expect(shriek).toEqual({
            I: {
                name: 'Shriek Block',
                type: 'Block',
                slots: [[Earth], [Earth, Water]],
                values: { block: 2, effects: [defensive(1)] }
            },
            II: {
                name: 'Shriek Block II',
                type: 'Block',
                slots: [[Earth], [Earth, Water]],
                values: { block: 2, effects: [defensive(2)] }
            },
            Legendary: {
                name: 'Legendary Shriek Block',
                type: 'Block',
                slots: [[Earth], [Earth, Water], [Earth, Water]],
                values: { block: 3, effects: [defensive(2)] }
            }
        })
        const tokens = [
            'Sheik aggressive: any 1 hero gains 1 positive attack token',
            'Sheik defensive: any 1 hero gains 1 positive defense token'
        ]
        expect(duet).toEqual({
            I: {
                name: 'Duet',
                type: 'Skill',
                slots: skillSlots,
                values: { effects: ['Gain 1 Chronicle point', ...tokens] }
            },
            II: {
                name: 'Duet II',
                type: 'Skill',
                slots: skillSlots,
                values: { effects: ['Gain 2 Chronicle points', ...tokens] }
            },
            Legendary: {
                name: 'Legendary Duet',
                type: 'Skill',
                slots: skillSlots,
                values: { effects: ['Gain 3 Chronicle points', ...tokens] }
            }
        })
    })

    it('holds the 12 cards of Tolgjar as on the owner photos (batch 21 on #89)', () => {
        const tolgjar = heroFeats(CharacterName.Tolgjar)
        expect(tolgjar.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Offense', 'Offense II', 'Legendary Offense'],
            ['Hysterical Attack', 'Hysterical Attack II', 'Legendary Hysterical Attack'],
            ['Outrage', 'Outrage II', 'Legendary Outrage'],
            ['Vitner Punch', 'Vitner Punch II', 'Legendary Vitner Punch']
        ])
        const [offense, hysterical, outrage, punch] = tolgjar
        const foretell = 'Foretell Enemy Attack cards: 1 per active feat'
        const offenseSlots = [[Water], [Earth, Water]]
        expect(offense).toEqual({
            I: {
                name: 'Offense',
                type: 'Skill',
                slots: offenseSlots,
                values: { effects: [foretell] }
            },
            II: {
                name: 'Offense II',
                type: 'Skill',
                slots: offenseSlots,
                values: { effects: [`${foretell}, +1`] }
            },
            Legendary: {
                name: 'Legendary Offense',
                type: 'Skill',
                slots: offenseSlots,
                values: { effects: [`${foretell}, +2`] }
            }
        })
        const ignore = '1 Chronicle point: enemy defense ignored, negative attack tokens left out'
        const fireSlots = [[Fire], [Fire, Wind]]
        expect(hysterical).toEqual({
            I: {
                name: 'Hysterical Attack',
                type: 'Attack',
                slots: fireSlots,
                values: { damage: 3, effects: [ignore] }
            },
            II: {
                name: 'Hysterical Attack II',
                type: 'Attack',
                slots: fireSlots,
                values: { damage: 4, effects: [ignore] }
            },
            Legendary: {
                name: 'Legendary Hysterical Attack',
                type: 'Attack',
                slots: [[Fire], [Fire, Wind], [Fire, Wind]],
                values: { damage: 6, effects: [ignore] }
            }
        })
        const perAttack = (gain: string) => `Per active Attack: ${gain}`
        const waterSlots = [[Water], [Water, Wind]]
        expect(outrage).toEqual({
            I: {
                name: 'Outrage',
                type: 'Skill',
                slots: waterSlots,
                values: { effects: [perAttack('gain 1 Chronicle point')] }
            },
            II: {
                name: 'Outrage II',
                type: 'Skill',
                slots: waterSlots,
                values: {
                    effects: ['Gain 1 Chronicle point', perAttack('+1 Chronicle point')]
                }
            },
            Legendary: {
                name: 'Legendary Outrage',
                type: 'Skill',
                slots: [[Water], [Water, Wind], [Water, Wind]],
                values: { effects: [perAttack('gain 2 Chronicle points')] }
            }
        })
        const paid = (n: number) =>
            `1 Chronicle point and 1 positive status token (discarded): +${n} damage`
        const dual = [
            [Earth, Fire],
            [Earth, Fire]
        ]
        expect(punch).toEqual({
            I: {
                name: 'Vitner Punch',
                type: 'Attack',
                slots: dual,
                values: { damage: 3, effects: [paid(3)] }
            },
            II: {
                name: 'Vitner Punch II',
                type: 'Attack',
                slots: dual,
                values: { damage: 4, effects: [paid(4)] }
            },
            Legendary: {
                name: 'Legendary Vitner Punch',
                type: 'Attack',
                slots: dual,
                values: { damage: 5, effects: [paid(5)] }
            }
        })
    })

    it('holds the 12 cards of Mell as on the owner photos (batch 20 on #89)', () => {
        const mell = heroFeats(CharacterName.Mell)
        expect(mell.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Diplomatic', 'Diplomatic II', 'Legendary Diplomatic'],
            ['Intimidation', 'Intimidation II', 'Legendary Intimidation'],
            ['Influence', 'Influence II', 'Legendary Influence'],
            ['Gust Strike', 'Gust Strike II', 'Legendary Gust Strike']
        ])
        const [diplomatic, intimidation, influence, gust] = mell
        expect(diplomatic).toEqual({
            I: {
                name: 'Diplomatic',
                type: 'Skill',
                slots: [[Earth], [Wind]],
                values: { effects: ['Instant', '1 Dark rune discarded by you and by 1 other hero'] }
            },
            II: {
                name: 'Diplomatic II',
                type: 'Skill',
                slots: [[Earth], [Wind]],
                values: { effects: ['Instant', '1 Dark rune discarded by each hero'] }
            },
            Legendary: {
                name: 'Legendary Diplomatic',
                type: 'Skill',
                slots: [[Earth], [Wind], [Earth, Wind]],
                values: { effects: ['Instant', 'Up to 2 Dark runes discarded by each hero'] }
            }
        })
        const defeat =
            'Or 2 Chronicle points: the only enemy in the combat is defeated, unless a Boss'
        expect(intimidation).toEqual({
            I: {
                name: 'Intimidation',
                type: 'Block',
                slots: [[Earth], [Water]],
                values: { block: 2, effects: [defeat] }
            },
            II: {
                name: 'Intimidation II',
                type: 'Block',
                slots: [[Earth], [Water]],
                values: { block: 3, effects: [defeat] }
            },
            Legendary: {
                name: 'Legendary Intimidation',
                type: 'Block',
                slots: [[Earth], [Water]],
                values: { block: 4, effects: [defeat] }
            }
        })
        const dual = [
            [Earth, Water],
            [Earth, Water]
        ]
        const share =
            'Or 1 of your positive status tokens to the discard: 1 positive token of that type to each other hero'
        expect(influence).toEqual({
            I: {
                name: 'Influence',
                type: 'Skill',
                slots: dual,
                values: { effects: ['Gain 1 Chronicle point', share] }
            },
            II: {
                name: 'Influence II',
                type: 'Skill',
                slots: dual,
                values: { effects: ['Gain 2 Chronicle points', share] }
            },
            Legendary: {
                name: 'Legendary Influence',
                type: 'Skill',
                slots: dual,
                values: { effects: ['Gain 3 Chronicle points', share] }
            }
        })
        const fireOrWind = [Fire, Wind]
        const perWind = (n: number) =>
            `+${n} damage per Wind rune on its slots (a Wild rune counts)`
        expect(gust).toEqual({
            I: {
                name: 'Gust Strike',
                type: 'Attack',
                slots: [fireOrWind, fireOrWind],
                values: { damage: 2, runeBonus: { rune: Wind, damage: 1 }, effects: [perWind(1)] }
            },
            II: {
                name: 'Gust Strike II',
                type: 'Attack',
                slots: [fireOrWind, fireOrWind],
                values: { damage: 3, runeBonus: { rune: Wind, damage: 1 }, effects: [perWind(1)] }
            },
            Legendary: {
                name: 'Legendary Gust Strike',
                type: 'Attack',
                slots: [fireOrWind, fireOrWind, fireOrWind],
                values: { damage: 3, runeBonus: { rune: Wind, damage: 2 }, effects: [perWind(2)] }
            }
        })
    })

    it('holds the 12 cards of Mordhan as on the owner photos (batch 22 on #89)', () => {
        const mordhan = heroFeats(CharacterName.Mordhan)
        expect(mordhan.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Command', 'Command II', 'Legendary Command'],
            ['Brave Song', 'Brave Song II', 'Legendary Brave Song'],
            ['Shuffle', 'Shuffle II', 'Legendary Shuffle'],
            ['Bounce', 'Bounce II', 'Legendary Bounce']
        ])
        const [command, braveSong, shuffle, bounce] = mordhan
        const reorder = (points: string) =>
            `Any 1 hero gains ${points} and may reorder their status tokens`
        expect(command).toEqual({
            I: {
                name: 'Command',
                type: 'Skill',
                slots: [[Earth], [Wind]],
                values: { effects: [reorder('1 Chronicle point')] }
            },
            II: {
                name: 'Command II',
                type: 'Skill',
                slots: [[Earth], [Wind]],
                values: { effects: [reorder('2 Chronicle points')] }
            },
            Legendary: {
                name: 'Legendary Command',
                type: 'Skill',
                slots: [[Earth], [Wind], [Earth, Wind]],
                values: { effects: [reorder('3 Chronicle points')] }
            }
        })
        const song = (n: number) => `Each Attack of any 1 hero: +${n} damage`
        const songSlots = [[Wind], [Water, Wind]]
        expect(braveSong).toEqual({
            I: {
                name: 'Brave Song',
                type: 'Skill',
                slots: songSlots,
                values: { effects: [song(1)] }
            },
            II: {
                name: 'Brave Song II',
                type: 'Skill',
                slots: songSlots,
                values: { effects: [song(2)] }
            },
            Legendary: {
                name: 'Legendary Brave Song',
                type: 'Skill',
                slots: songSlots,
                values: { effects: [song(3)] }
            }
        })
        const dual = [Water, Wind]
        expect(shuffle).toEqual({
            I: {
                name: 'Shuffle',
                type: 'Skill',
                slots: [dual, dual],
                values: {
                    effects: [
                        'Any 1 hero gains 1 health and may put 1 discarded feat card on top of their feat deck'
                    ]
                }
            },
            II: {
                name: 'Shuffle II',
                type: 'Skill',
                slots: [dual, dual],
                values: {
                    effects: [
                        'Any 1 hero gains 2 health and may put 1 discarded feat card on top of their feat deck'
                    ]
                }
            },
            Legendary: {
                name: 'Legendary Shuffle',
                type: 'Skill',
                slots: [dual, dual, dual],
                values: {
                    effects: [
                        'Any 2 heroes each gain 3 health and may put 1 discarded feat card on top of their feat deck'
                    ]
                }
            }
        })
        const discardOne = '1 Chronicle point: any 1 hero discards their rightmost status token'
        const bounceSlots = [[Earth], [Earth, Water]]
        expect(bounce).toEqual({
            I: {
                name: 'Bounce',
                type: 'Block',
                slots: bounceSlots,
                values: { block: 2, effects: [discardOne] }
            },
            II: {
                name: 'Bounce II',
                type: 'Block',
                slots: bounceSlots,
                values: { block: 3, effects: [discardOne] }
            },
            Legendary: {
                name: 'Legendary Bounce',
                type: 'Block',
                slots: bounceSlots,
                values: {
                    block: 4,
                    effects: [
                        '1 Chronicle point: any 2 heroes each discard their rightmost status token'
                    ]
                }
            }
        })
    })

    it('holds the 12 cards of Agnarbork as on the owner photos (batch 23 on #89)', () => {
        const agnarbork = heroFeats(CharacterName.Agnarbork)
        expect(agnarbork.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Selection', 'Selection II', 'Legendary Selection'],
            ['Weakness Strike', 'Weakness Strike II', 'Legendary Weakness Strike'],
            ['Resting Mind', 'Resting Mind II', 'Legendary Resting Mind'],
            ['Chamber Dream', 'Chamber Dream II', 'Legendary Chamber Dream']
        ])
        const [selection, weakness, resting, chamber] = agnarbork
        const selectionSlots = [[Water], [Earth, Water]]
        expect(selection).toEqual({
            I: {
                name: 'Selection',
                type: 'Skill',
                slots: selectionSlots,
                values: {
                    effects: [
                        'Gain 1 negative status token of a type you lack',
                        'Next Attack: Fast'
                    ]
                }
            },
            II: {
                name: 'Selection II',
                type: 'Skill',
                slots: selectionSlots,
                values: {
                    effects: [
                        'Gain 1 negative status token of a type you lack',
                        'Next Attack: Fast, +1 damage'
                    ]
                }
            },
            Legendary: {
                name: 'Legendary Selection',
                type: 'Skill',
                slots: [[Water], [Earth, Water], [Earth, Water]],
                values: {
                    effects: [
                        'Gain 2 negative status tokens of any type',
                        'Next Attack: Fast, +1 damage'
                    ]
                }
            }
        })
        const weak = (bonus: number) => `With 2 or more negative status tokens: +${bonus} damage`
        const bonus = (damage: number) => ({ side: 'negative', atLeast: 2, damage })
        const dual = [Earth, Fire]
        expect(weakness).toEqual({
            I: {
                name: 'Weakness Strike',
                type: 'Attack',
                slots: [dual, dual],
                values: { damage: 3, tokenBonus: bonus(2), effects: [weak(2)] }
            },
            II: {
                name: 'Weakness Strike II',
                type: 'Attack',
                slots: [dual, dual],
                values: { damage: 4, tokenBonus: bonus(2), effects: [weak(2)] }
            },
            Legendary: {
                name: 'Legendary Weakness Strike',
                type: 'Attack',
                slots: [dual, dual, dual],
                values: { damage: 5, tokenBonus: bonus(3), effects: [weak(3)] }
            }
        })
        const rest = (gain: number, paid: number) => [
            `With 2 or more negative status tokens: gain ${gain} health`,
            `1 Chronicle point: +${paid} health`
        ]
        const restingSlots = [[Water], [Water, Wind]]
        expect(resting).toEqual({
            I: {
                name: 'Resting Mind',
                type: 'Skill',
                slots: restingSlots,
                values: { effects: rest(1, 1) }
            },
            II: {
                name: 'Resting Mind II',
                type: 'Skill',
                slots: restingSlots,
                values: { effects: rest(2, 1) }
            },
            Legendary: {
                name: 'Legendary Resting Mind',
                type: 'Skill',
                slots: restingSlots,
                values: { effects: rest(3, 2) }
            }
        })
        const dream = (perBlock: number, defeat: string) => [
            'No Blocks this round',
            `Gain ${perBlock} Chronicle points per Block in your hand`,
            `${defeat}: defeat 1 non-Boss enemy`
        ]
        const chamberSlots = [[Earth], [Wind]]
        expect(chamber).toEqual({
            I: {
                name: 'Chamber Dream',
                type: 'Skill',
                slots: chamberSlots,
                values: { effects: dream(2, '4 Chronicle points') }
            },
            II: {
                name: 'Chamber Dream II',
                type: 'Skill',
                slots: chamberSlots,
                values: { effects: dream(2, '3 Chronicle points') }
            },
            Legendary: {
                name: 'Legendary Chamber Dream',
                type: 'Skill',
                slots: chamberSlots,
                values: { effects: dream(3, '3 Chronicle points') }
            }
        })
    })

    it('holds the 12 cards of Hjalmar as on the owner photos (batch 24 on #89)', () => {
        const hjalmar = heroFeats(CharacterName.Hjalmar)
        expect(hjalmar.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Inner Force', 'Inner Force II', 'Legendary Inner Force'],
            ['Reaction', 'Reaction II', 'Legendary Reaction'],
            ['Preparation', 'Preparation II', 'Legendary Preparation'],
            ['Interruptive Strike', 'Interruptive Strike II', 'Legendary Interruptive Strike']
        ])
        const [innerForce, reaction, preparation, interruptive] = hjalmar
        const earthWater = [Earth, Water]
        const dark = 'If 3 or more Dark runes on your Miss track'
        expect(innerForce).toEqual({
            I: {
                name: 'Inner Force',
                type: 'Skill',
                slots: [earthWater, earthWater],
                values: { effects: ['Gain 1 Chronicle point', `${dark}: +1 Chronicle point`] }
            },
            II: {
                name: 'Inner Force II',
                type: 'Skill',
                slots: [earthWater, earthWater],
                values: { effects: ['Gain 2 Chronicle points', `${dark}: +1 Chronicle point`] }
            },
            Legendary: {
                name: 'Legendary Inner Force',
                type: 'Skill',
                slots: [earthWater, earthWater, earthWater],
                values: { effects: ['Gain 3 Chronicle points', `${dark}: +2 Chronicle points`] }
            }
        })
        const earthFire = [Earth, Fire]
        const paid = (damage: number) =>
            `1 Chronicle point: if 3 or more Dark runes on your Miss track, ${damage} damage`
        expect(reaction).toEqual({
            I: {
                name: 'Reaction',
                type: 'Block',
                slots: [earthFire, earthFire],
                values: { block: 2, effects: [paid(3)] }
            },
            II: {
                name: 'Reaction II',
                type: 'Block',
                slots: [earthFire, earthFire],
                values: { block: 3, effects: [paid(4)] }
            },
            Legendary: {
                name: 'Legendary Reaction',
                type: 'Block',
                slots: [earthFire, earthFire, earthFire],
                values: { block: 4, effects: [paid(5)] }
            }
        })
        const offMiss = ['Instant', '1 rune off your Miss track, discarded']
        const heal = (n: number) => `If it is Earth or Wind: gain ${n} health`
        expect(preparation).toEqual({
            I: {
                name: 'Preparation',
                type: 'Skill',
                slots: [earthWater, earthWater],
                values: { effects: [...offMiss, heal(1)] }
            },
            II: {
                name: 'Preparation II',
                type: 'Skill',
                slots: [earthWater, earthWater],
                values: { effects: [...offMiss, heal(2)] }
            },
            Legendary: {
                name: 'Legendary Preparation',
                type: 'Skill',
                slots: [earthWater, earthWater],
                values: { effects: [...offMiss, heal(3)] }
            }
        })
        const fireWind = [Fire, Wind]
        const stop = ['Instant', 'Your rune draw stops']
        expect(interruptive).toEqual({
            I: {
                name: 'Interruptive Strike',
                type: 'Attack',
                slots: [fireWind, fireWind],
                values: { damage: 4, fast: true, effects: stop }
            },
            II: {
                name: 'Interruptive Strike II',
                type: 'Attack',
                slots: [fireWind, fireWind],
                values: { damage: 5, fast: true, effects: stop }
            },
            Legendary: {
                name: 'Legendary Interruptive Strike',
                type: 'Attack',
                slots: [fireWind, fireWind],
                values: { damage: 6, fast: true, effects: stop }
            }
        })
    })

    it('holds the 12 cards of Waldkarl as on the owner photos (batch 25 on #89)', () => {
        const waldkarl = heroFeats(CharacterName.Waldkarl)
        expect(waldkarl.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Double Hit', 'Double Hit II', 'Legendary Double Hit'],
            ['Blood Thirst', 'Blood Thirst II', 'Legendary Blood Thirst'],
            ['Swirl Strike', 'Swirl Strike II', 'Legendary Swirl Strike'],
            ['Multi Block', 'Multi Block II', 'Legendary Multi Block']
        ])
        const [doubleHit, bloodThirst, swirlStrike, multiBlock] = waldkarl
        const doubleSlots = [[Wind], [Water, Wind]]
        const twice = 'Next Attack this round: use it twice'
        const bonus = (n: number) => `1 Chronicle point: next Attack this round +${n} damage`
        expect(doubleHit).toEqual({
            I: {
                name: 'Double Hit',
                type: 'Skill',
                slots: doubleSlots,
                values: { effects: [twice] }
            },
            II: {
                name: 'Double Hit II',
                type: 'Skill',
                slots: doubleSlots,
                values: { effects: [twice, bonus(1)] }
            },
            Legendary: {
                name: 'Legendary Double Hit',
                type: 'Skill',
                slots: doubleSlots,
                values: { effects: [twice, bonus(2)] }
            }
        })
        const thirstSlots = [
            [Fire, Water],
            [Fire, Water]
        ]
        const tokens = (gain: string) =>
            `If you attacked 2 or more enemies this round: gain ${gain}`
        expect(bloodThirst).toEqual({
            I: {
                name: 'Blood Thirst',
                type: 'Skill',
                slots: thirstSlots,
                values: {
                    effects: ['Gain 1 Chronicle point', tokens('1 positive attack token')]
                }
            },
            II: {
                name: 'Blood Thirst II',
                type: 'Skill',
                slots: thirstSlots,
                values: {
                    effects: ['Gain 2 Chronicle points', tokens('1 positive attack token')]
                }
            },
            Legendary: {
                name: 'Legendary Blood Thirst',
                type: 'Skill',
                slots: thirstSlots,
                values: {
                    effects: ['Gain 2 Chronicle points', tokens('2 positive attack tokens')]
                }
            }
        })
        const others = (n: number) =>
            `2 Chronicle points: ${n} damage to each other enemy of the combat`
        expect(swirlStrike).toEqual({
            I: {
                name: 'Swirl Strike',
                type: 'Attack',
                slots: [[Fire], [Fire, Wind]],
                values: { damage: 2, effects: [others(1)] }
            },
            // The card prints "Swirl Strike I" as its title: its values sit between Level I and
            // Legendary, so it is Swirl Strike II.
            II: {
                name: 'Swirl Strike II',
                type: 'Attack',
                slots: [[Fire], [Fire, Wind]],
                values: { damage: 3, effects: [others(2)] }
            },
            Legendary: {
                name: 'Legendary Swirl Strike',
                type: 'Attack',
                slots: [[Fire], [Fire, Wind], [Fire, Wind]],
                values: { damage: 4, effects: [others(3)] }
            }
        })
        const again = (health: number) => `At ${health} health or fewer after the Block: use again`
        expect(multiBlock).toEqual({
            I: {
                name: 'Multi Block',
                type: 'Block',
                slots: [[Water], [Earth, Water]],
                values: { block: 1, effects: [again(6)] }
            },
            II: {
                name: 'Multi Block II',
                type: 'Block',
                slots: [[Water], [Earth, Water]],
                values: { block: 2, effects: [again(6)] }
            },
            // The first slot of the Legendary card is Earth, not Water as at Levels I and II.
            Legendary: {
                name: 'Legendary Multi Block',
                type: 'Block',
                slots: [[Earth], [Earth, Water], [Earth, Water]],
                values: { block: 3, effects: [again(7)] }
            }
        })
    })

    it('holds the 12 cards of Yrvvi as on the owner photos (batch 26 on #89)', () => {
        const yrvvi = heroFeats(CharacterName.Yrvvi)
        expect(yrvvi.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Rotting Gains', 'Rotting Gains II', 'Legendary Rotting Gains'],
            ['Cleanse', 'Cleanse II', 'Legendary Cleanse'],
            ['Corruptive Strike', 'Corruptive Strike II', 'Legendary Corruptive Strike'],
            ['Wipe Strike', 'Wipe Strike II', 'Legendary Wipe Strike']
        ])
        const [rotting, cleanse, corruptive, wipe] = yrvvi
        const waterEarth = [[Water], [Earth, Water]]
        const unused = 'If not active at resolution: lose 1 health per Rot token'
        const gains = (points: number) => [
            `Gain ${points} Chronicle points and 1 Rot token`,
            unused
        ]
        expect(rotting).toEqual({
            I: {
                name: 'Rotting Gains',
                type: 'Skill',
                slots: waterEarth,
                values: { effects: gains(2) }
            },
            II: {
                name: 'Rotting Gains II',
                type: 'Skill',
                slots: waterEarth,
                values: { effects: gains(3) }
            },
            Legendary: {
                name: 'Legendary Rotting Gains',
                type: 'Skill',
                slots: [[Water], [Earth, Water], [Earth, Water]],
                values: { effects: gains(4) }
            }
        })
        const more = (tokens: string) => [
            `Discard ${tokens}`,
            'If 2 Rot tokens or fewer: discard 1 more negative status token and 1 Rot token'
        ]
        expect(cleanse).toEqual({
            I: {
                name: 'Cleanse',
                type: 'Skill',
                slots: waterEarth,
                values: { effects: ['Discard 1 negative status token and 1 Rot token'] }
            },
            II: {
                name: 'Cleanse II',
                type: 'Skill',
                slots: waterEarth,
                values: { effects: more('1 negative status token') }
            },
            Legendary: {
                name: 'Legendary Cleanse',
                type: 'Skill',
                slots: waterEarth,
                values: { effects: more('2 negative status tokens') }
            }
        })
        const paid = (n: number) =>
            `If 3 Rot tokens or fewer, 1 Chronicle point: +${n} damage and gain 1 Rot token`
        const fireEarthFire = [[Fire], [Earth, Fire]]
        expect(corruptive).toEqual({
            I: {
                name: 'Corruptive Strike',
                type: 'Attack',
                slots: fireEarthFire,
                values: { damage: 3, effects: [paid(3)] }
            },
            II: {
                name: 'Corruptive Strike II',
                type: 'Attack',
                slots: fireEarthFire,
                values: { damage: 3, effects: [paid(4)] }
            },
            Legendary: {
                name: 'Legendary Corruptive Strike',
                type: 'Attack',
                slots: [[Fire], [Earth, Fire], [Earth, Fire]],
                values: { damage: 4, effects: [paid(5)] }
            }
        })
        const fireWind = [
            [Fire, Wind],
            [Fire, Wind]
        ]
        const discard = '1 Chronicle point: discard 1 Rot token'
        expect(wipe).toEqual({
            I: {
                name: 'Wipe Strike',
                type: 'Attack',
                slots: fireWind,
                values: { damage: 3, effects: [discard] }
            },
            II: {
                name: 'Wipe Strike II',
                type: 'Attack',
                slots: fireWind,
                values: { damage: 4, effects: [discard] }
            },
            Legendary: {
                name: 'Legendary Wipe Strike',
                type: 'Attack',
                slots: fireWind,
                values: { damage: 5, effects: [discard] }
            }
        })
    })

    it('holds the 12 cards of Jharuk as on the owner photos (batch 31 on #89)', () => {
        const jharuk = heroFeats(CharacterName.Jharuk)
        expect(jharuk.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Slowdown', 'Slowdown II', 'Legendary Slowdown'],
            ['Switch Stance', 'Switch Stance II', 'Legendary Switch Stance'],
            ['Preemptive Hit', 'Preemptive Hit II', 'Legendary Preemptive Hit'],
            ['Frozen Block', 'Frozen Block II', 'Legendary Frozen Block']
        ])
        const [slowdown, stance, hit, block] = jharuk
        const later = 'The attack of any 1 enemy waits until the heroes have resolved their combat'
        const slowdownSlots = [[Water], [Fire]]
        expect(slowdown).toEqual({
            I: {
                name: 'Slowdown',
                type: 'Skill',
                slots: slowdownSlots,
                values: { effects: [later] }
            },
            II: {
                name: 'Slowdown II',
                type: 'Skill',
                slots: slowdownSlots,
                values: { effects: [later, 'That enemy deals 1 less damage'] }
            },
            Legendary: {
                name: 'Legendary Slowdown',
                type: 'Skill',
                slots: [[Water], [Fire], [Fire, Water]],
                values: {
                    effects: [
                        'The attacks of any 2 enemies wait until the heroes have resolved their combat',
                        'Those enemies deal 1 less damage each'
                    ]
                }
            }
        })
        const swap = (points: number) => [
            `Discard 1 positive status token to gain 1 positive status token, or gain ${points} Chronicle point${points === 1 ? '' : 's'}`
        ]
        const stanceSlots = [
            [Water, Wind],
            [Water, Wind]
        ]
        expect(stance).toEqual({
            I: {
                name: 'Switch Stance',
                type: 'Skill',
                slots: stanceSlots,
                values: { effects: swap(1) }
            },
            II: {
                name: 'Switch Stance II',
                type: 'Skill',
                slots: stanceSlots,
                values: { effects: swap(2) }
            },
            Legendary: {
                name: 'Legendary Switch Stance',
                type: 'Skill',
                slots: stanceSlots,
                values: { effects: swap(3) }
            }
        })
        const bonus = (n: number) =>
            `+${n} damage for each different positive status token the hero has`
        const hitSlots = [[Fire], [Earth, Fire]]
        expect(hit).toEqual({
            I: {
                name: 'Preemptive Hit',
                type: 'Attack',
                slots: hitSlots,
                values: { damage: 2, effects: [bonus(1)] }
            },
            II: {
                name: 'Preemptive Hit II',
                type: 'Attack',
                slots: hitSlots,
                values: { damage: 3, effects: [bonus(1)] }
            },
            // Slots as printed, per the owner (#190): not a misprint, so no note in the data.
            Legendary: {
                name: 'Legendary Preemptive Hit',
                type: 'Attack',
                slots: [[Water], [Fire], [Fire, Water]],
                values: { damage: 3, effects: [bonus(2)] }
            }
        })
        const paid = 'If the enemy activated an ability, gain 1 positive defense token'
        const pay = `1 Chronicle point: if${paid.slice(2)}`
        const blockSlots = [[Earth], [Water]]
        expect(block).toEqual({
            I: {
                name: 'Frozen Block',
                type: 'Block',
                slots: blockSlots,
                values: { block: 2, effects: [pay] }
            },
            II: {
                name: 'Frozen Block II',
                type: 'Block',
                slots: blockSlots,
                values: { block: 3, effects: [pay] }
            },
            Legendary: {
                name: 'Legendary Frozen Block',
                type: 'Block',
                slots: blockSlots,
                values: { block: 4, effects: [paid] }
            }
        })
    })

    it('holds the 12 cards of Alteric as on the owner photos (batch 29 on #89)', () => {
        const alteric = heroFeats(CharacterName.Alteric)
        expect(alteric.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Knowledge', 'Knowledge II', 'Legendary Knowledge'],
            ['Heat Song', 'Heat Song II', 'Legendary Heat Song'],
            ['Awaken', 'Awaken II', 'Legendary Awaken'],
            ['Glass Wall', 'Glass Wall II', 'Legendary Glass Wall']
        ])
        const [knowledge, song, awaken, wall] = alteric
        const paid = (health: number) => [
            `1 Chronicle point: any 1 hero gains ${health} health`,
            '1 Chronicle point: any 1 hero discards 1 negative status token'
        ]
        const knowledgeSlots = [[Water], [Wind]]
        expect(knowledge).toEqual({
            I: {
                name: 'Knowledge',
                type: 'Skill',
                slots: knowledgeSlots,
                values: { effects: ['Gain 1 Chronicle point', ...paid(1)] }
            },
            II: {
                name: 'Knowledge II',
                type: 'Skill',
                slots: knowledgeSlots,
                values: { effects: ['Gain 2 Chronicle points', ...paid(2)] }
            },
            Legendary: {
                name: 'Legendary Knowledge',
                type: 'Skill',
                slots: [[Water], [Wind], [Water, Wind]],
                values: {
                    effects: [
                        'Gain 3 Chronicle points',
                        ...paid(2),
                        '2 Chronicle points: any 1 hero discards 1 positive defense token'
                    ]
                }
            }
        })
        const songSlots = [
            [Earth, Fire],
            [Earth, Fire]
        ]
        const bonus = (n: number) =>
            `+${n} damage for each negative status token the heroes discarded this round`
        expect(song).toEqual({
            I: {
                name: 'Heat Song',
                type: 'Attack',
                slots: songSlots,
                values: { damage: 2, effects: [bonus(1)] }
            },
            II: {
                name: 'Heat Song II',
                type: 'Attack',
                slots: songSlots,
                values: { damage: 3, effects: [bonus(1)] }
            },
            Legendary: {
                name: 'Legendary Heat Song',
                type: 'Attack',
                slots: [
                    [Earth, Fire],
                    [Earth, Fire],
                    [Earth, Fire]
                ],
                values: { damage: 4, effects: [bonus(2)] }
            }
        })
        const lose = (health: number) => [
            'Any 1 hero gains 1 positive attack token',
            `That hero can lose ${health} health to gain 2 tokens instead`
        ]
        const awakenSlots = [[Wind], [Water]]
        expect(awaken).toEqual({
            I: { name: 'Awaken', type: 'Skill', slots: awakenSlots, values: { effects: lose(2) } },
            II: {
                name: 'Awaken II',
                type: 'Skill',
                slots: awakenSlots,
                values: { effects: lose(1) }
            },
            Legendary: {
                name: 'Legendary Awaken',
                type: 'Skill',
                slots: awakenSlots,
                values: {
                    effects: [
                        'Any 2 heroes gain 1 positive attack token each',
                        'Each of them can lose 1 health to gain 2 tokens instead'
                    ]
                }
            }
        })
        const wallSlots = [[Earth], [Earth, Water]]
        const wallLine = ['Gain 1 negative defense token: +3 block']
        expect(wall).toEqual({
            I: {
                name: 'Glass Wall',
                type: 'Block',
                slots: wallSlots,
                values: { block: 1, effects: wallLine }
            },
            II: {
                name: 'Glass Wall II',
                type: 'Block',
                slots: wallSlots,
                values: { block: 2, effects: wallLine }
            },
            Legendary: {
                name: 'Legendary Glass Wall',
                type: 'Block',
                slots: wallSlots,
                values: { block: 3, effects: wallLine }
            }
        })
    })

    it('holds the 12 cards of Johrus as on the owner photos (batch 36 on #89)', () => {
        const johrus = heroFeats(CharacterName.Johrus)
        expect(johrus.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Demonic Flare', 'Demonic Flare II', 'Legendary Demonic Flare'],
            ['Demonic Dance', 'Demonic Dance II', 'Legendary Demonic Dance'],
            ['Punitive Flame', 'Punitive Flame II', 'Legendary Punitive Flame'],
            ['Wrath', 'Wrath II', 'Legendary Wrath']
        ])
        const [flare, dance, flame, wrath] = johrus
        const flareSlots = [
            [Earth, Fire],
            [Earth, Fire]
        ]
        // The first card with two types: used as an Attack or as a Block, one value for both.
        const flareCard = (name: string, level: number) => ({
            name,
            type: 'Attack',
            alsoType: 'Block',
            slots: flareSlots,
            values: { damage: level, block: level }
        })
        expect(flare).toEqual({
            I: flareCard('Demonic Flare', 2),
            II: flareCard('Demonic Flare II', 3),
            Legendary: flareCard('Legendary Demonic Flare', 4)
        })
        const danceLine = 'Afterwards, each negative status token of the hero takes effect'
        const danceSlots = [
            [Fire, Water],
            [Earth, Fire]
        ]
        const danceCard = (name: string, damage: number, slots: unknown) => ({
            name,
            type: 'Attack',
            slots,
            values: { damage, fast: true, effects: [danceLine] }
        })
        expect(dance).toEqual({
            I: danceCard('Demonic Dance', 4, danceSlots),
            II: danceCard('Demonic Dance II', 5, danceSlots),
            // The Legendary card has other slots than Levels I and II: recorded as printed.
            Legendary: danceCard('Legendary Demonic Dance', 6, [[Fire], [Earth], [Earth, Water]])
        })
        const flameSlots = [
            [Earth, Wind],
            [Earth, Wind]
        ]
        const flameLines = (who: string, tokens: number) => [
            `${who} can lose 1 health to gain 1 positive attack token`,
            `2 Chronicle points: gain ${tokens} positive defense token${tokens === 1 ? '' : 's'}`
        ]
        const flameCard = (name: string, effects: string[]) => ({
            name,
            type: 'Skill',
            slots: flameSlots,
            values: { effects }
        })
        expect(flame).toEqual({
            I: flameCard('Punitive Flame', flameLines('Any 1 hero', 1)),
            II: flameCard('Punitive Flame II', flameLines('Any 1 hero', 2)),
            Legendary: flameCard('Legendary Punitive Flame', flameLines('Each hero', 2))
        })
        const wrathSlots = [[Fire], [Fire, Wind]]
        const wrathLines = (who: string, health: number) => [
            `${who} loses health equal to its attack value`,
            `Set the health of the hero to ${health}`
        ]
        const wrathCard = (name: string, effects: string[], slots: unknown = wrathSlots) => ({
            name,
            type: 'Skill',
            slots,
            values: { effects }
        })
        expect(wrath).toEqual({
            I: wrathCard('Wrath', wrathLines('Each of 2 enemies', 5)),
            II: wrathCard('Wrath II', wrathLines('Each enemy', 5)),
            Legendary: wrathCard('Legendary Wrath', wrathLines('Each enemy', 6), [
                [Fire],
                [Wind],
                [Fire, Wind]
            ])
        })
    })

    it('gives a second type to Demonic Flare only', () => {
        const dual = allFeats().flatMap((feat) =>
            [feat.I, feat.II, feat.Legendary].filter((card) => card.alsoType !== undefined)
        )
        expect(dual.map((card) => [card.name, card.type, card.alsoType])).toEqual([
            ['Demonic Flare', 'Attack', 'Block'],
            ['Demonic Flare II', 'Attack', 'Block'],
            ['Legendary Demonic Flare', 'Attack', 'Block']
        ])
    })

    it('holds the 12 cards of Dorvid as on the owner photos (batch 30 on #89)', () => {
        const dorvid = heroFeats(CharacterName.Dorvid)
        expect(dorvid.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Vitner Transfer', 'Vitner Transfer II', 'Legendary Vitner Transfer'],
            ['Enemy Charm', 'Enemy Charm II', 'Legendary Enemy Charm'],
            ['Defensive Swap', 'Defensive Swap II', 'Legendary Defensive Swap'],
            ['Hold', 'Hold II', 'Legendary Hold']
        ])
        const [transfer, charm, swap, hold] = dorvid
        const lose = (token: string, up: number, health: number) => [
            `Any 1 hero can gain ${token}`,
            `That hero can lose up to ${up} Chronicle points: gain ${health} health for each point lost`
        ]
        const chronicle = '1 positive Chronicle status token'
        const either = `${chronicle} or 1 positive attack token`
        const transferSlots = [[Water], [Wind]]
        expect(transfer).toEqual({
            I: {
                name: 'Vitner Transfer',
                type: 'Skill',
                slots: transferSlots,
                values: { effects: lose(chronicle, 2, 1) }
            },
            II: {
                name: 'Vitner Transfer II',
                type: 'Skill',
                slots: transferSlots,
                values: { effects: lose(either, 3, 1) }
            },
            Legendary: {
                name: 'Legendary Vitner Transfer',
                type: 'Skill',
                slots: [[Water], [Wind], [Water, Wind]],
                values: { effects: lose(either, 3, 2) }
            }
        })
        const lessLines = (n: number) => [
            'Put the last discarded enemy attack card on top of the enemy attack deck again',
            `1 Chronicle point: the next enemy attack deals ${n} less damage`
        ]
        const charmSlots = [
            [Water, Wind],
            [Water, Wind]
        ]
        expect(charm).toEqual({
            I: {
                name: 'Enemy Charm',
                type: 'Skill',
                slots: charmSlots,
                values: { effects: lessLines(1) }
            },
            II: {
                name: 'Enemy Charm II',
                type: 'Skill',
                slots: charmSlots,
                values: { effects: lessLines(2) }
            },
            Legendary: {
                name: 'Legendary Enemy Charm',
                type: 'Skill',
                slots: charmSlots,
                values: { effects: lessLines(3) }
            }
        })
        const swapLines = (points: number) => [
            `Any 1 hero trades 1 positive status token for ${points} Chronicle points`,
            'Or any 1 hero gains 1 positive defense token'
        ]
        const swapSlots = [[Wind], [Water, Wind]]
        expect(swap).toEqual({
            I: {
                name: 'Defensive Swap',
                type: 'Skill',
                slots: swapSlots,
                values: { effects: swapLines(2) }
            },
            II: {
                name: 'Defensive Swap II',
                type: 'Skill',
                slots: swapSlots,
                values: { effects: swapLines(3) }
            },
            Legendary: {
                name: 'Legendary Defensive Swap',
                type: 'Skill',
                slots: [[Water], [Wind], [Water, Wind]],
                values: { effects: swapLines(5) }
            }
        })
        const holdSlots = [[Earth], [Earth, Water]]
        expect(hold).toEqual({
            I: {
                name: 'Hold',
                type: 'Block',
                slots: holdSlots,
                values: {
                    block: 2,
                    effects: ['2 Chronicle points: the enemy attack does nothing instead']
                }
            },
            II: {
                name: 'Hold II',
                type: 'Block',
                slots: holdSlots,
                values: {
                    block: 3,
                    effects: ['2 Chronicle points: the enemy attack does nothing instead']
                }
            },
            Legendary: {
                name: 'Legendary Hold',
                type: 'Block',
                slots: holdSlots,
                values: {
                    block: 4,
                    effects: ['1 Chronicle point: the enemy attack does nothing instead']
                }
            }
        })
    })

    it('holds the 12 cards of Morkka as on the owner photos (batch 32 on #89)', () => {
        const morkka = heroFeats(CharacterName.Morkka)
        expect(morkka.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Improvement', 'Improvement II', 'Legendary Improvement'],
            ['Accurate Blow', 'Accurate Blow II', 'Legendary Accurate Blow'],
            ['Growth', 'Growth II', 'Legendary Growth'],
            ['Protection', 'Protection II', 'Legendary Protection']
        ])
        const [improvement, blow, growth, protection] = morkka
        const improve = (n: number) => [
            `+${n} to one Attack or one Block`,
            'Pay 2 Chronicle points for twice the bonus'
        ]
        const improveSlots = [[Water], [Earth]]
        expect(improvement).toEqual({
            I: {
                name: 'Improvement',
                type: 'Skill',
                slots: improveSlots,
                values: { effects: improve(2) }
            },
            II: {
                name: 'Improvement II',
                type: 'Skill',
                slots: improveSlots,
                values: { effects: improve(3) }
            },
            Legendary: {
                name: 'Legendary Improvement',
                type: 'Skill',
                slots: [[Water], [Earth], [Earth, Water]],
                values: {
                    effects: [
                        '+3 to one Attack or one Block',
                        'Pay 2 Chronicle points: +6 to two Attacks and two Blocks'
                    ]
                }
            }
        })
        const bonus = (n: number) =>
            `+${n} damage when you pay 1 Chronicle point or place no Wild rune here`
        const blowSlots = [[Fire], [Fire]]
        expect(blow).toEqual({
            I: {
                name: 'Accurate Blow',
                type: 'Attack',
                slots: blowSlots,
                values: { damage: 2, effects: [bonus(2)] }
            },
            II: {
                name: 'Accurate Blow II',
                type: 'Attack',
                slots: blowSlots,
                values: { damage: 3, effects: [bonus(3)] }
            },
            Legendary: {
                name: 'Legendary Accurate Blow',
                type: 'Attack',
                slots: blowSlots,
                values: { damage: 3, effects: [bonus(3)] }
            }
        })
        const wildMore = 'Wild rune placed here: 1 extra Chronicle point'
        const growthSlots = [[Water], [Wind]]
        expect(growth).toEqual({
            I: {
                name: 'Growth',
                type: 'Skill',
                slots: growthSlots,
                values: { effects: ['Gain 1 Chronicle point', wildMore] }
            },
            II: {
                name: 'Growth II',
                type: 'Skill',
                slots: growthSlots,
                values: { effects: ['Gain 2 Chronicle points', wildMore] }
            },
            Legendary: {
                name: 'Legendary Growth',
                type: 'Skill',
                slots: [[Water], [Wind], [Water, Wind]],
                values: { effects: ['Gain 3 Chronicle points', wildMore] }
            }
        })
        const paid = '2 Chronicle points: discard 1 negative status token'
        const wildToken = 'Wild rune placed here: 1 positive status token too'
        const protectionSlots = [[Earth], [Wind]]
        expect(protection).toEqual({
            I: {
                name: 'Protection',
                type: 'Block',
                slots: protectionSlots,
                values: { block: 2, effects: [paid] }
            },
            II: {
                name: 'Protection II',
                type: 'Block',
                slots: protectionSlots,
                values: { block: 3, effects: [paid, wildToken] }
            },
            Legendary: {
                name: 'Legendary Protection',
                type: 'Block',
                slots: protectionSlots,
                values: { block: 3, effects: [paid, wildToken] }
            }
        })
    })

    it('holds the 12 cards of Yollannii as on the owner photos (batch 33 on #89)', () => {
        const yollannii = heroFeats(CharacterName.Yollannii)
        expect(yollannii.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['True Strike', 'True Strike II', 'Legendary True Strike'],
            ['Dispel', 'Dispel II', 'Legendary Dispel'],
            ['Clairvoyance', 'Clairvoyance II', 'Legendary Clairvoyance'],
            ['Bolt', 'Bolt II', 'Legendary Bolt']
        ])
        const [strike, dispel, clairvoyance, bolt] = yollannii
        const strikeLines = (loss: number, paid: number) => [
            `Each loss of Chronicle points this combat deals ${loss} damage`,
            `1 Chronicle point: ${paid} damage`
        ]
        // Level I has other slots than Level II and the Legendary card, as printed.
        const strikeII = [[Water], [Earth]]
        expect(strike).toEqual({
            I: {
                name: 'True Strike',
                type: 'Skill',
                slots: [[Water], [Water, Wind]],
                values: { effects: strikeLines(2, 1) }
            },
            II: {
                name: 'True Strike II',
                type: 'Skill',
                slots: strikeII,
                values: { effects: strikeLines(3, 1) }
            },
            Legendary: {
                name: 'Legendary True Strike',
                type: 'Skill',
                slots: [[Water], [Earth], [Earth, Water]],
                values: { effects: strikeLines(4, 2) }
            }
        })
        const tokens = 'Gain 1 negative and 1 positive Chronicle token'
        const dispelSlots = [[Water], [Wind]]
        expect(dispel).toEqual({
            I: {
                name: 'Dispel',
                type: 'Skill',
                slots: dispelSlots,
                values: {
                    effects: [tokens, 'A token pushed off the track pays 1 Chronicle point']
                }
            },
            II: {
                name: 'Dispel II',
                type: 'Skill',
                slots: dispelSlots,
                values: {
                    effects: [tokens, 'A token pushed off the track pays 2 Chronicle points']
                }
            },
            Legendary: {
                name: 'Legendary Dispel',
                type: 'Skill',
                slots: [[Water], [Wind], [Water, Wind]],
                values: {
                    effects: [tokens, 'Each token pushed off the track pays 2 Chronicle points']
                }
            }
        })
        const clairSlots = [[Water], [Water, Wind]]
        const move = (what: string) =>
            `1 Chronicle point: move ${what} from this card to another card`
        expect(clairvoyance).toEqual({
            I: {
                name: 'Clairvoyance',
                type: 'Skill',
                slots: clairSlots,
                values: { effects: ['Gain 2 Chronicle points', move('1 rune')] }
            },
            II: {
                name: 'Clairvoyance II',
                type: 'Skill',
                slots: clairSlots,
                values: { effects: ['Gain 3 Chronicle points', move('1 rune')] }
            },
            // As printed: fewer Chronicle points than Level II, and up to 2 runes moved.
            Legendary: {
                name: 'Legendary Clairvoyance',
                type: 'Skill',
                slots: clairSlots,
                values: { effects: ['Gain 2 Chronicle points', move('up to 2 runes')] }
            }
        })
        const boltSlots = [[Fire], [Fire, Water]]
        const boltLine = [move('1 rune')]
        expect(bolt).toEqual({
            I: {
                name: 'Bolt',
                type: 'Attack',
                slots: boltSlots,
                values: { damage: 2, effects: boltLine }
            },
            II: {
                name: 'Bolt II',
                type: 'Attack',
                slots: boltSlots,
                values: { damage: 3, effects: boltLine }
            },
            // As printed: the same values as Level II.
            Legendary: {
                name: 'Legendary Bolt',
                type: 'Attack',
                slots: boltSlots,
                values: { damage: 3, effects: boltLine }
            }
        })
    })

    it('holds the 12 cards of Njord as on the owner photos (batch 39 on #89)', () => {
        const njord = heroFeats(CharacterName.Njord)
        expect(njord.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Foresight Aid', 'Foresight Aid II', 'Legendary Foresight Aid'],
            ['Complete Aid', 'Complete Aid II', 'Legendary Complete Aid'],
            ['Grace', 'Grace II', 'Legendary Grace'],
            ['Cleanse', 'Cleanse II', 'Legendary Cleanse']
        ])
        const [aid, complete, grace, cleanse] = njord
        const paidFast = 'Pay 2 Chronicle points to make 1 Attack of a hero of your choice Fast'
        const aidSlots = [[Earth], [Water]]
        expect(aid).toEqual({
            I: {
                name: 'Foresight Aid',
                type: 'Attack',
                slots: aidSlots,
                values: { damage: 2, fast: true, effects: [paidFast] }
            },
            II: {
                name: 'Foresight Aid II',
                type: 'Attack',
                slots: aidSlots,
                values: { damage: 3, fast: true, effects: [paidFast] }
            },
            Legendary: {
                name: 'Legendary Foresight Aid',
                type: 'Attack',
                slots: aidSlots,
                values: { damage: 4, fast: true, effects: [paidFast] }
            }
        })
        const boost = (n: number) => [
            `Boost 1 Attack (${n} more damage), 1 Block (${n} more block) and 1 Skill (${n} more health)`
        ]
        const completeSlots = [[Wind], [Earth]]
        expect(complete).toEqual({
            I: {
                name: 'Complete Aid',
                type: 'Skill',
                slots: completeSlots,
                values: { effects: boost(1) }
            },
            II: {
                name: 'Complete Aid II',
                type: 'Skill',
                slots: completeSlots,
                values: { effects: boost(2) }
            },
            Legendary: {
                name: 'Legendary Complete Aid',
                type: 'Skill',
                slots: [[Wind], [Earth], [Water]],
                values: { effects: boost(3) }
            }
        })
        const graceSlots = [[Wind], [Fire, Wind]]
        const paid = (n: number) =>
            `Pay ${n} Chronicle points: gain 1 more positive Chronicle token yourself`
        const one = 'Give any 1 hero 1 positive Chronicle token'
        expect(grace).toEqual({
            I: {
                name: 'Grace',
                type: 'Skill',
                slots: graceSlots,
                values: { effects: [one, paid(3)] }
            },
            II: {
                name: 'Grace II',
                type: 'Skill',
                slots: graceSlots,
                values: { effects: [one, paid(2)] }
            },
            Legendary: {
                name: 'Legendary Grace',
                type: 'Skill',
                slots: graceSlots,
                values: {
                    effects: ['Give 1 positive Chronicle token to each of 2 heroes', paid(2)]
                }
            }
        })
        const lines = (n: number, points: string) => [
            `Heal any 1 hero by ${n}`,
            `Give any 1 hero ${points}`,
            'Each hero discards the first status token of their track, either side'
        ]
        const cleanseSlots = [[Water], [Wind]]
        expect(cleanse).toEqual({
            I: {
                name: 'Cleanse',
                type: 'Skill',
                slots: cleanseSlots,
                values: { effects: lines(1, '1 Chronicle point') }
            },
            II: {
                name: 'Cleanse II',
                type: 'Skill',
                slots: cleanseSlots,
                values: { effects: lines(2, '2 Chronicle points') }
            },
            // As printed: 3 slots of Water or Wind, where Levels I and II have Water and Wind.
            Legendary: {
                name: 'Legendary Cleanse',
                type: 'Skill',
                slots: [
                    [Water, Wind],
                    [Water, Wind],
                    [Water, Wind]
                ],
                values: { effects: lines(3, '3 Chronicle points') }
            }
        })
    })

    it('holds the 12 cards of Vorkal as on the owner photos (batch 34 on #89)', () => {
        const vorkal = heroFeats(CharacterName.Vorkal)
        expect(vorkal.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Hum Along', 'Hum Along II', 'Legendary Hum Along'],
            ['Whistle of Strength', 'Whistle of Strength II', 'Legendary Whistle of Strength'],
            ['Humming Solo', 'Humming Solo II', 'Legendary Humming Solo'],
            ['Whistle of Might', 'Whistle of Might II', 'Legendary Whistle of Might']
        ])
        const [along, strength, solo, might] = vorkal
        const alongLines = (gain: string, more: string) => [
            gain,
            `2 Chronicle points: gain ${more}`,
            'Or any 1 hero loses 1 Chronicle point for the same gain'
        ]
        const alongSlots = [[Water], [Wind]]
        expect(along).toEqual({
            I: {
                name: 'Hum Along',
                type: 'Skill',
                slots: alongSlots,
                values: { effects: alongLines('Gain 1 Hum token', '1 more Hum token') }
            },
            II: {
                name: 'Hum Along II',
                type: 'Skill',
                slots: alongSlots,
                values: { effects: alongLines('Gain 1 Hum token', '2 more Hum tokens') }
            },
            Legendary: {
                name: 'Legendary Hum Along',
                type: 'Skill',
                slots: [[Water], [Wind], [Water, Wind]],
                values: { effects: alongLines('Gain 2 Hum tokens', '2 more Hum tokens') }
            }
        })
        const strengthLines = (condition: string, bonus: number) => [
            'Any 1 hero activates 1 of their Attack cards a second time',
            `With ${condition} Hum tokens: +${bonus} damage on that attack`
        ]
        const strengthSlots = [[Wind], [Fire, Wind]]
        expect(strength).toEqual({
            I: {
                name: 'Whistle of Strength',
                type: 'Skill',
                slots: strengthSlots,
                values: { effects: strengthLines('4 or more', 2) }
            },
            II: {
                name: 'Whistle of Strength II',
                type: 'Skill',
                slots: strengthSlots,
                values: { effects: strengthLines('4 or more', 4) }
            },
            Legendary: {
                name: 'Legendary Whistle of Strength',
                type: 'Skill',
                slots: strengthSlots,
                values: { effects: strengthLines('5 or 6', 6) }
            }
        })
        const soloLines = [
            'With 2 or 3 Hum tokens: deal the damage 2 times',
            'With 4 or more Hum tokens: deal the damage 3 times'
        ]
        const soloSlots = [[Earth], [Earth, Water]]
        expect(solo).toEqual({
            I: {
                name: 'Humming Solo',
                type: 'Attack',
                slots: soloSlots,
                values: { damage: 2, effects: soloLines }
            },
            II: {
                name: 'Humming Solo II',
                type: 'Attack',
                slots: soloSlots,
                values: { damage: 3, effects: soloLines }
            },
            Legendary: {
                name: 'Legendary Humming Solo',
                type: 'Attack',
                slots: [[Earth], [Earth, Water], [Earth, Water]],
                values: { damage: 4, effects: soloLines }
            }
        })
        const mightLines = (points: string, tokens: string) => [
            points,
            'Feat left unused: lose 2 Hum tokens',
            `Any 1 hero sheds ${tokens}, if you hold 2 or more Hum tokens`
        ]
        const mightSlots = [[Water], [Water, Wind]]
        expect(might).toEqual({
            I: {
                name: 'Whistle of Might',
                type: 'Skill',
                slots: mightSlots,
                values: { effects: mightLines('Gain 1 Chronicle point', '1 negative status token') }
            },
            II: {
                name: 'Whistle of Might II',
                type: 'Skill',
                slots: mightSlots,
                values: {
                    effects: mightLines('Gain 2 Chronicle points', '1 negative status token')
                }
            },
            Legendary: {
                name: 'Legendary Whistle of Might',
                type: 'Skill',
                slots: mightSlots,
                values: {
                    effects: mightLines('Gain 3 Chronicle points', '2 negative status tokens')
                }
            }
        })
    })

    it('holds the 12 cards of Luriele as on the owner photos (batch 41 on #89)', () => {
        const luriele = heroFeats(CharacterName.Luriele)
        expect(luriele.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Iteration', 'Iteration II', 'Legendary Iteration'],
            ['Ease', 'Ease II', 'Legendary Ease'],
            ['Lead Up', 'Lead Up II', 'Legendary Lead Up'],
            ['Grand Defense', 'Grand Defense II', 'Legendary Grand Defense']
        ])
        const [iteration, ease, leadUp, grandDefense] = luriele
        const away = 'Discard a feat card, or take one from the discard pile instead'
        const skill = 'A Skill discarded this way: 1 extra discard'
        const waterSlots = [[Water], [Fire, Water]]
        expect(iteration).toEqual({
            I: {
                name: 'Iteration',
                type: 'Skill',
                slots: waterSlots,
                values: { effects: [away, skill] }
            },
            II: {
                name: 'Iteration II',
                type: 'Skill',
                slots: waterSlots,
                values: { effects: [away, `${skill}, +1 health`] }
            },
            Legendary: {
                name: 'Legendary Iteration',
                type: 'Skill',
                slots: waterSlots,
                values: { effects: [away, `${skill}, +2 health`] }
            }
        })
        const bonus = 'Discard bonus: gain 2 Chronicle points'
        const easeSlots = [[Wind], [Earth, Wind]]
        expect(ease).toEqual({
            I: {
                name: 'Ease',
                type: 'Skill',
                slots: easeSlots,
                values: { effects: ['Gain 1 Chronicle point', bonus] }
            },
            II: {
                name: 'Ease II',
                type: 'Skill',
                slots: easeSlots,
                values: { effects: ['Gain 2 Chronicle points', bonus] }
            },
            // The Legendary card prints a third slot, as on the card.
            Legendary: {
                name: 'Legendary Ease',
                type: 'Skill',
                slots: [[Wind], [Earth, Wind], [Earth, Wind]],
                values: { effects: ['Gain 3 Chronicle points', bonus] }
            }
        })
        const twice = 'Doubles the discard bonus of the next feat you discard, if it has one'
        const leadBonus = (n: number) =>
            `Discard bonus: gain ${n} Chronicle point${n === 1 ? '' : 's'}`
        expect(leadUp).toEqual({
            I: {
                name: 'Lead Up',
                type: 'Skill',
                slots: waterSlots,
                values: { effects: [twice, leadBonus(1)] }
            },
            II: {
                name: 'Lead Up II',
                type: 'Skill',
                slots: waterSlots,
                values: { effects: [twice, leadBonus(2)] }
            },
            Legendary: {
                name: 'Legendary Lead Up',
                type: 'Skill',
                slots: waterSlots,
                values: { effects: [twice, leadBonus(3)] }
            }
        })
        const defenseSlots = [[Earth], [Earth, Wind]]
        expect(grandDefense).toEqual({
            I: {
                name: 'Grand Defense',
                type: 'Block',
                slots: defenseSlots,
                values: { block: 2, effects: ['1 Chronicle point: +2 block'] }
            },
            II: {
                name: 'Grand Defense II',
                type: 'Block',
                slots: defenseSlots,
                values: { block: 3, effects: ['1 Chronicle point: +3 block'] }
            },
            Legendary: {
                name: 'Legendary Grand Defense',
                type: 'Block',
                slots: defenseSlots,
                values: { block: 4, effects: ['1 Chronicle point: +4 block'] }
            }
        })
    })

    it('marks the guess cards of Omenspeaker at every level, and no other card', () => {
        const kinds = (feat: FeatLevels | undefined) =>
            feat && [feat.I, feat.II, feat.Legendary].map((card) => card.values?.guess)
        const [sonata, fear, empathy, enthrall] = heroFeats(CharacterName.Omenspeaker)
        expect(kinds(sonata)).toEqual(['rune', 'rune', 'rune'])
        expect(kinds(fear)).toEqual(['attack-modifier', 'attack-modifier', 'attack-modifier'])
        expect(kinds(empathy)).toEqual(['rune', 'rune', 'rune'])
        expect(kinds(enthrall)).toEqual([undefined, undefined, undefined])
        const marked = allFeats().filter((feat) => feat.I.values?.guess !== undefined)
        expect(marked.map((feat) => feat.I.name)).toEqual([
            'Improvised Sonata',
            'Fear Song',
            'Empathy'
        ])
    })

    it('holds the 12 cards of Omenspeaker as on the owner photos (batch 40 on #89)', () => {
        const omenspeaker = heroFeats(CharacterName.Omenspeaker)
        expect(omenspeaker.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual(
            [
                ['Improvised Sonata', 'Improvised Sonata II', 'Legendary Improvised Sonata'],
                ['Fear Song', 'Fear Song II', 'Legendary Fear Song'],
                ['Empathy', 'Empathy II', 'Legendary Empathy'],
                ['Enthrall', 'Enthrall II', 'Legendary Enthrall']
            ]
        )
        const [sonata, fear, empathy, enthrall] = omenspeaker as [
            FeatLevels,
            FeatLevels,
            FeatLevels,
            FeatLevels
        ]
        const sonataSlots = [[Fire], [Fire, Water]]
        expect([sonata.I, sonata.II].map((c) => [c.type, c.slots, c.values?.damage])).toEqual([
            ['Attack', sonataSlots, 2],
            ['Attack', sonataSlots, 3]
        ])
        expect(sonata.Legendary.slots).toEqual([[Fire], [Fire], [Fire, Water]])
        expect(sonata.Legendary.values?.damage).toBe(4)
        const fearSlots = [[Earth], [Earth, Water]]
        for (const card of [fear.I, fear.II, fear.Legendary]) {
            expect(card.type).toBe('Block')
            expect(card.slots).toEqual(fearSlots)
        }
        expect([fear.I, fear.II, fear.Legendary].map((c) => c.values?.block)).toEqual([2, 3, 3])
        expect(fear.Legendary.values?.effects?.[0]).toContain('adds 3 block')
        for (const card of [empathy.I, empathy.II, empathy.Legendary]) {
            expect(card.type).toBe('Skill')
            expect(card.slots).toEqual([[Wind], [Water, Wind]])
        }
        expect(empathy.Legendary.values?.effects?.[0]).toBe('Gain 2 Chronicle points')
        expect(enthrall.I.slots).toEqual([[Water], [Wind]])
        expect(enthrall.II.slots).toEqual([[Water], [Wind]])
        expect(enthrall.Legendary.slots).toEqual([[Water], [Wind], [Water, Wind]])
        expect(enthrall.Legendary.values?.effects).toEqual([
            'Give any 1 hero a positive health token and a positive Chronicle token',
            '2 Chronicle points: give any 1 hero another positive health token and positive Chronicle token'
        ])
    })

    it('holds the 12 cards of Lagertha as on the owner photos (batch 38 on #89)', () => {
        const lagertha = heroFeats(CharacterName.Lagertha)
        expect(lagertha.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Restoration', 'Restoration II', 'Legendary Restoration'],
            ['Inquisition', 'Inquisition II', 'Legendary Inquisition'],
            ['Relief', 'Relief II', 'Legendary Relief'],
            ['Companionship', 'Companionship II', 'Legendary Companionship']
        ])
        const [restoration, inquisition, relief, companionship] = lagertha
        const ready = (cost: number) => `${cost} Chronicle points: ready 1 Companion again`
        const restSlots = [[Water], [Fire, Water]]
        expect(restoration).toEqual({
            I: {
                name: 'Restoration',
                type: 'Skill',
                slots: restSlots,
                values: { effects: ['Refresh', ready(3)] }
            },
            II: {
                name: 'Restoration II',
                type: 'Skill',
                slots: restSlots,
                values: { effects: ['Refresh', ready(2)] }
            },
            Legendary: {
                name: 'Legendary Restoration',
                type: 'Skill',
                slots: restSlots,
                values: {
                    effects: [
                        'Refresh',
                        ready(2),
                        'Or 5 Chronicle points: ready 2 Companions again'
                    ]
                }
            }
        })
        const inqSlots = [
            [Earth, Wind],
            [Earth, Wind]
        ]
        const used = (cards: number) => `Companion used this round: foretell ${cards} instead`
        expect(inquisition).toEqual({
            I: {
                name: 'Inquisition',
                type: 'Skill',
                slots: inqSlots,
                values: { effects: ['Foretell 1 Enemy Attack card', used(2)] }
            },
            II: {
                name: 'Inquisition II',
                type: 'Skill',
                slots: inqSlots,
                values: { effects: ['Foretell 1 Enemy Attack card', used(3)] }
            },
            Legendary: {
                name: 'Legendary Inquisition',
                type: 'Skill',
                slots: inqSlots,
                values: { effects: ['Foretell 2 Enemy Attack cards', used(4)] }
            }
        })
        const fast = (bonus: number) =>
            `Companion used this round: Fast, with ${bonus} extra damage`
        const reliefSlots = [[Wind], [Fire, Wind]]
        expect(relief).toEqual({
            I: {
                name: 'Relief',
                type: 'Attack',
                slots: reliefSlots,
                values: { damage: 3, effects: [fast(1)] }
            },
            II: {
                name: 'Relief II',
                type: 'Attack',
                slots: reliefSlots,
                values: { damage: 4, effects: [fast(1)] }
            },
            // The Legendary card prints other slots than Levels I and II, as on the card.
            Legendary: {
                name: 'Legendary Relief',
                type: 'Attack',
                slots: [[Wind], [Earth, Wind], [Earth, Wind]],
                values: { damage: 4, effects: [fast(3)] }
            }
        })
        const turn = (bonus: number) =>
            `Turn a Companion as used, with no effect: +${bonus} Chronicle points`
        const compSlots = [[Earth], [Earth, Wind]]
        expect(companionship).toEqual({
            I: {
                name: 'Companionship',
                type: 'Skill',
                slots: compSlots,
                values: { effects: ['Gain 1 Chronicle point', turn(3)] }
            },
            // The card photographed as "Companionship I" with these values is Level II.
            II: {
                name: 'Companionship II',
                type: 'Skill',
                slots: compSlots,
                values: { effects: ['Gain 2 Chronicle points', turn(4)] }
            },
            Legendary: {
                name: 'Legendary Companionship',
                type: 'Skill',
                slots: [[Earth], [Earth, Wind], [Earth, Wind]],
                values: { effects: ['Gain 3 Chronicle points', turn(4)] }
            }
        })
    })

    it('holds the 12 cards of Ymir as on the owner photos (batch 35 on #89)', () => {
        const ymir = heroFeats(CharacterName.Ymir)
        expect(ymir.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Natural Vitner', 'Natural Vitner II', 'Legendary Natural Vitner'],
            ['Hawk Sight', 'Hawk Sight II', 'Legendary Hawk Sight'],
            ['Feline Swiftness', 'Feline Swiftness II', 'Legendary Feline Swiftness'],
            ['Heighten Senses', 'Heighten Senses II', 'Legendary Heighten Senses']
        ])
        const [vitner, hawk, feline, senses] = ymir
        const heal = (health: number, cost: string) => [
            `Gain ${health} health`,
            `Pay ${cost}: remove 1 status token, whatever its side`
        ]
        const vitnerSlots = [[Water], [Wind]]
        expect(vitner).toEqual({
            I: {
                name: 'Natural Vitner',
                type: 'Skill',
                slots: vitnerSlots,
                values: { effects: heal(2, '2 Chronicle points') }
            },
            II: {
                name: 'Natural Vitner II',
                type: 'Skill',
                slots: vitnerSlots,
                values: { effects: heal(3, '1 Chronicle point') }
            },
            Legendary: {
                name: 'Legendary Natural Vitner',
                type: 'Skill',
                slots: vitnerSlots,
                values: { effects: heal(4, '1 Chronicle point') }
            }
        })
        const hawkSlots = [[Wind], [Earth, Wind]]
        const trigger = 'Gain 2 Chronicle points per card that shows an ability trigger'
        expect(hawk).toEqual({
            I: {
                name: 'Hawk Sight',
                type: 'Skill',
                slots: hawkSlots,
                values: {
                    effects: [
                        'Foretell 1 Enemy Attack card',
                        'Gain 2 Chronicle points if it shows an ability trigger'
                    ]
                }
            },
            II: {
                name: 'Hawk Sight II',
                type: 'Skill',
                slots: hawkSlots,
                values: { effects: ['Foretell 2 Enemy Attack cards', trigger] }
            },
            Legendary: {
                name: 'Legendary Hawk Sight',
                type: 'Skill',
                slots: hawkSlots,
                values: { effects: ['Foretell 3 Enemy Attack cards', trigger] }
            }
        })
        const fast = '2 Chronicle points: Fast, only while you have no status token'
        const swiftSlots = [[Fire], [Water]]
        expect(feline).toEqual({
            I: {
                name: 'Feline Swiftness',
                type: 'Attack',
                slots: swiftSlots,
                values: { damage: 4, effects: [fast] }
            },
            II: {
                name: 'Feline Swiftness II',
                type: 'Attack',
                slots: swiftSlots,
                values: { damage: 5, effects: [fast] }
            },
            Legendary: {
                name: 'Legendary Feline Swiftness',
                type: 'Attack',
                slots: swiftSlots,
                values: { damage: 7, effects: [fast] }
            }
        })
        const empty = '1 Chronicle point per free slot on your status track'
        const sensesSlots = [[Water], [Water, Wind]]
        expect(senses).toEqual({
            I: {
                name: 'Heighten Senses',
                type: 'Skill',
                slots: sensesSlots,
                values: { effects: [empty] }
            },
            II: {
                name: 'Heighten Senses II',
                type: 'Skill',
                slots: sensesSlots,
                values: { effects: [empty, 'No status token: +1 Chronicle point'] }
            },
            Legendary: {
                name: 'Legendary Heighten Senses',
                type: 'Skill',
                slots: sensesSlots,
                values: { effects: [empty, 'No status token: +3 Chronicle points'] }
            }
        })
    })

    it('holds the 12 cards of Nanna as on the owner photos (batch 45 on #89)', () => {
        const nanna = heroFeats(CharacterName.Nanna)
        expect(nanna.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Burden', 'Burden II', 'Legendary Burden'],
            ['Thirst Strike', 'Thirst Strike II', 'Legendary Thirst Strike'],
            ['Teeming', 'Teeming II', 'Legendary Teeming'],
            ['Close Strike', 'Close Strike II', 'Legendary Close Strike']
        ])
        const [burden, thirst, teeming, close] = nanna
        const burdenSlots = [
            [Earth, Water],
            [Earth, Water]
        ]
        const bonus = (damage: number) => `Costs 1 health: Attacks +${damage} damage`
        expect(burden).toEqual({
            I: {
                name: 'Burden',
                type: 'Skill',
                slots: burdenSlots,
                values: { effects: [bonus(1)] }
            },
            II: {
                name: 'Burden II',
                type: 'Skill',
                slots: burdenSlots,
                values: { effects: [bonus(2)] }
            },
            Legendary: {
                name: 'Legendary Burden',
                type: 'Skill',
                slots: [
                    [Earth, Water],
                    [Earth, Water],
                    [Earth, Water]
                ],
                values: { effects: [bonus(3)] }
            }
        })
        const thirstSlots = [
            [Fire, Wind],
            [Fire, Wind]
        ]
        const extra = (damage: number) =>
            `Pay 1 Chronicle point: +${damage} damage after a health loss this round`
        expect(thirst).toEqual({
            I: {
                name: 'Thirst Strike',
                type: 'Attack',
                slots: thirstSlots,
                values: { damage: 3, effects: [extra(3)] }
            },
            II: {
                name: 'Thirst Strike II',
                type: 'Attack',
                slots: thirstSlots,
                values: { damage: 4, effects: [extra(4)] }
            },
            Legendary: {
                name: 'Legendary Thirst Strike',
                type: 'Attack',
                slots: [
                    [Fire, Wind],
                    [Fire, Wind],
                    [Fire, Wind]
                ],
                values: { damage: 5, effects: [extra(5)] }
            }
        })
        const teemSlots = [[Water], [Water, Wind]]
        expect(teeming).toEqual({
            I: {
                name: 'Teeming',
                type: 'Skill',
                slots: teemSlots,
                values: {
                    effects: [
                        'Gain 1 Chronicle point',
                        'Gain 1 positive attack token and 1 negative health token'
                    ]
                }
            },
            II: {
                name: 'Teeming II',
                type: 'Skill',
                slots: teemSlots,
                values: {
                    effects: [
                        'Gain 2 Chronicle points',
                        'Gain 1 positive attack token and 1 negative health token'
                    ]
                }
            },
            // Legendary Teeming keeps its 2 slots.
            Legendary: {
                name: 'Legendary Teeming',
                type: 'Skill',
                slots: teemSlots,
                values: {
                    effects: [
                        'Gain 2 Chronicle points',
                        'Gain 2 positive attack tokens and 1 negative health token'
                    ]
                }
            }
        })
        const swap =
            'Pay 1 Chronicle point: trade 1 negative status token for 1 positive health token'
        const closeSlots = [[Wind], [Fire, Wind]]
        expect(close).toEqual({
            I: {
                name: 'Close Strike',
                type: 'Attack',
                slots: closeSlots,
                values: { damage: 2, effects: [swap] }
            },
            II: {
                name: 'Close Strike II',
                type: 'Attack',
                slots: closeSlots,
                values: { damage: 3, effects: [swap] }
            },
            Legendary: {
                name: 'Legendary Close Strike',
                type: 'Attack',
                slots: closeSlots,
                values: { damage: 4, effects: [swap] }
            }
        })
    })

    it('holds the 12 cards of Einar as on the owner photos (batch 42 on #89)', () => {
        const einar = heroFeats(CharacterName.Einar)
        expect(einar.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Opportunity Hit', 'Opportunity Hit II', 'Legendary Opportunity Hit'],
            ['Weak Spot', 'Weak Spot II', 'Legendary Weak Spot'],
            ['Reflection', 'Reflection II', 'Legendary Reflection'],
            ['Strategic Block', 'Strategic Block II', 'Legendary Strategic Block']
        ])
        const [hit, weak, reflection, block] = einar
        const trigger = (damage: number) => `Enemy ability used: that enemy takes ${damage} damage`
        const hitSlots = [[Water], [Earth, Water]]
        expect(hit).toEqual({
            I: {
                name: 'Opportunity Hit',
                type: 'Skill',
                slots: hitSlots,
                values: { effects: ['Gain 1 Chronicle point', trigger(2)] }
            },
            // Level II keeps the damage of Level I: only the Chronicle points grow.
            II: {
                name: 'Opportunity Hit II',
                type: 'Skill',
                slots: hitSlots,
                values: { effects: ['Gain 2 Chronicle points', trigger(2)] }
            },
            Legendary: {
                name: 'Legendary Opportunity Hit',
                type: 'Skill',
                slots: [[Water], [Earth, Water], [Earth, Water]],
                values: { effects: ['Gain 2 Chronicle points', trigger(3)] }
            }
        })
        const defeat =
            'Or pay 2 Chronicle points to defeat an enemy that is not a Boss and has lost any health'
        const weakSlots = [
            [Earth, Fire],
            [Earth, Fire]
        ]
        expect(weak).toEqual({
            I: {
                name: 'Weak Spot',
                type: 'Attack',
                slots: weakSlots,
                values: { damage: 3, effects: [defeat] }
            },
            II: {
                name: 'Weak Spot II',
                type: 'Attack',
                slots: weakSlots,
                values: { damage: 4, effects: [defeat] }
            },
            Legendary: {
                name: 'Legendary Weak Spot',
                type: 'Attack',
                slots: weakSlots,
                values: { damage: 5, effects: [defeat] }
            }
        })
        const back = (who: string, damage: number) =>
            `Each attack on ${who} hurts the attacker for ${damage}`
        const reflSlots = [[Water], [Water, Wind]]
        expect(reflection).toEqual({
            I: {
                name: 'Reflection',
                type: 'Skill',
                slots: reflSlots,
                values: { effects: [back('this hero', 1)] }
            },
            II: {
                name: 'Reflection II',
                type: 'Skill',
                slots: reflSlots,
                values: { effects: [back('this hero', 2)] }
            },
            // The photo titled "Legendary Opportunity Hit" with these values is this card.
            Legendary: {
                name: 'Legendary Reflection',
                type: 'Skill',
                slots: [[Water], [Water, Wind], [Water, Wind]],
                values: { effects: [back('any hero', 2)] }
            }
        })
        const paid = 'Spend 1 Chronicle point for 1 positive attack token'
        expect(block).toEqual({
            I: {
                name: 'Strategic Block',
                type: 'Block',
                slots: [[Earth], [Wind]],
                values: { block: 2, effects: [paid] }
            },
            II: {
                name: 'Strategic Block II',
                type: 'Block',
                slots: [[Earth], [Wind]],
                values: { block: 3, effects: [paid] }
            },
            Legendary: {
                name: 'Legendary Strategic Block',
                type: 'Block',
                slots: [[Earth], [Wind]],
                values: { block: 4, effects: [paid] }
            }
        })
    })

    it('holds the 12 cards of Hjordis as on the owner photos (batch 44 on #89)', () => {
        const hjordis = heroFeats(CharacterName.Hjordis)
        expect(hjordis.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Wild Senses', 'Wild Senses II', 'Legendary Wild Senses'],
            ['Wild Hit', 'Wild Hit II', 'Legendary Wild Hit'],
            ['Razor Strike', 'Razor Strike II', 'Legendary Razor Strike'],
            ['Analytical Block', 'Analytical Block II', 'Legendary Analytical Block']
        ])
        const [senses, hit, razor, block] = hjordis
        const foretell = (cards: number) =>
            `Foretell ${cards} Enemy Attack card${cards === 1 ? '' : 's'}`
        const healed = (health: number) => `Ability trigger shown: gain ${health} health`
        const sensesSlots = [[Water], [Earth, Water]]
        expect(senses).toEqual({
            I: {
                name: 'Wild Senses',
                type: 'Skill',
                slots: sensesSlots,
                values: { effects: [foretell(1), healed(1)] }
            },
            II: {
                name: 'Wild Senses II',
                type: 'Skill',
                slots: sensesSlots,
                values: { effects: [foretell(1), healed(2)] }
            },
            // Read as printed (finding 1 of batch 44): 2 cards foretold, 2 health at a trigger.
            Legendary: {
                name: 'Legendary Wild Senses',
                type: 'Skill',
                slots: sensesSlots,
                values: { effects: [foretell(2), healed(2)] }
            }
        })
        const struck = (damage: number) => `Ability trigger shown: ${damage} damage to any enemy`
        const hitSlots = [[Water], [Earth, Water]]
        expect(hit).toEqual({
            I: {
                name: 'Wild Hit',
                type: 'Skill',
                slots: hitSlots,
                values: { effects: [foretell(1), struck(3)] }
            },
            II: {
                name: 'Wild Hit II',
                type: 'Skill',
                slots: hitSlots,
                values: { effects: [foretell(1), struck(4)] }
            },
            Legendary: {
                name: 'Legendary Wild Hit',
                type: 'Skill',
                slots: [[Water], [Earth, Water], [Earth, Water]],
                values: { effects: [foretell(1), struck(6)] }
            }
        })
        const razorSlots = [[Fire], [Earth, Fire]]
        expect(razor).toEqual({
            I: {
                name: 'Razor Strike',
                type: 'Attack',
                slots: razorSlots,
                values: { damage: 3, effects: ['Gain 1 Chronicle point'] }
            },
            II: {
                name: 'Razor Strike II',
                type: 'Attack',
                slots: razorSlots,
                values: { damage: 4, effects: ['Gain 1 Chronicle point'] }
            },
            Legendary: {
                name: 'Legendary Razor Strike',
                type: 'Attack',
                slots: [[Fire], [Earth, Fire], [Earth, Fire]],
                values: { damage: 5, effects: ['Gain 2 Chronicle points'] }
            }
        })
        const blockSlots = [
            [Fire, Wind],
            [Fire, Wind]
        ]
        const paid = (cards: number) =>
            `1 Chronicle point: foretell ${cards} Enemy Attack card${cards === 1 ? '' : 's'}`
        expect(block).toEqual({
            I: {
                name: 'Analytical Block',
                type: 'Block',
                slots: blockSlots,
                values: { block: 2, effects: [paid(1)] }
            },
            II: {
                name: 'Analytical Block II',
                type: 'Block',
                slots: blockSlots,
                values: { block: 3, effects: [paid(1)] }
            },
            // The block stays at 3: only the foretell grows.
            Legendary: {
                name: 'Legendary Analytical Block',
                type: 'Block',
                slots: blockSlots,
                values: { block: 3, effects: [paid(2)] }
            }
        })
    })

    it('holds the 12 cards of Sigge as on the owner photos (batch 48 on #89)', () => {
        const sigge = heroFeats(CharacterName.Sigge)
        expect(sigge.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Selection', 'Selection II', 'Legendary Selection'],
            ['Hexes Wall', 'Hexes Wall II', 'Legendary Hexes Wall'],
            ['Dark Light', 'Dark Light II', 'Legendary Dark Light'],
            ['Dark Power', 'Dark Power II', 'Legendary Dark Power']
        ])
        const [selection, wall, light, power] = sigge
        const forecast = (count: number) => `2 Chronicle points: forecast ${count} Hexes first`
        const selectionSlots = [
            [Fire, Water],
            [Fire, Water]
        ]
        expect(selection).toEqual({
            I: {
                name: 'Selection',
                type: 'Skill',
                slots: selectionSlots,
                values: { effects: ['Cast 1 Hex', forecast(2)] }
            },
            II: {
                name: 'Selection II',
                type: 'Skill',
                slots: selectionSlots,
                values: { effects: ['Cast 1 Hex', forecast(3)] }
            },
            Legendary: {
                name: 'Legendary Selection',
                type: 'Skill',
                slots: selectionSlots,
                values: { effects: ['Cast 2 Hexes', forecast(3)] }
            }
        })
        const wallSlots = [[Earth], [Earth, Wind]]
        const bonus = (block: number) => `With 2 or more Hexes on the Hexes card: +${block} block`
        expect(wall).toEqual({
            I: {
                name: 'Hexes Wall',
                type: 'Block',
                slots: wallSlots,
                values: { block: 2, effects: [bonus(1)] }
            },
            II: {
                name: 'Hexes Wall II',
                type: 'Block',
                slots: wallSlots,
                values: { block: 3, effects: [bonus(2)] }
            },
            Legendary: {
                name: 'Legendary Hexes Wall',
                type: 'Block',
                slots: [[Earth], [Earth, Wind], [Earth, Wind]],
                values: { block: 4, effects: [bonus(3)] }
            }
        })
        const lightSlots = [[Water], [Water, Wind]]
        expect(light).toEqual({
            I: {
                name: 'Dark Light',
                type: 'Skill',
                slots: lightSlots,
                values: {
                    effects: ['Strengthen 1 Hex', '2 Chronicle points: strengthen 1 more Hex']
                }
            },
            II: {
                name: 'Dark Light II',
                type: 'Skill',
                slots: lightSlots,
                values: {
                    effects: ['Strengthen 1 Hex', '1 Chronicle point: strengthen 1 more Hex']
                }
            },
            Legendary: {
                name: 'Legendary Dark Light',
                type: 'Skill',
                slots: [[Water], [Water, Wind], [Water, Wind]],
                values: {
                    effects: ['Strengthen 1 Hex', '2 Chronicle points: strengthen every Hex']
                }
            }
        })
        const powerSlots = [[Water], [Earth, Water]]
        const condition = (points: number) =>
            `With 2 or more Hexes on the Hexes card: +${points} Chronicle point${points === 1 ? '' : 's'}`
        expect(power).toEqual({
            I: {
                name: 'Dark Power',
                type: 'Skill',
                slots: powerSlots,
                values: { effects: ['Gain 1 Chronicle point', condition(1)] }
            },
            II: {
                name: 'Dark Power II',
                type: 'Skill',
                slots: powerSlots,
                values: { effects: ['Gain 1 Chronicle point', condition(2)] }
            },
            Legendary: {
                name: 'Legendary Dark Power',
                type: 'Skill',
                slots: powerSlots,
                values: { effects: ['Gain 2 Chronicle points', condition(2)] }
            }
        })
    })

    it('holds the 12 cards of Ulf as on the owner photos (batch 46 on #89)', () => {
        const ulf = heroFeats(CharacterName.Ulf)
        expect(ulf.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Supply', 'Supply II', 'Legendary Supply'],
            ['Combined Speed', 'Combined Speed II', 'Legendary Combined Speed'],
            ['Synchronized Swap', 'Synchronized Swap II', 'Legendary Synchronized Swap'],
            ['Leadership', 'Leadership II', 'Legendary Leadership']
        ])
        const [supply, speed, swap, leadership] = ulf
        const choose = (refresh: number, exhaust: number) => [
            `+${refresh} Chronicle point${refresh === 1 ? '' : 's'} and a guard refreshed`,
            `Or exhaust a guard: +${exhaust} Chronicle point${exhaust === 1 ? '' : 's'}`
        ]
        const supplySlots = [
            [Earth, Wind],
            [Earth, Wind]
        ]
        expect(supply).toEqual({
            I: {
                name: 'Supply',
                type: 'Skill',
                slots: supplySlots,
                values: { effects: choose(1, 1) }
            },
            II: {
                name: 'Supply II',
                type: 'Skill',
                slots: supplySlots,
                values: { effects: choose(2, 1) }
            },
            Legendary: {
                name: 'Legendary Supply',
                type: 'Skill',
                slots: supplySlots,
                values: { effects: choose(3, 2) }
            }
        })
        const fast = 'Exhaust a guard: this attack is Fast'
        const speedSlots = [[Fire], [Fire, Wind]]
        expect(speed).toEqual({
            I: {
                name: 'Combined Speed',
                type: 'Attack',
                slots: speedSlots,
                values: { damage: 3, effects: [fast] }
            },
            II: {
                name: 'Combined Speed II',
                type: 'Attack',
                slots: speedSlots,
                values: { damage: 4, effects: [fast] }
            },
            Legendary: {
                name: 'Legendary Combined Speed',
                type: 'Attack',
                slots: [[Fire], [Fire, Wind], [Fire, Wind]],
                values: { damage: 5, effects: [fast] }
            }
        })
        const token = 'Pay 1 Chronicle point and exhaust a guard: 1 positive attack token'
        const swapSlots = [[Earth], [Earth, Wind]]
        expect(swap).toEqual({
            I: {
                name: 'Synchronized Swap',
                type: 'Block',
                slots: swapSlots,
                values: { block: 2, effects: [token] }
            },
            II: {
                name: 'Synchronized Swap II',
                type: 'Block',
                slots: swapSlots,
                values: { block: 3, effects: [token] }
            },
            Legendary: {
                name: 'Legendary Synchronized Swap',
                type: 'Block',
                slots: swapSlots,
                values: {
                    block: 4,
                    effects: [
                        token,
                        'Or pay 2 Chronicle points and exhaust both guards: 2 positive attack tokens'
                    ]
                }
            }
        })
        const gain = 'Gain 1 positive Chronicle token'
        const revive = 'Pay 1 Chronicle point: a fallen guard comes back'
        const leadSlots = [
            [Fire, Water],
            [Fire, Water]
        ]
        expect(leadership).toEqual({
            I: {
                name: 'Leadership',
                type: 'Skill',
                slots: leadSlots,
                values: { effects: [gain, revive, 'Pay 1 Chronicle point: a guard is refreshed'] }
            },
            II: {
                name: 'Leadership II',
                type: 'Skill',
                slots: leadSlots,
                values: {
                    effects: [
                        `${gain} and refresh a guard (pay 1 Chronicle point more to refresh both)`,
                        revive
                    ]
                }
            },
            Legendary: {
                name: 'Legendary Leadership',
                type: 'Skill',
                slots: leadSlots,
                values: { effects: [`${gain} and refresh both guards`, revive] }
            }
        })
    })

    it('holds the 12 cards of Didre as on the owner photos (batch 37 on #89)', () => {
        const didre = heroFeats(CharacterName.Didre)
        expect(didre.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Blunt Strike', 'Blunt Strike II', 'Legendary Blunt Strike'],
            ['Honor', 'Honor II', 'Legendary Honor'],
            ['Embattle', 'Embattle II', 'Legendary Embattle'],
            ['Chain Hit', 'Chain Hit II', 'Legendary Chain Hit']
        ])
        const [blunt, honor, embattle, chain] = didre
        const double = '2 Chronicle points: extra damage counts twice'
        const bluntSlots = [[Wind], [Earth]]
        expect(blunt).toEqual({
            I: {
                name: 'Blunt Strike',
                type: 'Attack',
                slots: bluntSlots,
                values: { damage: 3, effects: [double] }
            },
            II: {
                name: 'Blunt Strike II',
                type: 'Attack',
                slots: bluntSlots,
                values: { damage: 4, effects: [double] }
            },
            Legendary: {
                name: 'Legendary Blunt Strike',
                type: 'Attack',
                slots: [[Wind], [Earth], [Earth, Wind]],
                values: { damage: 5, effects: [double] }
            }
        })
        const honorSlots = [
            [Earth, Fire],
            [Earth, Fire]
        ]
        expect(honor).toEqual({
            I: {
                name: 'Honor',
                type: 'Skill',
                slots: honorSlots,
                values: { effects: ['Pick one: 2 more damage, or 2 more block'] }
            },
            II: {
                name: 'Honor II',
                type: 'Skill',
                slots: honorSlots,
                values: { effects: ['Pick one: 3 more damage, or 3 more block'] }
            },
            Legendary: {
                name: 'Legendary Honor',
                type: 'Skill',
                slots: honorSlots,
                values: { effects: ['Both: 3 more damage and 3 more block'] }
            }
        })
        const token = 'Or gain 1 positive attack token instead of the damage'
        const embattleSlots = [[Water], [Earth, Water]]
        expect(embattle).toEqual({
            I: {
                name: 'Embattle',
                type: 'Attack',
                slots: embattleSlots,
                values: { damage: 3, effects: [token] }
            },
            II: {
                name: 'Embattle II',
                type: 'Attack',
                slots: embattleSlots,
                values: { damage: 4, effects: [token] }
            },
            Legendary: {
                name: 'Legendary Embattle',
                type: 'Attack',
                slots: embattleSlots,
                values: { damage: 4, effects: [token] }
            }
        })
        const chainSlots = [[Wind], [Earth]]
        expect(chain).toEqual({
            I: {
                name: 'Chain Hit',
                type: 'Block',
                slots: chainSlots,
                values: { block: 2, effects: ["The hero's following Attack gets 2 more damage"] }
            },
            II: {
                name: 'Chain Hit II',
                type: 'Block',
                slots: chainSlots,
                values: { block: 3, effects: ["The hero's following Attack gets 3 more damage"] }
            },
            Legendary: {
                name: 'Legendary Chain Hit',
                type: 'Block',
                slots: [[Wind], [Earth], [Earth, Wind]],
                values: { block: 4, effects: ["The hero's following Attack gets 3 more damage"] }
            }
        })
    })

    it('holds the 12 cards of Valvoja as on the owner photos (batch 27 on #89)', () => {
        const valvoja = heroFeats(CharacterName.Valvoja)
        expect(valvoja.map((feat) => [feat.I.name, feat.II.name, feat.Legendary.name])).toEqual([
            ['Nature Charge', 'Nature Charge II', 'Legendary Nature Charge'],
            ['Mire', 'Mire II', 'Legendary Mire'],
            ['Foresee', 'Foresee II', 'Legendary Foresee'],
            ['Mold Strike', 'Mold Strike II', 'Legendary Mold Strike']
        ])
        const [charge, mire, foresee, mold] = valvoja
        const bonus = (runes: number, n: number) =>
            `With ${runes} Earth runes or more placed: +${n} Chronicle point${n === 1 ? '' : 's'}`
        const chargeSlots = [[Earth], [Earth, Water]]
        expect(charge).toEqual({
            I: {
                name: 'Nature Charge',
                type: 'Skill',
                slots: chargeSlots,
                values: { effects: ['Gain 1 Chronicle point', bonus(3, 1)] }
            },
            II: {
                name: 'Nature Charge II',
                type: 'Skill',
                slots: chargeSlots,
                values: { effects: ['Gain 2 Chronicle points', bonus(3, 1)] }
            },
            Legendary: {
                name: 'Legendary Nature Charge',
                type: 'Skill',
                slots: [[Earth], [Earth, Water], [Earth, Water]],
                values: { effects: ['Gain 4 Chronicle points', bonus(4, 2)] }
            }
        })
        const mireSlots = [
            [Earth, Wind],
            [Earth, Wind]
        ]
        const paid = (n: number) =>
            `1 Chronicle point: Instant, foretell ${n} Enemy Attack card${n === 1 ? '' : 's'}`
        expect(mire).toEqual({
            I: {
                name: 'Mire',
                type: 'Block',
                slots: mireSlots,
                values: { block: 2, effects: [paid(1)] }
            },
            II: {
                name: 'Mire II',
                type: 'Block',
                slots: mireSlots,
                values: { block: 3, effects: [paid(1)] }
            },
            Legendary: {
                name: 'Legendary Mire',
                type: 'Block',
                slots: mireSlots,
                values: { block: 3, effects: [paid(2)] }
            }
        })
        const draw = (n: number, place: string) =>
            `Each hero can draw ${n} runes, place ${place}, discard the others`
        const foreseeSlots = [[Water], [Earth, Water]]
        expect(foresee).toEqual({
            I: {
                name: 'Foresee',
                type: 'Skill',
                slots: foreseeSlots,
                values: { effects: ['Instant', draw(3, '1')] }
            },
            II: {
                name: 'Foresee II',
                type: 'Skill',
                slots: foreseeSlots,
                values: { effects: ['Instant', draw(4, '1')] }
            },
            Legendary: {
                name: 'Legendary Foresee',
                type: 'Skill',
                slots: foreseeSlots,
                values: { effects: ['Instant', draw(4, 'any of them')] }
            }
        })
        const loss = 'With no Earth rune on this card: lose 1 health'
        const moldSlots = [
            [Earth, Wind],
            [Earth, Water]
        ]
        expect(mold).toEqual({
            I: {
                name: 'Mold Strike',
                type: 'Attack',
                slots: moldSlots,
                values: { damage: 4, effects: [loss] }
            },
            II: {
                name: 'Mold Strike II',
                type: 'Attack',
                slots: moldSlots,
                values: { damage: 5, effects: [loss] }
            },
            Legendary: {
                name: 'Legendary Mold Strike',
                type: 'Attack',
                slots: [...moldSlots, [Earth, Fire]],
                values: { damage: 6, effects: [loss] }
            }
        })
    })
})
