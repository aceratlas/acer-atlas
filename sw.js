/* Acer Atlas v10.8.188 — network-first validated database cache */
const CACHE = 'acer-atlas-pwa-v10.8.188';
const DATABASE_KEY = './cultivar-database.json?v=10.8.188';
const APP_FILES = [
  './', './index.html', './community-preview.html', './acer-pot-detailed.webp', './acer-ground-detailed.webp', './manifest.webmanifest', './icon.svg',
  './apple-touch-icon.png', './acer-maple-leaf.png', './acer-atlas-logo.webp', './acer-atlas-photo-placeholder.webp', './database-manager.html?v=0.6.22', './ms-nomenclature.js', './ms-cultivar-nomenclature.js', './cultivar-overrides.json?v=8', './maple-society-acer-nomenclature-2021.json', './maple-society-species-synonyms.json'
];

// A database is cacheable only when it parses and its complete record count matches.
async function isCompleteDatabase(response) {
  if (!response || !response.ok) return false;
  try {
    const payload = await response.clone().json();
    return !!payload &&
      Array.isArray(payload.records) &&
      Number.isInteger(payload.record_count) &&
      payload.record_count > 0 &&
      payload.records.length === payload.record_count;
  } catch (_) {
    return false;
  }
}

async function refreshDatabase(cache) {
  const url = new URL(DATABASE_KEY, self.registration.scope);
  const response = await fetch(new Request(url.href, {cache: 'no-store'}));
  if (!(await isCompleteDatabase(response))) {
    throw new Error('Database response is incomplete or invalid; cached copy retained.');
  }
  await cache.put(DATABASE_KEY, response.clone());
  return true;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);

    // Keep a validated database from the previous release available during the update.
    const existingKeys = await caches.keys();
    let retainedDatabase = await cache.match(DATABASE_KEY);
    if (!(await isCompleteDatabase(retainedDatabase))) {
      retainedDatabase = null;
      for (const key of existingKeys) {
        if (key === CACHE || !key.startsWith('acer-atlas-')) continue;
        const oldCache = await caches.open(key);
        let candidate = await oldCache.match(DATABASE_KEY) || await oldCache.match('./cultivar-database.json');
        if (!candidate) {
          const oldRequests = await oldCache.keys();
          const databaseRequest = oldRequests.find(request => new URL(request.url).pathname.endsWith('/cultivar-database.json'));
          if (databaseRequest) candidate = await oldCache.match(databaseRequest);
        }
        if (await isCompleteDatabase(candidate)) {
          retainedDatabase = candidate;
          await cache.put(DATABASE_KEY, candidate.clone());
          break;
        }
      }
    }

    // Update the app shell. The old active worker remains in control if this fails.
    for (const file of APP_FILES) {
      const request = new Request(new URL(file, self.registration.scope).href, {cache: 'reload'});
      const response = await fetch(request);
      if (!response.ok) throw new Error(`Could not update ${file}: ${response.status}`);
      await cache.put(file, response);
    }

    // Prefer the latest complete database, but never replace a good copy with bad data.
    try {
      await refreshDatabase(cache);
    } catch (error) {
      if (!retainedDatabase && !(await isCompleteDatabase(await cache.match(DATABASE_KEY)))) {
        throw error;
      }
      console.warn('Acer Atlas: retained the previous complete database.', error);
    }

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => (key.startsWith('acer-atlas-') || key.startsWith('acer-atlas-pwa-')) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isAppDocument = event.request.mode === 'navigate' ||
    url.pathname.endsWith('/index.html') || url.pathname.endsWith('/');
  const isDatabase = url.pathname.endsWith('/cultivar-database.json');

  const isManager = url.pathname.endsWith('/database-manager.html');

  if (isManager) {
    // Manager: network first so a published manager update is not hidden by an old cache entry.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(new Request(event.request, {cache: 'no-store'}));
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        await cache.put(event.request, response.clone());
        return response;
      } catch (error) {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        return new Response('De Database Manager kan niet worden geladen. Controleer je internetverbinding en probeer opnieuw.', {
          status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}
        });
      }
    })());
    return;
  }

  if (isDatabase) {
    // Database content can be published independently of the app shell.
    // Revalidate on every request so a newly published cultivar database is not
    // hidden behind a valid but outdated cache. Keep the last complete copy for offline use.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const request = new Request(event.request, {cache: 'no-cache'});
      try {
        const response = await fetch(request);
        if (await isCompleteDatabase(response)) {
          const cacheUrl = new URL(DATABASE_KEY, self.registration.scope);
          await cache.put(cacheUrl.href, response.clone());
          return response;
        }
        throw new Error('Database response is incomplete or invalid; cached copy retained.');
      } catch (error) {
        console.warn('Acer Atlas: database refresh failed; using last complete cached copy.', error);
        const cached = await cache.match(DATABASE_KEY);
        if (cached && await isCompleteDatabase(cached)) return cached;
        return new Response('De volledige Acer Atlas-database is nog niet beschikbaar. Controleer je internetverbinding en probeer opnieuw.', {
          status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}
        });
      }
    })());
    return;
  }

  if (isAppDocument) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(new Request(event.request, {cache: 'no-store'}));
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        await cache.put(event.request.mode === 'navigate' || url.pathname.endsWith('/') ? './' : './index.html', response.clone());
        return response;
      } catch (error) {
        const fallback = await cache.match(event.request.mode === 'navigate' || url.pathname.endsWith('/') ? './' : './index.html');
        if (fallback) return fallback;
        return new Response('Acer Atlas kan niet worden bijgewerkt. Controleer je internetverbinding en probeer opnieuw.', {
          status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}
        });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request);
    if (cached) return cached;
    const response = await fetch(event.request);
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  })());
});
