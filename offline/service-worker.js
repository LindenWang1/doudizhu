// Keeps a copy of the game on the device, so practice hands and puzzles open without a connection.
// The build fills in FILES and VERSION. See plugin.ts.
const FILES = __FILES__
const VERSION = '__VERSION__'
const CACHE = `doudizhu-${VERSION}`
const PAGE = './'
const PAGE_WAIT = 4000

/** The page's address carries the version here, so a server's older copy can't be saved beside newer files. */
async function savePage(cache) {
  const response = await fetch(`${PAGE}?v=${VERSION}`, { cache: 'reload' })
  if (!response.ok) throw new Error(`The page answered ${response.status}`)
  await cache.put(PAGE, response)
}

async function saveGame() {
  const cache = await caches.open(CACHE)
  await Promise.all([savePage(cache), cache.addAll(FILES)])
}

async function removeOldCopies() {
  const names = await caches.keys()
  await Promise.all(names.filter((name) => name.startsWith('doudizhu-') && name !== CACHE).map((name) => caches.delete(name)))
  await self.clients.claim()
}

const saved = async (request) => (await caches.open(CACHE)).match(request, { ignoreSearch: true, ignoreVary: true })

/** The newest page when the connection is good enough, and the saved one when it isn't. */
async function openPage(request) {
  try {
    return await fetch(request, { signal: AbortSignal.timeout(PAGE_WAIT) })
  } catch (problem) {
    const page = await saved(PAGE)
    if (page) return page
    throw problem
  }
}

const openFile = async (request) => (await saved(request)) ?? fetch(request)

self.addEventListener('install', (event) => event.waitUntil(saveGame()))
self.addEventListener('activate', (event) => event.waitUntil(removeOldCopies()))
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  event.respondWith(request.mode === 'navigate' ? openPage(request) : openFile(request))
})
