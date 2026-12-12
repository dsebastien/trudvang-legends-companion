/** Headless Chrome with a temporary profile, driven through the Chrome DevTools Protocol. */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromeCandidates } from './options.ts'

type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void }

type Message = {
    id?: number
    method?: string
    params?: unknown
    result?: unknown
    error?: { message: string }
}

/** A connection to one page target. */
export class Cdp {
    readonly #socket: WebSocket
    readonly #pending = new Map<number, Pending>()
    readonly #listeners = new Map<string, ((params: unknown) => void)[]>()
    #next = 0

    private constructor(socket: WebSocket) {
        this.#socket = socket
        socket.addEventListener('message', (event) => {
            const message = JSON.parse(String(event.data)) as Message
            if (message.method !== undefined)
                for (const listener of this.#listeners.get(message.method) ?? [])
                    listener(message.params)
            const pending = message.id === undefined ? undefined : this.#pending.get(message.id)
            if (!pending || message.id === undefined) return
            this.#pending.delete(message.id)
            if (message.error) pending.reject(new Error(message.error.message))
            else pending.resolve(message.result)
        })
        socket.addEventListener('close', () => {
            for (const pending of this.#pending.values())
                pending.reject(new Error('The browser closed the connection.'))
            this.#pending.clear()
        })
    }

    static async connect(url: string): Promise<Cdp> {
        const socket = new WebSocket(url)
        await new Promise<void>((resolve, reject) => {
            socket.addEventListener('open', () => {
                resolve()
            })
            socket.addEventListener('error', () => {
                reject(new Error(`Could not connect to ${url}`))
            })
        })
        return new Cdp(socket)
    }

    /** Sends a command; it fails when the browser does not answer within `timeout` ms. */
    send<T>(method: string, params: Record<string, unknown> = {}, timeout = 30_000): Promise<T> {
        if (this.#socket.readyState !== WebSocket.OPEN)
            return Promise.reject(new Error(`${method}: the browser connection is closed.`))
        const id = ++this.#next
        return new Promise<T>((resolve, reject) => {
            const timer = setTimeout(() => {
                this.#pending.delete(id)
                reject(
                    new Error(`${method}: no answer from the browser within ${String(timeout)} ms.`)
                )
            }, timeout)
            this.#pending.set(id, {
                resolve: (value) => {
                    clearTimeout(timer)
                    resolve(value as T)
                },
                reject: (error) => {
                    clearTimeout(timer)
                    reject(error)
                }
            })
            this.#socket.send(JSON.stringify({ id, method, params }))
        })
    }

    /** Calls `listener` on each event of `method`, e.g. Runtime.exceptionThrown. */
    on(method: string, listener: (params: unknown) => void) {
        this.#listeners.set(method, [...(this.#listeners.get(method) ?? []), listener])
    }

    close() {
        this.#socket.close()
    }
}

export const findChrome = (): string => {
    const found = chromeCandidates(process.platform, process.env).find((path) => existsSync(path))
    if (!found) throw new Error('Chrome or Edge not found. Set CHROME_PATH to its executable.')
    return found
}

/** Ends a process and its children: the renderers of Chrome must not outlive it. */
const killTree = (child: ChildProcess) => {
    if (child.pid === undefined || child.exitCode !== null) return
    if (process.platform === 'win32')
        spawnSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], { stdio: 'ignore' })
    else
        try {
            process.kill(-child.pid, 'SIGKILL')
        } catch {
            // Already gone.
        }
}

const waitForExit = (child: ChildProcess, ms: number): Promise<boolean> =>
    child.exitCode !== null
        ? Promise.resolve(true)
        : Promise.race([
              new Promise<boolean>((resolve) =>
                  child.once('exit', () => {
                      resolve(true)
                  })
              ),
              sleep(ms).then(() => false)
          ])

export type Browser = { page: Cdp; close: () => Promise<void> }

export const launchBrowser = async (): Promise<Browser> => {
    const profile = mkdtempSync(join(tmpdir(), 'tlc-snapshot-'))
    const child = spawn(
        findChrome(),
        [
            '--headless=new',
            '--remote-debugging-port=0',
            `--user-data-dir=${profile}`,
            '--no-first-run',
            '--no-default-browser-check',
            '--disable-extensions',
            '--hide-scrollbars',
            '--mute-audio',
            'about:blank'
        ],
        // On POSIX the browser leads its own process group, so the whole group can be ended.
        { stdio: 'ignore', detached: process.platform !== 'win32' }
    )
    let page: Cdp | undefined
    /**
     * Ends the whole process tree at once: after a clean Browser.close, Chrome on Windows can
     * leave child processes that hold the profile for a while.
     */
    const close = async () => {
        page?.close()
        killTree(child)
        await waitForExit(child, 5000)
        try {
            // Chrome may hold its files a moment after it exits.
            rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
        } catch {
            console.warn(`Could not remove the temporary profile ${profile}`)
        }
    }
    try {
        // Port 0: Chrome picks a free port and writes it in the profile.
        const portFile = join(profile, 'DevToolsActivePort')
        for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100)
        const port = readFileSync(portFile, 'utf8').split('\n')[0]?.trim()
        const targets = (await (
            await fetch(`http://127.0.0.1:${port ?? ''}/json/list`)
        ).json()) as {
            type: string
            webSocketDebuggerUrl: string
        }[]
        const target = targets.find((item) => item.type === 'page')
        if (!target) throw new Error('Chrome opened no page.')
        page = await Cdp.connect(target.webSocketDebuggerUrl)
        return { page, close }
    } catch (error) {
        await close()
        throw error
    }
}
