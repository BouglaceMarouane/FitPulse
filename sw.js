/**
 * sw.js — Service worker for the offline mode (bonus).
 * Strategy "network first": we always try the network (fresh files),
 * and if there is no connection we answer with the cached copy.
 */
const CACHE = 'fitpulse-v33';

const ASSETS = [
  './',
  'index.html',
  'login.html',
  'app.html',
  'manifest.json',
  'assets/css/base.css',
  'assets/css/app.css',
  'assets/css/login.css',
  'assets/css/landing.css',
  'assets/vendor/bootstrap-icons/bootstrap-icons.min.css',
  'assets/vendor/bootstrap-icons/fonts/bootstrap-icons.woff2',
  'assets/vendor/sweetalert2/sweetalert2.min.css',
  'assets/vendor/sweetalert2/sweetalert2.min.js',
  'assets/vendor/chartjs/chart.umd.min.js',
  'assets/fonts/bebas-neue-400.woff2',
  'assets/fonts/inter-var.woff2',
  'assets/fonts/cairo-var-arabic.woff2',
  'assets/fonts/cairo-var-latin.woff2',
  'assets/images/favicon.png',
  'assets/images/logo.png',
  'assets/images/logo-mark.png',
  'assets/images/hero.jpg',
  'assets/images/login.jpg',
  'assets/images/dashboard-promo.jpg',
  'js/app.js',
  'js/core/auth.js',
  'js/core/db.js',
  'js/core/i18n.js',
  'js/core/palette.js',
  'js/core/router.js',
  'js/core/storage.js',
  'js/core/theme.js',
  'js/core/ui.js',
  'js/core/utils.js',
  'js/core/validator.js',
  'js/i18n/fr.js',
  'js/i18n/en.js',
  'js/i18n/ar.js',
  'js/components/DataTable.js',
  'js/components/Modal.js',
  'js/components/LangSwitcher.js',
  'js/components/CustomSelect.js',
  'js/entities/helpers.js',
  'js/entities/members.js',
  'js/entities/coaches.js',
  'js/entities/classes.js',
  'js/entities/subscriptions.js',
  'js/entities/equipment.js',
  'js/entities/requests.js',
  'js/pages/DashboardPage.js',
  'js/pages/EntityPage.js',
  'js/pages/landing.js',
  'js/pages/login.js',
  'data/members.json',
  'data/coaches.json',
  'data/classes.json',
  'data/subscriptions.json',
  'data/equipment.json',
  'data/requests.json',
];

// Install: put the main files in the cache
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

// Activate: delete old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Fetch: network first, cache as a fallback (and keep the cache up to date)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin)) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
