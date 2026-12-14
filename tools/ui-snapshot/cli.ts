/**
 * UI snapshot: seeds a campaign from a scenario, opens the app in headless Chrome and saves a
 * screenshot of the page or of one region at each width, with a report of horizontal overflow.
 * Run it with `npm run snapshot -- --help`.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import { constants, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { createServer, runnerImport } from 'vite'
import { launchBrowser, type Browser, type Cdp } from './browser.ts'
import {
    measure,
    settle,
    smallTargets,
    smallText,
    type Measure,
    type SmallTarget,
    type SmallText
} from './in-page.ts'
import { HELP, parseOptions, shotFileName, type SnapshotOptions } from './options.ts'
import type * as ScenarioModule from './scenarios.ts'

/** The signals that stop the tool: Ctrl+C, a kill, a closed terminal (Ctrl+Break on Windows). */
const SIGNALS: NodeJS.Signals[] = [
    'SIGINT',
    'SIGTERM',
    'SIGHUP',
    ...(process.platform === 'win32' ? (['SIGBREAK'] as const) : [])
]

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** The scenarios use the app's modules, so Vite loads them, as it loads the app. */
const loadScenarios = async (): Promise<typeof ScenarioModule> =>
    (
        await runnerImport<typeof ScenarioModule>(
            join(repoRoot, 'tools/ui-snapshot/scenarios.ts'),
            {
                root: repoRoot,
                configFile: false,
                logLevel: 'error'
            }
        )
    ).module

type DevServer = { url: string; close: () => Promise<void> }

/**
 * Starts the dev server of this checkout in this process, so it stops with the tool. Vite runs
 * in middleware mode behind a plain HTTP server: a listening Vite server ends the process on
 * SIGTERM itself, before the tool can end Chrome.
 */
const startDevServer = async (): Promise<DevServer> => {
    const vite = await createServer({
        root: repoRoot,
        logLevel: 'warn',
        clearScreen: false,
        server: { middlewareMode: true, hmr: false, watch: null }
    })
    const http = createHttpServer(vite.middlewares)
    try {
        // Port 0: the system picks a free port.
        await new Promise<void>((resolveListen, reject) => {
            http.once('error', reject)
            http.listen(0, '127.0.0.1', resolveListen)
        })
    } catch (error) {
        await vite.close()
        throw error
    }
    const address = http.address()
    const port = address !== null && typeof address === 'object' ? address.port : 0
    return {
        url: `http://127.0.0.1:${String(port)}${vite.config.base}`,
        close: async () => {
            http.closeAllConnections()
            await new Promise((resolveClose) => http.close(resolveClose))
            await vite.close()
        }
    }
}

type Evaluated<T> = {
    result: { value?: T; objectId?: string }
    exceptionDetails?: { text: string; exception?: { description?: string } }
}

const evaluate = async <T>(page: Cdp, expression: string): Promise<T | undefined> => {
    const response = await page.send<Evaluated<T>>('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
    })
    if (response.exceptionDetails)
        throw new Error(
            response.exceptionDetails.exception?.description ?? response.exceptionDetails.text
        )
    return response.result.value
}

const call = async <T>(
    page: Cdp,
    objectId: string,
    fn: (...args: never[]) => unknown,
    args: unknown[] = []
): Promise<T> => {
    const response = await page.send<Evaluated<T>>('Runtime.callFunctionOn', {
        objectId,
        functionDeclaration: fn.toString(),
        arguments: args.map((value) => ({ value })),
        returnByValue: true,
        awaitPromise: true
    })
    if (response.exceptionDetails || response.result.value === undefined)
        throw new Error(response.exceptionDetails?.exception?.description ?? 'No result.')
    return response.result.value
}

type AxNode = { ignored: boolean; role?: { value: string }; backendDOMNodeId?: number }

/** Roles of a container, preferred to a heading or a text with the same name. */
const CONTAINER_ROLES = new Set([
    'region',
    'navigation',
    'main',
    'complementary',
    'form',
    'group',
    'list',
    'dialog',
    'article',
    'table',
    'status',
    'generic'
])

/** The element with this accessible name, or undefined while the page does not show it. */
const findRegion = async (page: Cdp, name: string): Promise<string | undefined> => {
    const { root } = await page.send<{ root: { nodeId: number } }>('DOM.getDocument', { depth: 0 })
    const { nodes } = await page.send<{ nodes: AxNode[] }>('Accessibility.queryAXTree', {
        nodeId: root.nodeId,
        accessibleName: name
    })
    const shown = nodes.filter((node) => !node.ignored && node.backendDOMNodeId !== undefined)
    const node =
        shown.find((item) => CONTAINER_ROLES.has(item.role?.value ?? '')) ??
        shown.find((item) => !['StaticText', 'InlineTextBox'].includes(item.role?.value ?? ''))
    if (!node) return undefined
    const { object } = await page.send<{ object: { objectId: string } }>('DOM.resolveNode', {
        backendNodeId: node.backendDOMNodeId
    })
    return object.objectId
}

/** Roles of a control that `--click` takes, preferred to a container with the same name. */
const CONTROL_ROLES = new Set([
    'button',
    'link',
    'checkbox',
    'radio',
    'switch',
    'tab',
    'menuitem',
    'option',
    'combobox',
    // The summary of a details element, to open it.
    'DisclosureTriangle'
])

/** Clicks the control with this accessible name, once the page shows it (20 s at most). */
const clickControl = async (page: Cdp, name: string): Promise<void> => {
    for (let waited = 0; waited < 20_000; waited += 250) {
        const { root } = await page.send<{ root: { nodeId: number } }>('DOM.getDocument', {
            depth: 0
        })
        const { nodes } = await page.send<{ nodes: AxNode[] }>('Accessibility.queryAXTree', {
            nodeId: root.nodeId,
            accessibleName: name
        })
        const node = nodes.find(
            (item) =>
                !item.ignored &&
                item.backendDOMNodeId !== undefined &&
                CONTROL_ROLES.has(item.role?.value ?? '')
        )
        if (node) {
            const { object } = await page.send<{ object: { objectId: string } }>(
                'DOM.resolveNode',
                { backendNodeId: node.backendDOMNodeId }
            )
            await call<boolean>(page, object.objectId, function (this: HTMLElement) {
                this.click()
                return true
            })
            return
        }
        await sleep(250)
    }
    throw new Error(`No control named ${name} showed within 20 s.`)
}

const findSelector = async (page: Cdp, selector: string): Promise<string | undefined> => {
    const response = await page.send<Evaluated<unknown>>('Runtime.evaluate', {
        expression: `document.querySelector(${JSON.stringify(selector)})`
    })
    return response.result.objectId
}

const findTarget = async (page: Cdp, options: SnapshotOptions): Promise<string> => {
    const what = options.region ?? options.selector ?? 'the page'
    for (let waited = 0; waited < 20_000; waited += 250) {
        const ready = await evaluate<boolean>(
            page,
            "document.readyState === 'complete' && (document.getElementById('root')?.childElementCount ?? 0) > 0"
        )
        if (ready) {
            const objectId = options.region
                ? await findRegion(page, options.region)
                : options.selector
                  ? await findSelector(page, options.selector)
                  : (
                        await page.send<Evaluated<unknown>>('Runtime.evaluate', {
                            expression: 'document.documentElement'
                        })
                    ).result.objectId
            if (objectId) return objectId
        }
        await sleep(250)
    }
    throw new Error(`${what} did not show within 20 s.`)
}

const viewportHeight = (width: number) => (width < 600 ? 844 : 900)

const setViewport = (page: Cdp, width: number, height: number, scale: number) =>
    page.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: scale,
        mobile: width < 600
    })

type Shot = {
    file: string
    width: number
    measure: Measure
    /** The controls under the size of --targets, or null with no such option. */
    small: SmallTarget[] | null
    /** The text under the font size of --text, or null with no such option. */
    tiny: SmallText[] | null
}

/** The tallest viewport, in device pixels, that Chrome draws in one piece. */
const MAX_DEVICE_HEIGHT = 16_000

/**
 * Captures one width. A capture beyond the viewport can hang on a tall page, and a scrolled page
 * puts its sticky bars over the region, so the viewport grows to the height of the whole page
 * and the capture clips the target out of it, with no scroll.
 */
const captureWidth = async (
    page: Cdp,
    options: SnapshotOptions,
    url: string,
    width: number
): Promise<Shot> => {
    await setViewport(page, width, viewportHeight(width), options.scale)
    await page.send('Page.navigate', { url: 'about:blank' })
    await page.send('Page.navigate', { url })
    let objectId = await findTarget(page, options)
    if (options.clicks.length > 0) {
        for (const name of options.clicks) {
            await clickControl(page, name)
            await evaluate(page, `(${settle.toString()})()`)
        }
        // A click re-renders the page: find the target again.
        objectId = await findTarget(page, options)
    }
    await evaluate(page, `(${settle.toString()})()`)
    // The overflow report comes from the real viewport of the device.
    const measured = await call<Measure>(page, objectId, measure)
    const small =
        options.targets === null
            ? null
            : await call<SmallTarget[]>(page, objectId, smallTargets, [options.targets])
    const tiny =
        options.text === null
            ? null
            : await call<SmallText[]>(page, objectId, smallText, [options.text])
    const height = Math.min(
        Math.max(measured.page.scrollHeight, viewportHeight(width)),
        Math.floor(MAX_DEVICE_HEIGHT / options.scale)
    )
    await setViewport(page, width, height, options.scale)
    await evaluate(page, 'window.scrollTo(0, 0)')
    await evaluate(page, `(${settle.toString()})()`)
    // A taller viewport can change the layout: measure the box again.
    objectId = await findTarget(page, options)
    const { box } = await call<Measure>(page, objectId, measure)
    const shot = await page.send<{ data: string }>('Page.captureScreenshot', {
        format: 'png',
        clip: { ...box, height: Math.max(box.height, 1), scale: 1 }
    })
    const file = join(
        options.out,
        shotFileName(
            options.scenario,
            options.region ?? options.selector,
            width,
            options.clicks,
            options.route
        )
    )
    writeFileSync(file, Buffer.from(shot.data, 'base64'))
    return { file, width, measure: measured, small, tiny }
}

/** The controls listed under the size of --targets, at most this many. */
const SMALL_TARGETS_SHOWN = 15

/** The text listed under the size of --text, at most this many. */
const SMALL_TEXT_SHOWN = 15

const report = (
    shot: Shot,
    target: string | null,
    floor: number | null,
    textFloor: number | null
): string => {
    const { page, element, offenders } = shot.measure
    const lines = [
        `${String(shot.width)} px  ${shot.file}`,
        `  page: ${page.overflows ? `OVERFLOWS (${String(page.scrollWidth)} > ${String(page.clientWidth)} px)` : 'no horizontal overflow'}`
    ]
    if (target !== null)
        lines.push(`  ${target}: ${element.overflows ? 'OVERFLOWS' : 'no horizontal overflow'}`)
    for (const offender of offenders)
        lines.push(`    sticks out to ${String(offender.right)} px: ${offender.element}`)
    if (shot.small !== null && floor !== null) {
        lines.push(
            `  controls under ${String(floor)} px: ${shot.small.length === 0 ? 'none' : String(shot.small.length)}`
        )
        for (const small of shot.small.slice(0, SMALL_TARGETS_SHOWN))
            lines.push(`    ${String(small.width)} x ${String(small.height)}: ${small.element}`)
        if (shot.small.length > SMALL_TARGETS_SHOWN)
            lines.push(`    and ${String(shot.small.length - SMALL_TARGETS_SHOWN)} more`)
    }
    if (shot.tiny !== null && textFloor !== null) {
        lines.push(
            `  text under ${String(textFloor)} px: ${shot.tiny.length === 0 ? 'none' : String(shot.tiny.length)}`
        )
        for (const tiny of shot.tiny.slice(0, SMALL_TEXT_SHOWN))
            lines.push(`    ${String(Math.round(tiny.size * 100) / 100)} px: ${tiny.element}`)
        if (shot.tiny.length > SMALL_TEXT_SHOWN)
            lines.push(`    and ${String(shot.tiny.length - SMALL_TEXT_SHOWN)} more`)
    }
    return lines.join('\n')
}

const snapshot = async (options: SnapshotOptions) => {
    const scenarios = options.scenario === null ? null : await loadScenarios()
    const scenario = options.scenario === null ? null : scenarios?.SCENARIOS[options.scenario]
    if (options.scenario !== null && !scenario)
        throw new Error(`Unknown scenario ${options.scenario}. See --list.`)
    const state = scenario?.build() ?? null
    mkdirSync(options.out, { recursive: true })

    // Set as soon as each starts, so a signal during a start still stops it.
    let starting: Promise<DevServer> | undefined
    let browser: Browser | undefined
    let stopped: Promise<void> | undefined
    const stop = () =>
        (stopped ??= (async () => {
            try {
                await browser?.close()
            } finally {
                const server = await starting?.catch(() => undefined)
                await server?.close()
            }
        })())
    let stopping = false
    // Read through a function: the type checker cannot see that a signal handler sets it.
    const isStopping = () => stopping
    const onSignal = (signal: NodeJS.Signals) => {
        // A second Ctrl+C while the cleanup runs must not cut it short.
        if (stopping) return
        stopping = true
        console.error(`${signal}: stopping Chrome and the dev server.`)
        void stop().finally(() => process.exit(128 + constants.signals[signal]))
    }
    for (const signal of SIGNALS) process.on(signal, onSignal)
    try {
        let base = options.url
        if (base === null) {
            starting = startDevServer()
            base = (await starting).url
        }
        // A signal during the start of the dev server: stop() has run, Chrome must not start.
        if (isStopping()) throw new Error('Stopped before Chrome started.')
        browser = launchBrowser()
        const page = await browser.page
        const errors: string[] = []
        page.on('Runtime.exceptionThrown', (params) => {
            const { exceptionDetails } = params as Evaluated<unknown> & {
                exceptionDetails: { text: string }
            }
            errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text)
        })
        await page.send('Runtime.enable')
        await page.send('Page.enable')
        await page.send('DOM.enable')
        await page.send('Accessibility.enable')
        if (state && scenarios) {
            // Runs before the app on each load of the app's origin, so the app reads this state.
            const source = `if (location.origin === ${JSON.stringify(new URL(base).origin)}) {
                localStorage.setItem(${JSON.stringify(scenarios.STORAGE_KEY)}, ${JSON.stringify(JSON.stringify(state.data))})
            }`
            await page.send('Page.addScriptToEvaluateOnNewDocument', { source })
        }
        const route = options.route ?? state?.route ?? '/'
        const url = `${base}#${route}`
        console.log(
            `${url}${scenario ? `  (${options.scenario ?? ''}: ${scenario.description})` : ''}`
        )
        for (const width of options.widths) {
            const shot = await captureWidth(page, options, url, width)
            console.log(
                report(shot, options.region ?? options.selector, options.targets, options.text)
            )
        }
        if (errors.length > 0) console.log(`Errors in the page:\n  ${errors.join('\n  ')}`)
    } finally {
        await stop()
        // Only now: a signal during the cleanup must still hit the guard, not end the process.
        for (const signal of SIGNALS) process.off(signal, onSignal)
    }
}

const main = async () => {
    const options = parseOptions(process.argv.slice(2), { repoRoot, tmpDir: tmpdir() })
    if (options.kind === 'help') console.log(HELP)
    else if (options.kind === 'list') {
        const { SCENARIOS } = await loadScenarios()
        for (const [name, scenario] of Object.entries(SCENARIOS))
            console.log(`${name.padEnd(18)}${scenario.description}`)
    } else await snapshot(options)
}

main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
})
