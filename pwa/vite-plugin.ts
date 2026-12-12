import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

/** Files of `public/` that the app needs offline. Vite copies them as they are, outside the bundle. */
const PUBLIC_FILES = [
    'manifest.webmanifest',
    'favicon.svg',
    'icon-192.png',
    'icon-512.png',
    'apple-touch-icon.png'
]

/**
 * Writes `sw.js` at build time from `pwa/service-worker.js`, with the list of every built file
 * and a version that changes when any file changes.
 */
export const serviceWorker = (): Plugin => ({
    name: 'trudvang-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
        // index.html joins the bundle after this hook runs, so it is named here.
        const files = [...new Set([...Object.keys(bundle), 'index.html', ...PUBLIC_FILES])].sort()
        const hash = createHash('sha256')
        for (const file of Object.values(bundle)) {
            hash.update(file.fileName)
            hash.update(file.type === 'chunk' ? file.code : file.source)
        }
        // Files of public/ keep their name when they change, so their content goes in the version.
        for (const file of PUBLIC_FILES) {
            hash.update(file)
            hash.update(readFileSync(new URL(`../public/${file}`, import.meta.url)))
        }
        const template = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8')
        const source = template
            .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
            .replace('__PRECACHE__', JSON.stringify(['./', ...files]))
        this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    }
})
