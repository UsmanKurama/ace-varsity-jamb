/* ========================================
   ACE JAMB — SERVICE WORKER
   Production PWA caching layer.

   Rules this file lives by:
   1. Never intercept Supabase requests (auth, DB reads/writes,
      realtime) — those always go straight to the network.
   2. Never cache non-GET requests.
   3. HTML pages: network-first, so users always get the latest
      content when online, with a cached copy (or offline.html)
      as fallback when they're not.
   4. Static assets (css/js/fonts/icons/CDN libs): stale-while-
      revalidate, so repeat visits on slow Nigerian connections
      feel instant while still picking up updates in the background.
   5. Safe, opt-in updates: a new service worker waits until the
      page explicitly asks it to activate (see pwa.js), instead of
      silently swapping code out from under an in-progress CBT
      session.
   ======================================== */

'use strict';

// Bump this on every deploy that changes cached files — it busts
// all the caches below via the activate handler.
const CACHE_VERSION = 'v1';
const STATIC_CACHE = `acejamb-static-${CACHE_VERSION}`;
const PAGES_CACHE = `acejamb-pages-${CACHE_VERSION}`;
const RUNTIME_CACHE = `acejamb-runtime-${CACHE_VERSION}`;
const ALL_CACHES = [STATIC_CACHE, PAGES_CACHE, RUNTIME_CACHE];

const OFFLINE_URL = '/offline.html';

// Minimal, high-value app shell. Kept small on purpose — this is
// downloaded on install, and JAMB students are often on limited
// data plans.
const APP_SHELL = [
  '/',
  OFFLINE_URL,
  '/css/main-style.css',
  '/css/animations.css',
  '/components/components.css',
  '/components/components.js',
  '/components/navbar.html',
  '/components/footer.html',
  '/components/footer.js',
  '/js/supabase-client.js',
  '/js/auth.js',
  '/js/pwa.js',
  '/assets/images/favicon/favicon.ico',
  '/assets/images/favicon/favicon-16x16.png',
  '/assets/images/favicon/favicon-32x32.png',
  '/assets/images/favicon/android-chrome-192x192.png',
  '/assets/images/favicon/android-chrome-512x512.png',
  '/assets/images/favicon/site.webmanifest'
];

// Hosts that must NEVER be served from cache or intercepted —
// auth, database reads/writes, realtime, storage. Anything here
// is passed straight through to the network untouched.
const NEVER_INTERCEPT_HOSTS = [
  'supabase.co',
  'supabase.in'
];

// Cross-origin hosts that are safe to cache (static libraries,
// fonts, icon fonts). Long-lived, rarely-changing assets.
const RUNTIME_CACHEABLE_HOSTS = [
  'cdn.jsdelivr.net',
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

/* ---------------------------------------- */
/* INSTALL — precache the app shell         */
/* ---------------------------------------- */
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      // addAll fails the whole batch if one request fails, so we
      // add resiliently instead — one bad asset shouldn't block
      // the rest of the shell from installing.
      await Promise.all(
        APP_SHELL.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'no-cache' });
            if (response.ok) await cache.put(url, response);
          } catch (err) {
            console.warn('[SW] Failed to precache', url, err);
          }
        })
      );
      // Do NOT call skipWaiting() here. A new SW should sit in
      // "waiting" until the visitor's page tells it to take over
      // (via pwa.js), so we don't yank code out from under an
      // active practice session or exam timer.
    })()
  );
});

/* ---------------------------------------- */
/* ACTIVATE — clean up old cache versions   */
/* ---------------------------------------- */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith('acejamb-') && !ALL_CACHES.includes(name))
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

/* ---------------------------------------- */
/* MESSAGE — manual "activate now" trigger  */
/* ---------------------------------------- */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

/* ---------------------------------------- */
/* Helpers                                  */
/* ---------------------------------------- */
function isNeverIntercept(url) {
  return NEVER_INTERCEPT_HOSTS.some((host) => url.hostname.endsWith(host));
}

function isRuntimeCacheable(url) {
  return RUNTIME_CACHEABLE_HOSTS.some((host) => url.hostname === host);
}

function isAuthOrSensitive(request) {
  // Belt-and-braces: never cache anything that carries a bearer
  // token or credentials, even on our own origin. (Login/register
  // *pages* are plain static HTML and are fine to cache as shell —
  // it's only token-bearing calls we exclude here.)
  return request.headers.has('Authorization');
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGES_CACHE);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) {
      cache.put(request, fresh.clone());
    }
    return fresh;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
    const shellCache = await caches.open(STATIC_CACHE);
    const offline = await shellCache.match(OFFLINE_URL);
    return offline || Response.error();
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const networkFetch = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  // Serve cached copy instantly if we have one; otherwise wait on
  // the network. Either way, the cache gets refreshed in the
  // background for next time.
  return cached || (await networkFetch) || Response.error();
}

/* ---------------------------------------- */
/* FETCH                                    */
/* ---------------------------------------- */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. Only ever handle GET — never intercept POST/PUT/PATCH/DELETE
  //    (form submissions, Supabase writes, exam answer saves, etc).
  if (request.method !== 'GET') return;

  // 2. Never touch Supabase (auth, DB, realtime, storage) or any
  //    request carrying an auth token. Let the network handle it.
  if (isNeverIntercept(url) || isAuthOrSensitive(request)) return;

  // 3. Chrome extensions, dev tools, etc.
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  const isSameOrigin = url.origin === self.location.origin;

  // 4. Page navigations: network-first, offline.html fallback.
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
    return;
  }

  // 5. Our own static assets: stale-while-revalidate.
  if (isSameOrigin) {
    const cacheableSameOrigin =
      url.pathname.startsWith('/css/') ||
      url.pathname.startsWith('/js/') ||
      url.pathname.startsWith('/components/') ||
      url.pathname.startsWith('/assets/');

    if (cacheableSameOrigin) {
      event.respondWith(staleWhileRevalidate(request, STATIC_CACHE));
    }
    // Anything else same-origin (e.g. API-like JSON endpoints we
    // don't know about) — pass straight through, untouched.
    return;
  }

  // 6. Known-safe cross-origin CDN assets: stale-while-revalidate.
  if (isRuntimeCacheable(url)) {
    event.respondWith(staleWhileRevalidate(request, RUNTIME_CACHE));
    return;
  }

  // 7. Everything else cross-origin (Google Maps embed, etc.) —
  //    leave completely untouched.
});
