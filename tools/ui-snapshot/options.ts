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
    /**
     * The accessible names of the controls to click before the capture, in order: to show an open
     * form or a menu.
     */
    clicks: string[]
    /**
     * The smallest size of a tap target, in CSS pixels: the report lists the controls of the
     * target that are less high or less wide. Null: no such report.
     */
    targets: number | null
    /**
     * The smallest font size of text, in CSS pixels: the report lists the elements whose own text
     * is smaller. Null: no such report.
     */
    text: number | null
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
  --click <name>      click the control with this accessible name before the capture;
                      repeat it to click several, in order (e.g. to open a form)
  --targets <px>      list the controls under <px> CSS pixels high or wide (e.g. 44)
  --text <px>         list the text with a computed font size under <px> CSS pixels (e.g. 11);
                      it measures rendered text only: not the values or placeholders of fields,
                      ::before and ::after content, or the inside of a closed details element
  --list              list the scenarios
  --help              show this help

Chrome or Edge is found in the usual places; CHROME_PATH sets another browser.
CHROME_FLAGS adds flags to the browser, separated by spaces, e.g. CHROME_FLAGS="--no-sandbox".`

const VALUE_FLAGS = [
    'scenario',
    'route',
    'region',
    'selector',
    'widths',
    'scale',
    'out',
    'url',
    'click',
    'targets',
    'text'
]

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

const parseTargets = (value: string): number => {
    const size = Number(value)
    if (!Number.isInteger(size) || size < 1 || size > 200)
        throw new Error(`The target size must be a whole number from 1 to 200: ${value}`)
    return size
}

const parseText = (value: string): number => {
    const size = Number(value)
    if (!(size >= 1 && size <= 100))
        throw new Error(`The font size must be a number from 1 to 100: ${value}`)
    return size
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
    const clicks: string[] = []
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
        if (flag === 'click') clicks.push(value)
        else values.set(flag, value)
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
        url: url === undefined ? null : url.endsWith('/') ? url : `${url}/`,
        clicks,
        targets: values.has('targets') ? parseTargets(values.get('targets') ?? '') : null,
        text: values.has('text') ? parseText(values.get('text') ?? '') : null
    }
}

const slug = (text: string): string =>
    text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')

/**
 * `<scenario>[-route-<route>]-<region>[-<clicks>]-<width>.png`: "app" with no scenario and no
 * route, "page" for the full page, the route of --route ("home" for `/`), and the controls
 * clicked before the capture, so a shot of a route or of an open form keeps its own name.
 * Only letters, digits and hyphens: safe file names on Windows too.
 */
export const shotFileName = (
    scenario: string | null,
    target: string | null,
    width: number,
    clicks: readonly string[] = [],
    route: string | null = null
) => {
    const routePart = route === null ? [] : [`route-${slug(route) || 'home'}`]
    const head = scenario === null && route !== null ? [] : [scenario ?? 'app']
    return (
        [
            ...head,
            ...routePart,
            target === null ? 'page' : slug(target),
            ...clicks.map(slug),
            width
        ].join('-') + '.png'
    )
}

/** The usual places of Chrome or Edge, in the order to try them. */
export const chromeCandidates = (
    platform: NodeJS.Platform,
    env: Record<string, string | undefined>
): string[] => {
    if (platform === 'win32') {
        const roots = [env['PROGRAMFILES'], env['PROGRAMFILES(X86)'], env['LOCALAPPDATA']].filter(
            (root): root is string => Boolean(root)
        )
        const apps = [
            ['Google', 'Chrome', 'Application', 'chrome.exe'],
            ['Microsoft', 'Edge', 'Application', 'msedge.exe']
        ]
        return apps.flatMap((app) => roots.map((root) => win32.join(root, ...app)))
    }
    if (platform === 'darwin') {
        const home = env['HOME']
        const folders = ['/Applications', ...(home ? [posix.join(home, 'Applications')] : [])]
        return ['Google Chrome', 'Chromium', 'Microsoft Edge'].flatMap((name) =>
            folders.map((folder) => `${folder}/${name}.app/Contents/MacOS/${name}`)
        )
    }
    const folders = (env['PATH'] ?? '/usr/bin').split(':').filter(Boolean)
    const commands = [
        'google-chrome',
        'google-chrome-stable',
        'chromium',
        'chromium-browser',
        'microsoft-edge',
        'microsoft-edge-stable'
    ]
    return commands.flatMap((command) => folders.map((folder) => posix.join(folder, command)))
}

/**
 * The browser to run: CHROME_PATH when it is set (it must be a file: no fallback hides a typo),
 * else the first usual place that holds one.
 */
export const findChromeIn = (
    platform: NodeJS.Platform,
    env: Record<string, string | undefined>,
    isFile: (path: string) => boolean
): string => {
    const fromEnv = env['CHROME_PATH']
    if (fromEnv) {
        if (!isFile(fromEnv)) throw new Error(`CHROME_PATH is not a file: ${fromEnv}`)
        return fromEnv
    }
    const found = chromeCandidates(platform, env).find(isFile)
    if (!found) throw new Error('Chrome or Edge not found. Set CHROME_PATH to its executable.')
    return found
}

/** The name prefix of the temporary Chrome profiles of the tool, in the temp folder. */
export const PROFILE_PREFIX = 'tlc-snapshot-'

/** The age after which a new run removes a profile: a run that still goes on keeps its own. */
export const STALE_PROFILE_MS = 60 * 60 * 1000

/** The name that mkdtemp gives a profile: the prefix and 6 random letters or digits. */
const PROFILE_NAME = new RegExp(`^${PROFILE_PREFIX}[A-Za-z0-9]{6}$`)

/**
 * The profiles that a stopped run left: a hard stop (a kill, a timeout) skips the cleanup of the
 * run. Only the folders named like a profile of the tool whose own modification time (it changes
 * when an entry is added at its top level) is more than `maxAgeMs` ago.
 */
export const staleProfiles = (
    folders: readonly { name: string; modifiedMs: number }[],
    now: number,
    maxAgeMs: number = STALE_PROFILE_MS
): string[] =>
    folders
        .filter(({ name, modifiedMs }) => PROFILE_NAME.test(name) && now - modifiedMs > maxAgeMs)
        .map(({ name }) => name)

/** The extra flags of CHROME_FLAGS, separated by spaces (no quotes). */
export const chromeFlags = (value: string | undefined): string[] =>
    (value ?? '').split(/\s+/).filter(Boolean)

/**
 * The script that runs before the app on each load of its origin: every width starts from the same
 * state, the campaign and no device flags (the folds keep theirs in local storage), except the
 * panels that a scenario shows open.
 */
export const startScript = (
    origin: string,
    storageKey: string,
    data: unknown,
    openFlags: string[] = []
): string =>
    `if (location.origin === ${JSON.stringify(origin)}) {
        localStorage.clear()
        localStorage.setItem(${JSON.stringify(storageKey)}, ${JSON.stringify(JSON.stringify(data))})
        for (const key of ${JSON.stringify(openFlags)}) localStorage.setItem(key, 'true')
    }`
