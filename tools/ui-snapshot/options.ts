/** Command line options of the UI snapshot tool, and the pure helpers around them. */
import { isAbsolute, join, posix, relative, resolve, win32 } from 'node:path'

export type SnapshotOptions = {
    kind: 'snapshot'
    /** The scenario that seeds local storage, or null to open the app with what it has. */
    scenario: string | null
    /** The route to open (`/c/<id>/manage`). Null: the route of the scenario, else the home page. */
    route: string | null
    /** The accessible name of the region to capture. Null with no selector: the full page. */
    region: string | null
    /** A CSS selector of the element to capture, for a part with no accessible name. */
    selector: string | null
    widths: number[]
    scale: number
    /** The folder of the screenshots: outside the repository. */
    out: string
    /** The base URL of a running app. Null: the tool starts its own dev server. */
    url: string | null
}

export type Options = SnapshotOptions | { kind: 'list' } | { kind: 'help' }

export const HELP = `Seeds a campaign, opens the app in headless Chrome and saves screenshots.

npm run snapshot -- [options]

  --scenario <name>   seed local storage with a scenario (--list shows them)
  --route <route>     route to open, e.g. /c/<id>/journal (default: the route of the scenario)
  --region <name>     capture the region with this accessible name (default: the full page)
  --selector <css>    capture the first element that matches, instead of a region
  --widths <list>     viewport widths in CSS pixels (default: 390,1440)
  --scale <n>         device pixel ratio, 1 to 4 (default: 1)
  --out <folder>      folder of the screenshots, outside the repository
                      (default: <temp folder>/trudvang-snapshots)
  --url <url>         base URL of a running app (default: start a dev server)
  --list              list the scenarios
  --help              show this help

Chrome or Edge is found in the usual places; CHROME_PATH sets another browser.`

const VALUE_FLAGS = ['scenario', 'route', 'region', 'selector', 'widths', 'scale', 'out', 'url']

const parseWidths = (value: string): number[] => {
    const widths = value.split(',').map((item) => Number(item.trim()))
    if (widths.some((width) => !Number.isInteger(width) || width < 200 || width > 4000))
        throw new Error(`Each width must be a whole number from 200 to 4000: ${value}`)
    return widths
}

const parseScale = (value: string): number => {
    const scale = Number(value)
    if (!(scale >= 1 && scale <= 4)) throw new Error(`The scale must be from 1 to 4: ${value}`)
    return scale
}

const isInside = (folder: string, root: string): boolean => {
    const path = relative(root, folder)
    return path === '' || (!path.startsWith('..') && !isAbsolute(path))
}

export const parseOptions = (
    argv: string[],
    context: { repoRoot: string; tmpDir: string }
): Options => {
    const values = new Map<string, string>()
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i] ?? ''
        if (arg === '--list') return { kind: 'list' }
        if (arg === '--help' || arg === '-h') return { kind: 'help' }
        const match = /^--([a-z]+)(?:=(.*))?$/.exec(arg)
        const flag = match?.[1]
        if (!match || flag === undefined || !VALUE_FLAGS.includes(flag))
            throw new Error(`Unknown option ${arg}. See --help.`)
        const value = match[2] ?? argv[++i]
        if (value === undefined || (match[2] === undefined && value.startsWith('--')))
            throw new Error(`--${flag} needs a value.`)
        values.set(flag, value)
    }
    const region = values.get('region') ?? null
    const selector = values.get('selector') ?? null
    if (region !== null && selector !== null)
        throw new Error('Capture either a --region or a --selector, not both.')
    const out = values.get('out') ?? join(context.tmpDir, 'trudvang-snapshots')
    const absolute = isAbsolute(out) ? out : resolve(out)
    if (isInside(absolute, context.repoRoot))
        throw new Error(`Save the screenshots outside the repository: ${out}`)
    const url = values.get('url')
    const route = values.get('route')
    return {
        kind: 'snapshot',
        scenario: values.get('scenario') ?? null,
        route: route === undefined ? null : route.startsWith('/') ? route : `/${route}`,
        region,
        selector,
        widths: parseWidths(values.get('widths') ?? '390,1440'),
        scale: parseScale(values.get('scale') ?? '1'),
        out: absolute,
        url: url === undefined ? null : url.endsWith('/') ? url : `${url}/`
    }
}

const slug = (text: string): string =>
    text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')

/** `<scenario>-<region>-<width>.png`: "app" with no scenario, "page" for the full page. */
export const shotFileName = (scenario: string | null, target: string | null, width: number) =>
    `${scenario ?? 'app'}-${target === null ? 'page' : slug(target)}-${width}.png`

/** The places to look for Chrome or Edge, in order. CHROME_PATH comes first. */
export const chromeCandidates = (
    platform: NodeJS.Platform,
    env: Record<string, string | undefined>
): string[] => {
    const fromEnv = env['CHROME_PATH'] ? [env['CHROME_PATH']] : []
    if (platform === 'win32') {
        const roots = [env['PROGRAMFILES'], env['PROGRAMFILES(X86)'], env['LOCALAPPDATA']].filter(
            (root): root is string => Boolean(root)
        )
        const apps = [
            ['Google', 'Chrome', 'Application', 'chrome.exe'],
            ['Microsoft', 'Edge', 'Application', 'msedge.exe']
        ]
        return [...fromEnv, ...apps.flatMap((app) => roots.map((root) => win32.join(root, ...app)))]
    }
    if (platform === 'darwin')
        return [
            ...fromEnv,
            ...['Google Chrome', 'Chromium', 'Microsoft Edge'].map(
                (name) => `/Applications/${name}.app/Contents/MacOS/${name}`
            )
        ]
    const folders = (env['PATH'] ?? '/usr/bin').split(':').filter(Boolean)
    const commands = [
        'google-chrome',
        'google-chrome-stable',
        'chromium',
        'chromium-browser',
        'microsoft-edge'
    ]
    return [
        ...fromEnv,
        ...commands.flatMap((command) => folders.map((folder) => posix.join(folder, command)))
    ]
}
