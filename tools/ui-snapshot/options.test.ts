import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { chromeCandidates, parseOptions, shotFileName } from './options.ts'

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
            url: null
        })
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

    it('names a full page shot "page", and a shot with no scenario "app"', () => {
        expect(shotFileName(null, null, 1440)).toBe('app-page-1440.png')
    })

    it('keeps only letters and digits of a CSS selector', () => {
        expect(shotFileName('level-up', '.feat-list > li', 390)).toBe(
            'level-up-feat-list-li-390.png'
        )
    })
})

describe('chromeCandidates', () => {
    it('tries CHROME_PATH first', () => {
        expect(chromeCandidates('linux', { CHROME_PATH: '/opt/chrome' })[0]).toBe('/opt/chrome')
    })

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

    it('looks in /Applications on macOS', () => {
        expect(chromeCandidates('darwin', {})).toContain(
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
        )
    })

    it('looks for the usual commands on the PATH on Linux', () => {
        expect(chromeCandidates('linux', { PATH: '/usr/bin:/snap/bin' })).toEqual(
            expect.arrayContaining(['/usr/bin/google-chrome', '/snap/bin/chromium'])
        )
    })
})
