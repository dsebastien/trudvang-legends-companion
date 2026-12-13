// Service worker of Trudvang Legends Companion. The build fills in the version and the list of files.
// Built files have a content hash in their name, so they are served from the cache first.
// The page itself (index.html) comes from the network first, so a new deploy shows on the next visit.

const VERSION = '__VERSION__'
const PRECACHE = __PRECACHE__
const CACHE = `trudvang-companion-${VERSION}`
const INDEX = new URL('./index.html', self.location.href).href

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE)
            .then((cache) =>
                cache.addAll(
                    // cache: 'reload' skips the HTTP cache, so a fresh deploy never precaches a stale copy.
                    PRECACHE.map(
                        (file) =>
                            new Request(new URL(file, self.location.href).href, { cache: 'reload' })
                    )
                )
            )
            .then(() => self.skipWaiting())
    )
})

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key.startsWith('trudvang-companion-') && key !== CACHE)
                        .map((key) => caches.delete(key))
                )
            )
            .then(() => self.clients.claim())
    )
})

/** How long a page load waits for the network before it uses the cached page. */
const NETWORK_TIMEOUT_MS = 3000

const networkFirst = async (request) => {
    const cache = await caches.open(CACHE)
    const network = fetch(request).then(async (response) => {
        if (response.ok) await cache.put(INDEX, response.clone())
        return response
    })
    const timeout = new Promise((resolve) => {
        setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS)
    })
    try {
        const response = await Promise.race([network, timeout])
        if (response) return response
    } catch {
        // Offline: use the cached page below.
    }
    const cached = await cache.match(INDEX)
    if (cached) return cached
    // Nothing cached yet: wait for the network after all.
    return network.catch(() => Response.error())
}

const cacheFirst = async (request) => {
    const cache = await caches.open(CACHE)
    // ignoreVary: the cache holds only same-origin files with a hash in their name, and index.html.
    // A host that answers with Vary: Origin would otherwise miss the cached copy of a lazy chunk,
    // whose module request carries an Origin header, and fail offline.
    // https://developer.mozilla.org/en-US/docs/Web/API/Cache/match#ignorevary
    const cached = await cache.match(request, { ignoreVary: true })
    if (cached) return cached
    const response = await fetch(request)
    if (response.ok) await cache.put(request, response.clone())
    return response
}

self.addEventListener('fetch', (event) => {
    const { request } = event
    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
    event.respondWith(request.mode === 'navigate' ? networkFirst(request) : cacheFirst(request))
})
