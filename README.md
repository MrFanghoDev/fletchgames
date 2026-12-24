# FletchGames

[![Ouvrir l'appli](https://img.shields.io/badge/GitHub%20Pages-Ouvrir%20l%27appli-d1a13d?logo=github)](https://mrfanghodev.github.io/fletchgames/)

**[Ouvrir l'appli](https://mrfanghodev.github.io/fletchgames/) / [Open the app](https://mrfanghodev.github.io/fletchgames/)**

Mini-jeux d'entraînement au tir à l'arc, à plusieurs sur un seul
téléphone : Pétanque, Triangle, Killer, Bingo, Streak et Suivez-moi.
Vous jugez les tirs, l'appli compte les points.

*Archery training mini-games for several players sharing one phone:
Bowls, Triangle, Killer, Bingo, Streak and Follow Me. You judge the
shots, the app keeps score.*

Projet frère de [fletchapps](https://github.com/MrFanghoDev/fletchapps),
[fletchlog](https://github.com/MrFanghoDev/fletchlog),
[fletchscore](https://github.com/MrFanghoDev/fletchscore) et
[fletchtime](https://github.com/MrFanghoDev/fletchtime), portés par
[Les Aigles 77 / Archers Libres de Fontaine-le-Port](https://github.com/MrFanghoDev).

## Statut

Utilisable. Voir les [Releases](https://github.com/MrFanghoDev/fletchgames/releases)
pour l'historique des versions, et les
[Issues](https://github.com/MrFanghoDev/fletchgames/issues) pour la suite.

## Ce que c'est

Une Progressive Web App (PWA) installable sur téléphone, qui fonctionne
hors connexion une fois ouverte. Pas de compte, pas de
serveur : les joueurs et l'historique des parties restent sur
l'appareil. Il n'y a pas encore d'export : changer de téléphone fait
perdre l'historique.

Il faut au moins 2 joueurs, 3 pour Suivez-moi.

[Installer l'appli et garder ses données](https://mrfanghodev.github.io/fletchgames/aide.html)
(Android et iPhone ; essayée surtout sur Android).

## Faire tourner en local

Aucune installation ni build nécessaire (JS/HTML/CSS simple), mais la
page doit être servie par un petit serveur local, pas ouverte
directement comme fichier :

```bash
git clone https://github.com/MrFanghoDev/fletchgames.git
cd fletchgames
python3 -m http.server 8080
# puis ouvrir http://localhost:8080/ dans un navigateur
```

Tests des règles des jeux (Node 22.7 ou plus récent, aucune dépendance) :

```bash
node --test tests/*.test.mjs
```

## Licence

[GPLv3](LICENSE).

---

Développé pour / Built for les Archers Libres de Fontaine-le-Port --
[@MrFanghoDev](https://github.com/MrFanghoDev) -- [Licence GPLv3 / GPLv3 License](https://github.com/MrFanghoDev/fletchgames/blob/main/LICENSE)
