/* Stockage local -- même wrapper minimal au-dessus d'IndexedDB que
 * fletchlog/storage.js (API brute suffit, pas de lib ajoutée pour ça,
 * voir CLAUDE.md global "Dépendances -- principe partagé").
 *
 * Deux stores :
 *
 * "joueurs" -- { id, nom }
 *   Mémorisés d'une partie à l'autre pour ne pas retaper les noms --
 *   seule chose vraiment persistante d'une partie à l'autre. Les
 *   équipes, elles, sont recomposées à chaque partie (voir jouer.js) à
 *   partir de ce vivier de joueurs, pas sauvegardées comme entités à
 *   part -- une composition d'équipe n'a de sens que pour la partie du
 *   jour, pas de "gérer mes équipes" séparé pour l'instant (à revoir
 *   si l'usage réel montre que c'est pénible).
 *
 * "parties" -- une partie terminée (historique) :
 *   {
 *     id, jeuId,                    ex. "petanque"
 *     date            string        jour de la partie, AAAA-MM-JJ
 *     termineeLe       string        horodatage ISO de fin
 *     participants: [{
 *       id, type: "equipe"|"joueur", nom               -- nom au moment
 *         de la partie (snapshot -- une partie passée reste lisible même
 *         si l'équipe/le joueur est ensuite renommé ou supprimé)
 *       joueurs?: [{ id, nom, fleches }]   -- si l'unité du jeu est
 *         l'équipe (voir configParticipant dans le moteur), composition
 *         au moment de la partie
 *     }],
 *     manches: [{ participantId, points }]   -- historique manche par
 *       manche, dans l'ordre joué
 *     classement: [{ participantId, nom, points, rang }]  -- résultat
 *       final, déjà trié (rang 1 = vainqueur)
 *   }
 *
 * Pas de photoId/blob ici contrairement à FletchLog -- rien à stocker
 * de ce type pour l'instant.
 */

// Date locale AAAA-MM-JJ. Pas toISOString(), qui donne la date UTC : la
// veille entre minuit et 1 h ou 2 h en France.
function dateDuJour() {
  const d = new Date();
  const deuxChiffres = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}`;
}

// ---- Partie en cours (issue #4) ---------------------------------------
// Une par jeu, dans localStorage et pas IndexedDB : l'écriture est
// immédiate, donc rien n'est perdu si la page se ferme juste après une
// saisie. Contenu décrit dans jouer.js (memoriserPartie()).
const PREFIXE_PARTIE_EN_COURS = "fletchgames_partie_";

function sauverPartieEnCours(jeuId, partie) {
  try {
    localStorage.setItem(PREFIXE_PARTIE_EN_COURS + jeuId, JSON.stringify(partie));
  } catch (erreur) {
    // Stockage plein ou refusé : la partie continue, sans reprise possible.
    console.warn("Partie en cours non mémorisée :", erreur);
  }
}

function lirePartieEnCours(jeuId) {
  try {
    return JSON.parse(localStorage.getItem(PREFIXE_PARTIE_EN_COURS + jeuId));
  } catch {
    return null;
  }
}

function effacerPartieEnCours(jeuId) {
  localStorage.removeItem(PREFIXE_PARTIE_EN_COURS + jeuId);
}

const DB_NOM = "fletchgames";
const DB_VERSION = 1;

function _ouvrirDB() {
  return new Promise((resolve, reject) => {
    const requete = indexedDB.open(DB_NOM, DB_VERSION);
    requete.onupgradeneeded = () => {
      const db = requete.result;
      if (!db.objectStoreNames.contains("joueurs")) {
        db.createObjectStore("joueurs", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("parties")) {
        const parties = db.createObjectStore("parties", { keyPath: "id" });
        parties.createIndex("jeuId", "jeuId");
      }
    };
    requete.onsuccess = () => {
      // Sans ça, un onglet resté ouvert bloquerait la prochaine montée
      // de DB_VERSION dans tous les autres.
      requete.result.onversionchange = () => requete.result.close();
      resolve(requete.result);
    };
    requete.onerror = () => reject(requete.error);
  });
}

// ---- Joueurs ---------------------------------------------------------

function ajouterJoueur(nom) {
  const nomPropre = (nom || "").trim();
  if (!nomPropre) return Promise.reject(new Error("Un joueur doit avoir un nom."));
  const joueur = { id: crypto.randomUUID(), nom: nomPropre };
  return _ouvrirDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction("joueurs", "readwrite");
        transaction.objectStore("joueurs").add(joueur);
        transaction.oncomplete = () => resolve(joueur);
        transaction.onerror = () => reject(transaction.error);
      })
  );
}

function listerJoueurs() {
  return _ouvrirDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const requete = db.transaction("joueurs", "readonly").objectStore("joueurs").getAll();
        requete.onsuccess = () => resolve(requete.result.sort((a, b) => a.nom.localeCompare(b.nom)));
        requete.onerror = () => reject(requete.error);
      })
  );
}

function supprimerJoueur(id) {
  return _ouvrirDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction("joueurs", "readwrite");
        transaction.objectStore("joueurs").delete(id);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      })
  );
}

// ---- Parties (historique) ---------------------------------------------

function enregistrerPartie(partie) {
  const complete = {
    id: crypto.randomUUID(),
    date: dateDuJour(),
    termineeLe: new Date().toISOString(),
    ...partie,
  };
  return _ouvrirDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction("parties", "readwrite");
        transaction.objectStore("parties").add(complete);
        transaction.oncomplete = () => resolve(complete);
        transaction.onerror = () => reject(transaction.error);
      })
  );
}

// Pour corriger la saisie qui vient de terminer une partie (issue #4).
function supprimerPartie(id) {
  return _ouvrirDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction("parties", "readwrite");
        transaction.objectStore("parties").delete(id);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      })
  );
}

// Vide entièrement les deux stores -- retour utilisateur (aide.html,
// section "Tes données"), un seul geste pour repartir de zéro plutôt
// que de supprimer les joueurs un par un (supprimerJoueur ci-dessus)
// ou d'attendre un export/import complet (pas construit pour
// l'instant, voir CLAUDE.md). Une seule transaction sur les deux
// stores -- soit les deux se vident, soit aucun (atomique).
function reinitialiserDonnees() {
  Object.keys(localStorage)
    .filter((cle) => cle.startsWith(PREFIXE_PARTIE_EN_COURS))
    .forEach((cle) => localStorage.removeItem(cle));
  return _ouvrirDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction(["joueurs", "parties"], "readwrite");
        transaction.objectStore("joueurs").clear();
        transaction.objectStore("parties").clear();
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      })
  );
}

function listerParties(jeuId) {
  return _ouvrirDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const store = db.transaction("parties", "readonly").objectStore("parties");
        const requete = jeuId ? store.index("jeuId").getAll(jeuId) : store.getAll();
        requete.onsuccess = () => resolve(requete.result.sort((a, b) => (a.termineeLe < b.termineeLe ? 1 : -1)));
        requete.onerror = () => reject(requete.error);
      })
  );
}
