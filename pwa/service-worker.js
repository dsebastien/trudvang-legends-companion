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
                cache.addAll(PRECACHE.map((file) => new URL(file, self.location.href).href))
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

const networkFirst = async (request) => {
    const cache = await caches.open(CACHE)
    try {
        const response = await fetch(request)
        if (response.ok) await cache.put(INDEX, response.clone())
        return response
    } catch {
        return (await cache.match(INDEX)) ?? Response.error()
    }
}

const cacheFirst = async (request) => {
    const cache = await caches.open(CACHE)
    const cached = await cache.match(request)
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
