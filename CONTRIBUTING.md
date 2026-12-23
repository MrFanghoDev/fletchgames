# Contribuer à FletchGames

*[English version below](#contributing-to-fletchgames)*

Merci de t'intéresser à FletchGames ! C'est un projet de club (Les Aigles
77 / Archers Libres de Fontaine-le-Port), publié sous licence
[GPLv3](LICENSE). Pas de pression, pas d'attente de réactivité immédiate.

## Signaler un bug ou proposer un jeu

Passe par les [Issues](https://github.com/MrFanghoDev/fletchgames/issues).
Pour un bug, précise ce que tu as fait, ce que tu attendais, ce qui s'est
passé, le jeu concerné, ton téléphone et la version (en bas des pages).
Pour un jeu, décris les règles, la fin de partie et le cas d'égalité.

## Proposer un changement de code

1. **Fork** le dépôt et crée une branche
2. Fais tes changements (JS/HTML/CSS simple, aucun build)
3. Vérifie-les : `node --test tests/*.test.mjs` pour les règles, et un
   vrai navigateur pour l'interface (`python3 -m http.server 8080`)
4. Ouvre une **Pull Request** vers `main`, en expliquant le *pourquoi*

À vérifier aussi : le mode hors ligne, les thèmes clair et sombre, les
deux langues. Augmente `CACHE_NAME` dans `sw.js` dès qu'un fichier de
l'appli change, sinon les téléphones gardent l'ancien.

Un jeu est un module de `moteur/jeux/`. Le [CLAUDE.md](CLAUDE.md) décrit
ce qu'il doit contenir et les pièges déjà rencontrés.

---

# Contributing to FletchGames

Thanks for your interest in FletchGames! This is a club project (Les
Aigles 77 / Archers Libres de Fontaine-le-Port), published under the
[GPLv3](LICENSE) license. No pressure, no expectation of instant replies.

## Reporting a bug or suggesting a game

Use [Issues](https://github.com/MrFanghoDev/fletchgames/issues). For a
bug, tell us what you did, what you expected, what happened, which game,
your phone and the version (at the bottom of the pages). For a game,
describe the rules, how it ends and what happens on a tie.

## Proposing a code change

1. **Fork** the repository and create a branch
2. Make your changes (plain JS/HTML/CSS, no build)
3. Check them: `node --test tests/*.test.mjs` for the rules, and a real
   browser for the interface (`python3 -m http.server 8080`)
4. Open a **Pull Request** against `main`, explaining the *why*

Also check offline mode, light and dark themes, and both languages. Bump
`CACHE_NAME` in `sw.js` whenever an app file changes, otherwise phones
keep the old one.

A game is a module in `moteur/jeux/`. [CLAUDE.md](CLAUDE.md) (in French)
describes what it must contain and known pitfalls.
