/* Service worker — Fadâ'il as-Salât (lecture hors connexion)
   Fichier généré automatiquement : ne pas modifier à la main la liste ni la version. */
'use strict';
const VERSION = '6a43312b8e86';
const PREFIXE = 'fadail-as-salat-';
const CACHE = PREFIXE + VERSION;
const FICHIERS = [
  "./",
  "./01-presentation.html",
  "./02-preambule.html",
  "./03-rang-de-la-priere.html",
  "./04-merites-de-la-priere.html",
  "./05-statut-de-celui-qui-delaisse.html",
  "./06-preuves-de-la-sunna.html",
  "./07-commentaire-ibn-baz.html",
  "./assets/icons/apple-touch-icon.png",
  "./assets/icons/favicon-32.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-192.png",
  "./assets/icons/icon-maskable-512.png",
  "./fonts/LICENSE-amiri.txt",
  "./fonts/LICENSE-eb-garamond.txt",
  "./fonts/amiri-arabic-400-italic.woff2",
  "./fonts/amiri-arabic-400-normal.woff2",
  "./fonts/amiri-arabic-700-normal.woff2",
  "./fonts/amiri-latin-400-italic.woff2",
  "./fonts/amiri-latin-400-normal.woff2",
  "./fonts/amiri-latin-700-normal.woff2",
  "./fonts/amiri-latin-ext-400-italic.woff2",
  "./fonts/amiri-latin-ext-400-normal.woff2",
  "./fonts/amiri-latin-ext-700-normal.woff2",
  "./fonts/eb-garamond-latin-400-italic.woff2",
  "./fonts/eb-garamond-latin-400-normal.woff2",
  "./fonts/eb-garamond-latin-600-normal.woff2",
  "./fonts/eb-garamond-latin-ext-400-italic.woff2",
  "./fonts/eb-garamond-latin-ext-400-normal.woff2",
  "./fonts/eb-garamond-latin-ext-600-normal.woff2",
  "./fonts/fonts.css",
  "./index.html",
  "./introduction.html",
  "./manifest.webmanifest",
  "./script.js",
  "./style.css",
  "./sw.js"
];
const OPTS = { ignoreSearch: true, ignoreVary: true };

const urlAbs = (f) => new URL(f, self.registration.scope).href;
const PORTEE = new URL(self.registration.scope).pathname;

async function diffuser(message) {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  clients.forEach((c) => c.postMessage(message));
}

// Une réponse issue d'une redirection ne peut pas servir à afficher une page : on en fait une copie « propre »
async function propre(rep) {
  if (!rep || !rep.redirected) return rep;
  const corps = await rep.blob();
  return new Response(corps, { status: rep.status, statusText: rep.statusText, headers: rep.headers });
}

// Caches des versions précédentes de CE livre (jamais ceux des autres sites du même domaine)
async function anciensCaches() {
  return (await caches.keys()).filter((n) => n.startsWith(PREFIXE) && n !== CACHE);
}
async function chercherAilleurs(cle) {
  for (const n of await anciensCaches()) {
    const r = await (await caches.open(n)).match(cle, OPTS);
    if (r) return r;
  }
  return null;
}

async function etat() {
  const cache = await caches.open(CACHE);
  let presents = 0;
  for (const f of FICHIERS) if (await cache.match(urlAbs(f), OPTS)) presents++;
  return { type: 'pwa-etat', presents, total: FICHIERS.length, version: VERSION };
}

// Les anciennes versions ne sont supprimées qu'une fois la nouvelle COMPLÈTE
async function nettoyer() {
  const e = await etat();
  if (e.presents < e.total) return e;
  await Promise.all((await anciensCaches()).map((n) => caches.delete(n)));
  return e;
}

// Ajoute au cache les fichiers manquants, un par un : un échec n'empêche pas les autres
let remplissage = null;
function remplir() {
  if (remplissage) return remplissage;
  remplissage = (async () => {
    const cache = await caches.open(CACHE);
    let fait = 0, echecs = 0;
    const total = FICHIERS.length;
    const file = FICHIERS.slice();
    async function ouvrier() {
      while (file.length) {
        const f = file.shift();
        try {
          if (!(await cache.match(urlAbs(f), OPTS))) {
            const rep = await fetch(new Request(urlAbs(f), { cache: 'reload' }));
            if (!rep.ok) throw new Error(String(rep.status));
            await cache.put(urlAbs(f), await propre(rep));
          }
        } catch (e) { echecs++; }
        fait++;
        diffuser({ type: 'pwa-progression', fait, total, echecs });
      }
    }
    await Promise.all([ouvrier(), ouvrier(), ouvrier(), ouvrier()]);
    const e = await nettoyer();
    diffuser(e);
    return e;
  })().finally(() => { remplissage = null; });
  return remplissage;
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(remplir());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    diffuser(await nettoyer());
  })());
});

self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'pwa-etat') return;
  const travail = (async () => {
    let e = await etat();
    if (e.presents < e.total) e = await remplir();   // reprise si un fichier manque (échec réseau, cache effacé…)
    if (event.source) event.source.postMessage(e);
  })();
  if (event.waitUntil) event.waitUntil(travail);
});

// Cache d'abord, puis réseau, puis anciennes versions ; paramètres d'URL ignorés ; ce qui vient du réseau est mis en cache
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(PORTEE)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const trouve = await cache.match(req, OPTS);
    if (trouve) return propre(trouve);
    try {
      const rep = await fetch(req);
      if (rep.ok && rep.type === 'basic') {
        const copie = await propre(rep.clone());
        url.search = ''; url.hash = '';
        cache.put(url.href, copie).catch(() => {});
      }
      return rep;
    } catch (err) {
      const ancien = await chercherAilleurs(req);
      if (ancien) return propre(ancien);
      // Hors ligne : toute page inconnue renvoie vers l'accueil
      if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
        return Response.redirect(urlAbs('./index.html'), 302);
      }
      return Response.error();
    }
  })());
});
