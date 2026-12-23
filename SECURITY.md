# Politique de sécurité

*[English version below](#security-policy)*

## Portée

FletchGames n'a **aucun serveur** : c'est une Progressive Web App
statique (HTML/CSS/JS, hébergée sur GitHub Pages). Les joueurs et les
parties restent sur l'appareil (IndexedDB et `localStorage`).

Dans le périmètre :
- Injection de script (XSS) via un nom de joueur ou d'équipe
- Le service worker (`sw.js`) servant une ressource inattendue, ou un
  cache empoisonné
- Toute fuite de données vers un tiers

Hors périmètre (comportement attendu) :
- **Absence d'authentification** : quiconque a accès au téléphone
  déverrouillé a accès aux parties, comme pour toute appli locale

## Données personnelles (RGPD)

FletchGames ne collecte et ne transmet aucune donnée : pas de compte,
pas de télémétrie. Les noms saisis restent sur l'appareil et se
suppriment depuis la page Aide (« Réinitialiser mes données »).

## Signaler une faille

**Ne pas** ouvrir d'Issue publique tant que la faille n'est pas
corrigée. Contacte le mainteneur :

- Via l'onglet **Security** du dépôt
  ([signaler une vulnérabilité](https://github.com/MrFanghoDev/fletchgames/security/advisories/new))
- Ou par le contact indiqué sur son profil GitHub

Indique les étapes pour reproduire, la version (en bas des pages) et
l'impact tel que tu le vois.

Projet de club : pas de délai garanti, mais chaque signalement est pris
au sérieux. Une faille corrigée est documentée dans les notes de version,
avec crédit à qui l'a signalée si souhaité.

---

# Security Policy

## Scope

FletchGames has **no server**: it is a static Progressive Web App
(HTML/CSS/JS, hosted on GitHub Pages). Players and games stay on the
device (IndexedDB and `localStorage`).

In scope:
- Script injection (XSS) via a player or team name
- The service worker (`sw.js`) serving an unexpected resource, or a
  poisoned cache
- Any data leak to a third party

Out of scope (expected behavior):
- **No authentication**: anyone with access to the unlocked phone can see
  the games, like any local app

## Personal data (GDPR)

FletchGames collects and transmits no data: no account, no telemetry.
Names stay on the device and can be deleted from the Help page ("Reset my
data").

## Reporting a vulnerability

**Do not** open a public Issue until the vulnerability is fixed. Contact
the maintainer:

- Via the repository's **Security** tab
  ([report a vulnerability](https://github.com/MrFanghoDev/fletchgames/security/advisories/new))
- Or through the contact listed on their GitHub profile

Please include steps to reproduce, the version (at the bottom of the
pages) and the impact as you see it.

This is a club project: no guaranteed response time, but every report is
taken seriously. Fixed vulnerabilities are documented in the release
notes, with credit to the reporter if desired.
