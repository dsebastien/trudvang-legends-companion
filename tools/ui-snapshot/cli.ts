/**
 * UI snapshot: seeds a campaign from a scenario, opens the app in headless Chrome and saves a
 * screenshot of the page or of one region at each width, with a report of horizontal overflow.
 * Run it with `npm run snapshot -- --help`.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer as createNetServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { createServer, runnerImport, type ViteDevServer } from 'vite'
import { launchBrowser, type Browser, type Cdp } from './browser.ts'
import { measure, settle, type Measure } from './in-page.ts'
import { HELP, parseOptions, shotFileName, type SnapshotOptions } from './options.ts'
import type * as ScenarioModule from './scenarios.ts'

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

const freePort = (): Promise<number> =>
    new Promise((resolvePort, reject) => {
        const server = createNetServer()
        server.once('error', reject)
        server.listen(0, '127.0.0.1', () => {
            const address = server.address()
            server.close(() => {
                if (address && typeof address === 'object') resolvePort(address.port)
                else reject(new Error('No free port.'))
            })
        })
    })

/** Starts the dev server of this checkout in this process, so it stops with the tool. */
const startDevServer = async (): Promise<{ server: ViteDevServer; url: string }> => {
    const port = await freePort()
    const server = await createServer({
        root: repoRoot,
        logLevel: 'warn',
        clearScreen: false,
        server: { host: '127.0.0.1', port, strictPort: true, watch: null }
    })
    await server.listen()
    return { server, url: `http://127.0.0.1:${port}${server.config.base}` }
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
    fn: (...args: never[]) => unknown
): Promise<T> => {
    const response = await page.send<Evaluated<T>>('Runtime.callFunctionOn', {
        objectId,
        functionDeclaration: fn.toString(),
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

type Shot = { file: string; width: number; measure: Measure }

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
    await evaluate(page, `(${settle.toString()})()`)
    // The overflow report comes from the real viewport of the device.
    const measured = await call<Measure>(page, objectId, measure)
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
        shotFileName(options.scenario, options.region ?? options.selector, width)
    )
    writeFileSync(file, Buffer.from(shot.data, 'base64'))
    return { file, width, measure: measured }
}

const report = (shot: Shot, target: string | null): string => {
    const { page, element, offenders } = shot.measure
    const lines = [
        `${String(shot.width)} px  ${shot.file}`,
        `  page: ${page.overflows ? `OVERFLOWS (${String(page.scrollWidth)} > ${String(page.clientWidth)} px)` : 'no horizontal overflow'}`
    ]
    if (target !== null)
        lines.push(`  ${target}: ${element.overflows ? 'OVERFLOWS' : 'no horizontal overflow'}`)
    for (const offender of offenders)
        lines.push(`    sticks out to ${String(offender.right)} px: ${offender.element}`)
    return lines.join('\n')
}

const snapshot = async (options: SnapshotOptions) => {
    const scenarios = options.scenario === null ? null : await loadScenarios()
    const scenario = options.scenario === null ? null : scenarios?.SCENARIOS[options.scenario]
    if (options.scenario !== null && !scenario)
        throw new Error(`Unknown scenario ${options.scenario}. See --list.`)
    const state = scenario?.build() ?? null
    mkdirSync(options.out, { recursive: true })

    let server: ViteDevServer | undefined
    let browser: Browser | undefined
    const stop = async () => {
        try {
            await browser?.close()
        } finally {
            browser = undefined
            await server?.close()
            server = undefined
        }
    }
    const interrupt = () => {
        void stop().finally(() => process.exit(130))
    }
    process.once('SIGINT', interrupt)
    try {
        let base = options.url
        if (base === null) {
            const dev = await startDevServer()
            server = dev.server
            base = dev.url
        }
        browser = await launchBrowser()
        const { page } = browser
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
            console.log(report(shot, options.region ?? options.selector))
        }
        if (errors.length > 0) console.log(`Errors in the page:\n  ${errors.join('\n  ')}`)
    } finally {
        process.off('SIGINT', interrupt)
        await stop()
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
