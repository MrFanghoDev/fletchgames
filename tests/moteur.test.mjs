// Règles des jeux, sans navigateur : node --test tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { classer, parPoints } from "../moteur/classement.js";
import { listerJeux, obtenirJeu } from "../moteur/jeux/index.js";

const JOUEURS = ["Ana", "Bob", "Cle"].map((nom) => ({ id: nom, nom, joueurs: [{ nom, fleches: 3 }] }));

function etats(jeu, participants) {
  return Object.fromEntries(participants.map((p) => [p.id, jeu.etatInitial()]));
}

// Fige les états : appliquerManche() ne doit jamais les modifier sur
// place, l'annulation d'une saisie en dépend.
function appliquer(jeu, e, id, saisie) {
  Object.freeze(e[id]);
  if (e[id].cellulesMarquees) Object.freeze(e[id].cellulesMarquees);
  e[id] = jeu.appliquerManche(e[id], saisie);
}

const rangs = (jeu, participants, e) => jeu.classement(participants, e).map((x) => `${x.rang} ${x.nom}`);

test("classer : les ex æquo partagent le rang, le suivant en tient compte", () => {
  const r = classer([{ points: 1 }, { points: 5 }, { points: 5 }], parPoints);
  assert.deepEqual(r.map((x) => x.rang), [1, 1, 3]);
});

test("chaque jeu a ses textes dans les deux langues et un état initial à 0 point", () => {
  assert.equal(listerJeux().length, 6);
  for (const jeu of listerJeux()) {
    for (const champ of ["nom", "presentation", "regles"]) assert.ok(jeu[champ].fr.length && jeu[champ].en.length, `${jeu.id}.${champ}`);
    assert.equal(jeu.regles.fr.length, jeu.regles.en.length, jeu.id);
    assert.equal(jeu.etatInitial().points, 0, jeu.id);
  }
});

test("Pétanque : fin à 13 points, valeurs limitées au nombre de flèches", () => {
  const jeu = obtenirJeu("petanque");
  const e = etats(jeu, JOUEURS);
  assert.deepEqual(jeu.valeursPossibles(JOUEURS[0]), [1, 2, 3]);
  for (let i = 0; i < 4; i++) appliquer(jeu, e, "Bob", { points: 3 });
  assert.equal(jeu.estTerminee(e), false);
  appliquer(jeu, e, "Bob", { points: 1 });
  assert.equal(jeu.estTerminee(e), true);
  assert.deepEqual(rangs(jeu, JOUEURS, e), ["1 Bob", "2 Ana", "2 Cle"]);
});

test("Streak : bonus croissant, remis à zéro par une défaite", () => {
  const jeu = obtenirJeu("streak");
  const e = etats(jeu, JOUEURS);
  const points = [];
  for (const gagnant of [true, true, false, true]) {
    appliquer(jeu, e, "Ana", { gagnant });
    points.push(e.Ana.points);
  }
  assert.deepEqual(points, [1, 3, 3, 4]);
  for (let i = 0; i < 4; i++) appliquer(jeu, e, "Ana", { gagnant: true });
  assert.equal(jeu.estTerminee(e), true);
});

test("Triangle : les manches gagnées priment, le total départage", () => {
  const jeu = obtenirJeu("triangle");
  const e = etats(jeu, JOUEURS);
  for (let i = 0; i < 3; i++) {
    appliquer(jeu, e, "Ana", { points: 2, gagnant: true });
    appliquer(jeu, e, "Bob", { points: i === 0 ? 3 : 2, gagnant: true });
    appliquer(jeu, e, "Cle", { points: 50, gagnant: false });
  }
  assert.equal(jeu.estTerminee(e), true);
  assert.deepEqual(rangs(jeu, JOUEURS, e), ["1 Bob", "2 Ana", "3 Cle"]);
});

test("Killer : le survivant gagne devant ceux éliminés à la même manche", () => {
  const jeu = obtenirJeu("killer");
  const e = etats(jeu, JOUEURS);
  for (let n = 1; n <= 3; n++) for (const p of JOUEURS) appliquer(jeu, e, p.id, { perdant: p.id !== "Cle", numeroManche: n });
  assert.equal(jeu.estTerminee(e), true);
  assert.deepEqual(rangs(jeu, JOUEURS, e), ["1 Cle", "2 Ana", "2 Bob"]);
});

test("Killer : derniers éliminés ensemble, ex æquo", () => {
  const jeu = obtenirJeu("killer");
  const e = etats(jeu, JOUEURS);
  for (let n = 1; n <= 3; n++) for (const p of JOUEURS) appliquer(jeu, e, p.id, { perdant: true, numeroManche: n });
  assert.deepEqual(rangs(jeu, JOUEURS, e), ["1 Ana", "1 Bob", "1 Cle"]);
});

test("Bingo : lignes, colonnes et diagonales, et rien d'autre", () => {
  const jeu = obtenirJeu("bingo");
  const complete = (valeurs) => {
    const e = etats(jeu, JOUEURS);
    for (const points of valeurs) appliquer(jeu, e, "Ana", { points });
    return jeu.estTerminee(e);
  };
  for (const ligne of [[1, 2, 3], [4, 5, 6], [7, 8, 9], [1, 4, 7], [2, 5, 8], [3, 6, 9], [1, 5, 9], [3, 5, 7]]) assert.ok(complete(ligne), String(ligne));
  assert.equal(complete([1, 2, 4, 6, 8, 9]), false);
});

test("Bingo : 0, hors grille ou case déjà cochée sans effet ; même tour, ex æquo", () => {
  const jeu = obtenirJeu("bingo");
  const e = etats(jeu, JOUEURS);
  for (const points of [0, 10, 9, 9]) appliquer(jeu, e, "Ana", { points });
  assert.deepEqual(e.Ana.cellulesMarquees, [9]);
  for (const points of [5, 1]) appliquer(jeu, e, "Ana", { points });
  for (const points of [4, 1, 2, 3]) appliquer(jeu, e, "Bob", { points });
  assert.deepEqual(rangs(jeu, JOUEURS, e), ["1 Ana", "1 Bob", "3 Cle"]);
});

test("Suivez-moi : 3 joueurs minimum, égalité de manches ex æquo", () => {
  const jeu = obtenirJeu("suivezmoi");
  assert.equal(jeu.minParticipants, 3);
  const e = etats(jeu, JOUEURS);
  appliquer(jeu, e, "Ana", { pointManche: true });
  for (const p of JOUEURS) e[p.id] = jeu.finaliserManche(e[p.id], { mancheGagnee: p.id !== "Cle" });
  assert.equal(e.Ana.pointsManche, 0);
  assert.deepEqual(rangs(jeu, JOUEURS, e), ["1 Ana", "1 Bob", "3 Cle"]);
});
