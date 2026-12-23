// Service worker de l'app shell -- cache-first sur les fichiers
// statiques, pour un fonctionnement hors ligne après un premier
// chargement. Même patron que fletchlog/sw.js, sans le cache de
// tuiles OSM (pas de carte ici).

// Remplacé à la publication par le nom de la version (voir
// outils/preparer_site.py) : plus rien à changer à la main ici.
const CACHE_NAME = "fletchgames-shell-dev";
const FICHIERS_A_METTRE_EN_CACHE = [
  "./",
  "./index.html",
  "./jouer.html",
  "./aide.html",
  "./theme.css",
  "./theme.js",
  "./i18n.js",
  "./sw-register.js",
  "./version.js",
  "./storage.js",
  "./retour.js",
  "./accueil.js",
  "./jouer.js",
  "./moteur/classement.js",
  "./moteur/jeux/index.js",
  "./moteur/jeux/petanque.js",
  "./moteur/jeux/triangle.js",
  "./moteur/jeux/killer.js",
  "./moteur/jeux/bingo.js",
  "./moteur/jeux/streak.js",
  "./moteur/jeux/suivezmoi.js",
  "./manifest.json",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
];

self.addEventListener("install", (evenement) => {
  evenement.waitUntil(
    caches
      .open(CACHE_NAME)
      // "reload" : sans passer par le cache du navigateur, qui pourrait
      // rendre une page de la version précédente à côté des nouveaux
      // fichiers (GitHub Pages autorise 10 minutes).
      .then((cache) => cache.addAll(FICHIERS_A_METTRE_EN_CACHE.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

// Toutes les applis Fletch partagent l'adresse mrfanghodev.github.io,
// donc le même espace de caches : le nettoyage ne doit viser QUE les
// caches portant ce préfixe (issue #2).
const PREFIXE_CACHE = "fletchgames-shell-";

self.addEventListener("activate", (evenement) => {
  evenement.waitUntil(
    caches
      .keys()
      .then((noms) => Promise.all(noms.filter((nom) => nom.startsWith(PREFIXE_CACHE) && nom !== CACHE_NAME).map((nom) => caches.delete(nom))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evenement) => {
  if (evenement.request.method !== "GET") return;

  // jouer.html est demandée avec "?jeu=..." mais mise en cache sans :
  // ignorer les paramètres pour les pages, sinon aucun jeu ne s'ouvre
  // hors ligne (issue #2).
  const options = { ignoreSearch: evenement.request.mode === "navigate" };
  evenement.respondWith(
    caches.match(evenement.request, options).then((reponseEnCache) => {
      if (reponseEnCache) return reponseEnCache;
      return fetch(evenement.request).catch(() => {
        if (evenement.request.mode === "navigate") {
          return caches.match("./index.html");
        }
        throw new Error("Ressource indisponible hors ligne et absente du cache.");
      });
    })
  );
});
