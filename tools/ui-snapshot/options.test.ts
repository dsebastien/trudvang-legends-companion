import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import {
    chromeCandidates,
    chromeFlags,
    findChromeIn,
    parseOptions,
    shotFileName,
    STALE_PROFILE_MS,
    staleProfiles,
    startScript
} from './options.ts'

const context = { repoRoot: '/work/tlc', tmpDir: '/tmp' }
const parse = (...argv: string[]) => parseOptions(argv, context)

describe('parseOptions', () => {
    it('captures the full page at 390 and 1440 into a temp folder by default', () => {
        expect(parse()).toEqual({
            kind: 'snapshot',
            scenario: null,
            route: null,
            region: null,
            selector: null,
            widths: [390, 1440],
            scale: 1,
            out: join('/tmp', 'trudvang-snapshots'),
            url: null,
            clicks: [],
            targets: null,
            text: null
        })
    })

    it('takes the smallest font size of text to report', () => {
        expect(parse('--text', '11')).toMatchObject({ text: 11 })
        expect(parse('--text=12.5')).toMatchObject({ text: 12.5 })
    })

    it('takes the smallest size of a tap target to report', () => {
        expect(parse('--targets', '44')).toMatchObject({ targets: 44 })
        expect(parse('--targets=48')).toMatchObject({ targets: 48 })
    })

    it('keeps each control to click before the capture, in order', () => {
        expect(
            parse('--click', 'Attack it: Draugr 1', '--click=Crush', '--scenario', 'combat-full')
        ).toMatchObject({ clicks: ['Attack it: Draugr 1', 'Crush'] })
    })

    it('reads a scenario, a region, widths, a scale and a folder', () => {
        expect(
            parse(
                '--scenario',
                'combat-full',
                '--region',
                'Combat planning',
                '--widths',
                '390, 1024',
                '--scale=2',
                '--out',
                '/shots/x'
            )
        ).toMatchObject({
            scenario: 'combat-full',
            region: 'Combat planning',
            widths: [390, 1024],
            scale: 2,
            out: '/shots/x'
        })
    })

    it('takes the URL of a running app and ends it with a slash', () => {
        expect(parse('--url', 'http://localhost:5173/trudvang-legends-companion')).toMatchObject({
            url: 'http://localhost:5173/trudvang-legends-companion/'
        })
    })

    it('takes a route that starts with a slash', () => {
        expect(parse('--route', 'c/abc/manage')).toMatchObject({ route: '/c/abc/manage' })
    })

    it('lists the scenarios or shows the help', () => {
        expect(parse('--list')).toEqual({ kind: 'list' })
        expect(parse('--help')).toEqual({ kind: 'help' })
    })

    it.each([
        [['--widths', '390,abc'], /width/],
        [['--widths', '0'], /width/],
        [['--scale', '5'], /scale/],
        [['--targets', '0'], /target size/],
        [['--targets', '4.5'], /target size/],
        [['--text', '0'], /font size/],
        [['--text', 'big'], /font size/],
        [['--region', 'Notes', '--selector', '.notes'], /either a --region or a --selector/],
        [['--out', '/work/tlc/shots'], /outside the repository/],
        [['--out', '/work/tlc'], /outside the repository/],
        [['--scenario'], /--scenario needs a value/],
        [['--color', 'red'], /Unknown option --color/],
        [['combat-full'], /Unknown option combat-full/]
    ])('rejects %j', (argv, message) => {
        expect(() => parse(...argv)).toThrow(message)
    })

    it('accepts a folder whose name only starts like the repository', () => {
        expect(parse('--out', '/work/tlc-shots')).toMatchObject({ out: '/work/tlc-shots' })
    })
})

describe('shotFileName', () => {
    it('names a shot after the scenario, the region and the width', () => {
        expect(shotFileName('combat-full', 'Combat planning', 390)).toBe(
            'combat-full-combat-planning-390.png'
        )
    })

    it('adds the controls clicked before the capture', () => {
        expect(shotFileName('combat-full', 'Enemies', 390, ['Attack it: Draugr 1', 'Crush'])).toBe(
            'combat-full-enemies-attack-it-draugr-1-crush-390.png'
        )
    })

    it('names a full page shot "page", and a shot with no scenario "app"', () => {
        expect(shotFileName(null, null, 1440)).toBe('app-page-1440.png')
    })

    it('puts the route in the name, so a --route shot keeps its own name', () => {
        expect(shotFileName(null, null, 390, [], '/new')).toBe('route-new-page-390.png')
        expect(shotFileName('two-heroes', 'Heroes', 390, [], '/c/abc-1/manage')).toBe(
            'two-heroes-route-c-abc-1-manage-heroes-390.png'
        )
        expect(shotFileName(null, null, 390, [], '/')).toBe('route-home-page-390.png')
    })

    it('keeps the scenario name when there is no --route', () => {
        expect(shotFileName('two-heroes', null, 390, [], null)).toBe('two-heroes-page-390.png')
    })

    it('keeps only letters and digits of a CSS selector', () => {
        expect(shotFileName('level-up', '.feat-list > li', 390)).toBe(
            'level-up-feat-list-li-390.png'
        )
    })
})

describe('chromeCandidates', () => {
    it('looks for Chrome, then Edge, in the program folders on Windows', () => {
        const list = chromeCandidates('win32', {
            'PROGRAMFILES': 'C:\\Program Files',
            'PROGRAMFILES(X86)': 'C:\\Program Files (x86)',
            'LOCALAPPDATA': 'C:\\Users\\me\\AppData\\Local'
        })
        expect(list[0]).toBe('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')
        expect(list).toContain(
            'C:\\Users\\me\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'
        )
        expect(list).toContain('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe')
        expect(list.findIndex((path) => path.includes('msedge'))).toBeGreaterThan(
            list.findIndex((path) => path.includes('chrome.exe'))
        )
    })

    it('looks in /Applications, then in ~/Applications, on macOS', () => {
        const list = chromeCandidates('darwin', { HOME: '/Users/me' })
        expect(list[0]).toBe('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
        expect(list).toContain(
            '/Users/me/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
        )
    })

    it('looks for the usual commands on the PATH on Linux', () => {
        expect(chromeCandidates('linux', { PATH: '/usr/bin:/snap/bin' })).toEqual(
            expect.arrayContaining([
                '/usr/bin/google-chrome',
                '/snap/bin/chromium',
                '/usr/bin/microsoft-edge-stable'
            ])
        )
    })
})

describe('findChromeIn', () => {
    const files =
        (...paths: string[]) =>
        (path: string) =>
            paths.includes(path)

    it('takes CHROME_PATH when it is a file', () => {
        expect(findChromeIn('linux', { CHROME_PATH: '/opt/chrome' }, files('/opt/chrome'))).toBe(
            '/opt/chrome'
        )
    })

    it('stops when CHROME_PATH is not a file, with no fallback', () => {
        expect(() =>
            findChromeIn(
                'linux',
                { CHROME_PATH: '/opt/nothing', PATH: '/usr/bin' },
                files('/usr/bin/google-chrome')
            )
        ).toThrow('CHROME_PATH is not a file: /opt/nothing')
    })

    it('takes the first candidate that is a file', () => {
        expect(
            findChromeIn(
                'linux',
                { PATH: '/usr/bin' },
                files('/usr/bin/chromium', '/usr/bin/microsoft-edge')
            )
        ).toBe('/usr/bin/chromium')
    })

    it('says how to set the browser when none is found', () => {
        expect(() => findChromeIn('linux', { PATH: '/usr/bin' }, files())).toThrow(
            /Chrome or Edge not found.*CHROME_PATH/
        )
    })
})

describe('chromeFlags', () => {
    it('splits CHROME_FLAGS on spaces', () => {
        expect(chromeFlags(' --no-sandbox   --lang=fr ')).toEqual(['--no-sandbox', '--lang=fr'])
    })

    it('gives no flag when CHROME_FLAGS is empty or not set', () => {
        expect(chromeFlags(undefined)).toEqual([])
        expect(chromeFlags('  ')).toEqual([])
    })
})

describe('startScript', () => {
    const run = (origin: string, stored: Record<string, string>, openFlags: string[] = []) => {
        const store = new Map(Object.entries(stored))
        const localStorage = {
            clear: () => {
                store.clear()
            },
            setItem: (key: string, value: string) => store.set(key, value)
        }
        const source = startScript('http://localhost:5173', 'campaign-key', { a: 1 }, openFlags)
        runInNewContext(source, { location: { origin }, localStorage })
        return store
    }

    it('clears the device flags and writes the campaign on the origin of the app', () => {
        const store = run('http://localhost:5173', { 'app:feats-open': 'true' })
        expect([...store.keys()]).toEqual(['campaign-key'])
        expect(store.get('campaign-key')).toBe('{"a":1}')
    })

    it('sets the flags of the panels a scenario shows open, after the clear', () => {
        const store = run('http://localhost:5173', { 'app:other': 'true' }, ['app:deck-open'])
        expect([...store.keys()]).toEqual(['campaign-key', 'app:deck-open'])
        expect(store.get('app:deck-open')).toBe('true')
    })

    it('leaves the local storage of another origin alone', () => {
        const store = run('https://example.com', { 'app:feats-open': 'true' })
        expect([...store.keys()]).toEqual(['app:feats-open'])
    })
})

describe('staleProfiles', () => {
    const now = 10 * STALE_PROFILE_MS

    it('picks the profiles of the tool that changed more than one hour ago', () => {
        const folders = [
            { name: 'tlc-snapshot-oldAAA', modifiedMs: now - STALE_PROFILE_MS - 1 },
            { name: 'tlc-snapshot-runnin', modifiedMs: now - 60_000 },
            { name: 'tlc-snapshot-edgeBB', modifiedMs: now - STALE_PROFILE_MS }
        ]
        expect(staleProfiles(folders, now)).toEqual(['tlc-snapshot-oldAAA'])
    })

    it('leaves the folders of other tools, however old', () => {
        const folders = [
            { name: 'trudvang-snapshots', modifiedMs: 0 },
            { name: 'puppeteer_dev_profile-x', modifiedMs: 0 },
            { name: 'my-tlc-snapshot-x', modifiedMs: 0 },
            { name: 'tlc-snapshot-', modifiedMs: 0 },
            { name: 'tlc-snapshot-abc', modifiedMs: 0 },
            { name: 'tlc-snapshot-abcdef-backup', modifiedMs: 0 }
        ]
        expect(staleProfiles(folders, now)).toEqual([])
    })

    it('takes another age limit', () => {
        const folders = [{ name: 'tlc-snapshot-aaaaaa', modifiedMs: now - 2000 }]
        expect(staleProfiles(folders, now, 1000)).toEqual(['tlc-snapshot-aaaaaa'])
        expect(staleProfiles(folders, now, 5000)).toEqual([])
    })
})
