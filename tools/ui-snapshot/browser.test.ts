import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { removeStaleProfiles } from './browser.ts'
import { STALE_PROFILE_MS } from './options.ts'

describe('removeStaleProfiles', () => {
    let folder: string
    beforeEach(() => {
        folder = mkdtempSync(join(tmpdir(), 'tlc-sweep-test-'))
    })
    afterEach(() => {
        rmSync(folder, { recursive: true, force: true })
    })

    const age = (name: string, seconds: number) => {
        utimesSync(join(folder, name), seconds, seconds)
    }

    it('removes only the old profile folders of the tool', () => {
        const now = Date.now()
        const old = (now - STALE_PROFILE_MS) / 1000 - 60
        mkdirSync(join(folder, 'tlc-snapshot-oldAAA'))
        writeFileSync(join(folder, 'tlc-snapshot-oldAAA', 'Local State'), '{}')
        age('tlc-snapshot-oldAAA', old)
        mkdirSync(join(folder, 'tlc-snapshot-youngB'))
        mkdirSync(join(folder, 'other-folder'))
        age('other-folder', old)
        writeFileSync(join(folder, 'tlc-snapshot-fileCC'), 'not a folder')
        age('tlc-snapshot-fileCC', old)

        removeStaleProfiles(folder, now)

        expect(readdirSync(folder).sort()).toEqual([
            'other-folder',
            'tlc-snapshot-fileCC',
            'tlc-snapshot-youngB'
        ])
    })

    it('does nothing when the folder does not exist', () => {
        expect(() => {
            removeStaleProfiles(join(folder, 'missing'))
        }).not.toThrow()
    })
})
