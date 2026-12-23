/* Page de jeu -- écran règles, mise en place (participants), déroulé de
 * la partie, puis résultat final. Un seul module pour les 4 écrans :
 * pas de routage, juste des <section> qu'on montre/masque (voir
 * jouer.html, .ecran[hidden]).
 *
 * Deux modeSaisie câblés ici :
 * - "vainqueur-plus-valeur" (Pétanque) : on désigne le vainqueur de la
 *   manche, puis sa valeur parmi jeu.valeursPossibles(participant).
 *   Les autres participants ne saisissent rien pour cette manche.
 * - "score-chacun-son-tour" (Triangle) : CHAQUE participant saisit son
 *   propre score à tour de rôle (nombre libre, pas de plage prédéfinie
 *   -- jeu.valeursPossibles n'est pas utilisé dans ce mode). Une fois
 *   tous les scores connus, le(s) participant(s) au score le plus haut
 *   remportent la manche (appliquerManche reçoit saisie.gagnant).
 * - "perdant-de-la-manche" (Killer) : on désigne le(s) PERDANT(S) de la
 *   manche parmi les participants encore en vie (sélection multiple,
 *   boutons à bascule -- égalité possible), pas un vainqueur. Chaque
 *   participant encore en vie reçoit appliquerManche(etat,
 *   {perdant, numeroManche}), qu'il soit désigné ou non.
 * D'autres modes prévus au contrat du moteur (clavier fixe, boutons
 * fixes) seront ajoutés quand un jeu les utilisera réellement, pas
 * avant (voir CLAUDE.md, principe "pas de code pour un besoin
 * hypothétique").
 *
 * Individuel vs équipe (jeu.modesParticipant) -- un participant a
 * TOUJOURS la même forme côté moteur ({id, nom, joueurs:[...]}), que le
 * joueur ait choisi de jouer seul ou en équipe : en individuel,
 * `equipes` (le tableau ci-dessous, gardé sous ce nom même s'il
 * contient des joueurs seuls -- même structure, pas la peine de
 * dupliquer l'état) reçoit directement des participants à un seul
 * membre, sans étape de nommage d'équipe. Voir choisirMode() et
 * ajouterJoueurIndividuel().
 */
import { obtenirJeu } from "./moteur/jeux/index.js";

let currentLanguage = localStorage.getItem("fletchgames_lang") || "fr";

const params = new URLSearchParams(location.search);
const jeu = obtenirJeu(params.get("jeu"));

let etape = "regles"; // "regles" | "setup" | "jeu" | "fin"
let modeParticipant = null; // "individuel" | "equipe" -- choisi une fois par partie
let equipes = [];
let equipeEnCours = null;
let joueursConnus = [];
let etatsParParticipant = {};
let manches = [];
let vainqueurManche = null;
let classementFinal = null;

// "score-chacun-son-tour" (voir plus haut) -- état de la manche en
// cours de saisie : chaque participant répond l'un après l'autre.
let indexScoreCourant = 0;
let scoresMancheEnCours = {};

// "perdant-de-la-manche" (voir plus haut) -- numéro de la manche en
// cours (utilisé par killer.js pour dater le score d'un participant),
// et sélection en cours (ids des participants désignés perdants).
let numeroManche = 1;
let perdantsSelectionnes = new Set();

// configPartie (voir plus haut) -- valeur choisie à la mise en place
// pour toute la partie (ex. nombre de manches), pas par participant.
let configPartieValeur = null;

// "suivre-le-repere" (voir plus haut, suivezmoi.js) -- un tireur de
// référence différent à chaque tour (tourCourant = son index dans
// `equipes`), autant de tours qu'il y a de participants par manche ;
// manchesJouees compte les manches déjà terminées (comparé à
// configPartieValeur pour savoir quand arrêter la partie -- cette
// comparaison vit ici, pas dans jeu.estTerminee, voir suivezmoi.js).
let tourCourant = 0;
let manchesJouees = 0;
let plusProchesSelectionnes = new Set();

// Annulation et reprise (issue #4) -- `historique` empile l'état d'avant
// chaque saisie : "Annuler la dernière saisie" dépile. Le tout est
// mémorisé à chaque étape pour survivre à un rechargement de la page.
let historique = [];
let partieEnregistreeId = null; // dans l'historique des parties, une fois terminée
let ajoutEnCours = false;
const VERSION_PARTIE_EN_COURS = 1;

// Tout ce qui change au fil des saisies. `manches` ne fait que
// s'allonger : sa longueur suffit. Les états de joueurs ne sont jamais
// modifiés sur place (appliquerManche() renvoie un nouvel objet), une
// copie de surface convient donc.
function etatCourant() {
  return {
    etats: { ...etatsParParticipant },
    nbManches: manches.length,
    indexScoreCourant,
    scoresMancheEnCours: { ...scoresMancheEnCours },
    numeroManche,
    tourCourant,
    manchesJouees,
  };
}

function restaurerEtat(etat) {
  etatsParParticipant = { ...etat.etats };
  manches = manches.slice(0, etat.nbManches);
  indexScoreCourant = etat.indexScoreCourant;
  scoresMancheEnCours = { ...etat.scoresMancheEnCours };
  numeroManche = etat.numeroManche;
  tourCourant = etat.tourCourant;
  manchesJouees = etat.manchesJouees;
  vainqueurManche = null;
  perdantsSelectionnes = new Set();
  plusProchesSelectionnes = new Set();
}

function memoriserPartie() {
  sauverPartieEnCours(jeu.id, {
    version: VERSION_PARTIE_EN_COURS,
    modeParticipant,
    equipes,
    configPartieValeur,
    manches,
    historique,
    etat: etatCourant(),
  });
}

function partieAReprendre() {
  const partie = lirePartieEnCours(jeu.id);
  return partie && partie.version === VERSION_PARTIE_EN_COURS ? partie : null;
}

function rendreReprise() {
  const partie = partieAReprendre();
  document.getElementById("reprise").hidden = !partie;
  if (!partie) return;
  document.getElementById("reprise-resume").textContent = jeu
    .classement(partie.equipes, partie.etat.etats)
    .map((e) => `${e.nom} ${jeu.afficheVies ? e.vies : e.points}`)
    .join(" · ");
}

function reprendrePartie() {
  const partie = partieAReprendre();
  if (!partie) return;
  ({ modeParticipant, equipes, configPartieValeur, manches, historique } = partie);
  restaurerEtat(partie.etat);
  etape = "jeu";
  afficherEcran("ecran-jeu");
  rendreJeu();
}

// À appeler au début de chaque saisie. Renvoie false si la partie est
// déjà finie : un double appui sur le dernier point l'enregistrait en
// double.
function debuterSaisie() {
  if (etape !== "jeu") return false;
  historique.push(etatCourant());
  return true;
}

// À appeler à la fin de chaque saisie.
function acheverSaisie(terminee) {
  if (terminee) {
    terminerPartie();
    return;
  }
  memoriserPartie();
  rendreJeu();
}

function annulerDerniereSaisie() {
  if (etape !== "jeu" || historique.length === 0) return;
  restaurerEtat(historique.pop());
  memoriserPartie();
  rendreJeu();
}

// La saisie erronée peut être celle qui a terminé la partie : retirer
// alors aussi le résultat enregistré, sinon le palmarès resterait faux.
async function corrigerPartieTerminee() {
  if (etape !== "fin") return;
  etape = "correction";
  try {
    if (partieEnregistreeId) await supprimerPartie(partieEnregistreeId);
  } catch (erreur) {
    console.warn("Correction impossible :", erreur);
    etape = "fin";
    document.getElementById("fin-erreur").textContent = t(currentLanguage, "finCorrectionImpossible");
    return;
  }
  partieEnregistreeId = null;
  etape = "jeu";
  afficherEcran("ecran-jeu");
  annulerDerniereSaisie();
}

function nomJeu() {
  return jeu.nom[currentLanguage] || jeu.nom.fr;
}

function afficherEcran(id) {
  document.querySelectorAll(".ecran").forEach((el) => (el.hidden = el.id !== id));
  alignerRetour();
}

// Touche Retour (voir retour.js) : mise en place et partie reviennent aux
// règles. Rien n'est perdu : les joueurs déjà ajoutés restent, et la
// partie se reprend. Depuis l'écran de fin, Retour quitte le jeu.
const alignerRetour = window.installerRetour(
  () => (["setup", "jeu", "enregistrement", "correction"].includes(etape) ? 1 : 0),
  () => {
    if (etape !== "setup" && etape !== "jeu") return;
    vainqueurManche = null;
    etape = "regles";
    afficherEcran("ecran-regles");
    rendreRegles();
  }
);

// ---- Écran règles ------------------------------------------------------

function rendreRegles() {
  rendreReprise();
  const liste = document.getElementById("regles-liste");
  liste.innerHTML = "";
  const regles = jeu.regles[currentLanguage] || jeu.regles.fr;
  for (const ligne of regles) {
    const li = document.createElement("li");
    li.textContent = ligne;
    liste.appendChild(li);
  }

  const section = document.getElementById("regles-variantes-section");
  const variantes = jeu.variantes ? jeu.variantes[currentLanguage] || jeu.variantes.fr : null;
  section.hidden = !variantes || variantes.length === 0;
  if (variantes) {
    const listeVariantes = document.getElementById("regles-variantes-liste");
    listeVariantes.innerHTML = "";
    for (const ligne of variantes) {
      const li = document.createElement("li");
      li.textContent = ligne;
      listeVariantes.appendChild(li);
    }
  }
}

// ---- Écran mise en place ------------------------------------------------

function choisirMode(mode) {
  modeParticipant = mode;
  equipes = [];
  equipeEnCours = null;
  rendreSetup();
}

function rendreSetup() {
  const choixDispo = jeu.modesParticipant.length > 1;

  if (choixDispo && !modeParticipant) {
    document.getElementById("mode-choix").hidden = false;
    document.getElementById("setup-corps").hidden = true;
    return;
  }
  document.getElementById("mode-choix").hidden = true;
  document.getElementById("setup-corps").hidden = false;

  const enEquipe = modeParticipant === "equipe";
  document.getElementById("setup-participants-titre").textContent = t(
    currentLanguage,
    enEquipe ? "setupEquipesEnregistrees" : "setupJoueursEnregistres"
  );
  document.getElementById("panel-nouvelle-equipe").hidden = !enEquipe;
  document.getElementById("panel-nouveau-joueur").hidden = enEquipe;
  document.getElementById("equipe-suivante").hidden = !enEquipe;

  // Le champ "flèches" (configParticipant) n'a de sens que pour les jeux
  // qui le déclarent (Pétanque) -- masqué entièrement pour les autres
  // (Triangle : configParticipant est null, chaque joueur n'a besoin
  // que de son nom). Voir moteur/jeux/<jeu>.js.
  const aConfigParticipant = !!jeu.configParticipant;
  document.getElementById("champ-fleches-coequipier-conteneur").hidden = !aConfigParticipant;
  document.getElementById("champ-fleches-joueur-conteneur").hidden = !aConfigParticipant;

  const liste = document.getElementById("equipes-liste");
  liste.innerHTML = "";
  for (const equipe of equipes) {
    const carte = document.createElement("div");
    carte.className = "equipe-carte";
    const titre = document.createElement("h3");
    titre.textContent = equipe.nom;
    carte.appendChild(titre);
    if (enEquipe) {
      for (const joueur of equipe.joueurs) {
        const ligne = document.createElement("div");
        ligne.className = "coequipier-ligne";
        const span = document.createElement("span");
        span.textContent = aConfigParticipant ? `${joueur.nom} (${joueur.fleches})` : joueur.nom;
        ligne.appendChild(span);
        carte.appendChild(ligne);
      }
    } else if (aConfigParticipant) {
      const sousTitre = document.createElement("div");
      sousTitre.className = "coequipier-ligne";
      const span = document.createElement("span");
      span.textContent = `${t(currentLanguage, "setupCoequipierFlechesLabel")} : ${equipe.joueurs[0].fleches}`;
      sousTitre.appendChild(span);
      carte.appendChild(sousTitre);
    }
    const supprimer = document.createElement("button");
    supprimer.type = "button";
    supprimer.textContent = t(currentLanguage, enEquipe ? "setupSupprimerEquipe" : "setupSupprimerJoueur");
    supprimer.addEventListener("click", () => {
      equipes = equipes.filter((e) => e.id !== equipe.id);
      rendreSetup();
    });
    carte.appendChild(supprimer);
    liste.appendChild(carte);
  }

  document.getElementById("champ-nom-equipe-conteneur").hidden = !!equipeEnCours;
  document.getElementById("creer-equipe").hidden = !!equipeEnCours;
  document.getElementById("equipe-en-cours-corps").hidden = !equipeEnCours;

  if (equipeEnCours) {
    document.getElementById("equipe-en-cours-nom").textContent = equipeEnCours.nom;
    const coequipiersListe = document.getElementById("coequipiers-liste");
    coequipiersListe.innerHTML = "";
    equipeEnCours.joueurs.forEach((joueur, index) => {
      const ligne = document.createElement("div");
      ligne.className = "coequipier-ligne";
      const span = document.createElement("span");
      span.textContent = jeu.configParticipant ? `${joueur.nom} (${joueur.fleches})` : joueur.nom;
      ligne.appendChild(span);
      const retirer = document.createElement("button");
      retirer.type = "button";
      retirer.textContent = t(currentLanguage, "setupSupprimerCoequipier");
      retirer.addEventListener("click", () => {
        equipeEnCours.joueurs.splice(index, 1);
        rendreSetup();
      });
      ligne.appendChild(retirer);
      coequipiersListe.appendChild(ligne);
    });
  }

  const conteneurConfigPartie = document.getElementById("champ-config-partie-conteneur");
  conteneurConfigPartie.hidden = !jeu.configPartie;
  if (jeu.configPartie) {
    const { label, min, max, defaut } = jeu.configPartie;
    document.getElementById("champ-config-partie-label").textContent = label[currentLanguage] || label.fr;
    const champ = document.getElementById("champ-config-partie");
    champ.min = String(min);
    champ.max = String(max);
    if (!champ.value) champ.value = String(defaut);
  }

  document.getElementById("setup-erreur").textContent = "";
}

function remplirJoueursConnus() {
  const datalist = document.getElementById("joueurs-connus");
  datalist.innerHTML = "";
  for (const joueur of joueursConnus) {
    const option = document.createElement("option");
    option.value = joueur.nom;
    datalist.appendChild(option);
  }
}

async function resoudreJoueur(nom) {
  const nomPropre = nom.trim();
  const existant = joueursConnus.find((j) => j.nom.toLowerCase() === nomPropre.toLowerCase());
  if (existant) return existant;
  const nouveau = await ajouterJoueur(nomPropre);
  joueursConnus.push(nouveau);
  remplirJoueursConnus();
  return nouveau;
}

// Deux joueurs (ou équipes) du même nom seraient impossibles à
// distinguer sur les boutons de saisie, et confondus au palmarès.
function memeNom(a, b) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function joueurDejaPresent(nom) {
  return [...equipes, ...(equipeEnCours ? [equipeEnCours] : [])].some((e) => e.joueurs.some((j) => memeNom(j.nom, nom)));
}

function signalerNomDejaPris() {
  document.getElementById("setup-erreur").textContent = t(currentLanguage, "setupNomDejaPris");
}

function creerEquipe() {
  const champ = document.getElementById("champ-nom-equipe");
  const nom = champ.value.trim();
  if (!nom) return;
  if (equipes.some((e) => memeNom(e.nom, nom))) {
    signalerNomDejaPris();
    return;
  }
  equipeEnCours = { id: crypto.randomUUID(), nom, joueurs: [] };
  champ.value = "";
  rendreSetup();
}

function lireFleches(champFleches) {
  const cfg = jeu.configParticipant;
  if (!cfg) return undefined;
  let fleches = parseInt(champFleches.value, 10);
  if (Number.isNaN(fleches)) fleches = cfg.defaut;
  return Math.min(cfg.max, Math.max(cfg.min, fleches));
}

// Un seul ajout à la fois : l'enregistrement du joueur est asynchrone, un
// double appui l'ajouterait deux fois.
async function ajouterSansDoublon(ajouter) {
  if (ajoutEnCours) return;
  ajoutEnCours = true;
  try {
    await ajouter();
  } finally {
    ajoutEnCours = false;
  }
}

async function ajouterCoequipier() {
  const champNom = document.getElementById("champ-nom-coequipier");
  const champFleches = document.getElementById("champ-fleches-coequipier");
  const nom = champNom.value.trim();
  if (!nom || !equipeEnCours) return;
  if (joueurDejaPresent(nom)) {
    signalerNomDejaPris();
    return;
  }
  const fleches = lireFleches(champFleches);

  const joueur = await resoudreJoueur(nom);
  const membre = { id: joueur.id, nom: joueur.nom };
  if (fleches !== undefined) membre.fleches = fleches;
  equipeEnCours.joueurs.push(membre);
  champNom.value = "";
  if (jeu.configParticipant) champFleches.value = String(jeu.configParticipant.defaut);
  rendreSetup();
}

async function ajouterJoueurIndividuel() {
  const champNom = document.getElementById("champ-nom-joueur");
  const champFleches = document.getElementById("champ-fleches-joueur");
  const nom = champNom.value.trim();
  if (!nom) return;
  if (joueurDejaPresent(nom)) {
    signalerNomDejaPris();
    return;
  }
  const fleches = lireFleches(champFleches);

  const joueur = await resoudreJoueur(nom);
  const membre = { id: joueur.id, nom: joueur.nom };
  if (fleches !== undefined) membre.fleches = fleches;
  equipes.push({ id: crypto.randomUUID(), nom: joueur.nom, joueurs: [membre] });
  champNom.value = "";
  if (jeu.configParticipant) champFleches.value = String(jeu.configParticipant.defaut);
  rendreSetup();
}

function finaliserEquipeEnCours() {
  if (!equipeEnCours) return true;
  if (equipeEnCours.joueurs.length === 0) {
    document.getElementById("setup-erreur").textContent = t(currentLanguage, "setupAuMoinsUnJoueur");
    return false;
  }
  equipes.push(equipeEnCours);
  equipeEnCours = null;
  return true;
}

function passerEquipeSuivante() {
  if (!finaliserEquipeEnCours()) return;
  rendreSetup();
}

function commencerPartie() {
  if (!finaliserEquipeEnCours()) return;
  if (equipes.length < (jeu.minParticipants || 2)) {
    const cle =
      jeu.minParticipants === 3
        ? "setupAuMoinsTroisJoueurs"
        : modeParticipant === "equipe"
          ? "setupAuMoinsDeuxEquipes"
          : "setupAuMoinsDeuxJoueurs";
    document.getElementById("setup-erreur").textContent = t(currentLanguage, cle);
    return;
  }
  etatsParParticipant = {};
  for (const equipe of equipes) {
    etatsParParticipant[equipe.id] = jeu.etatInitial();
  }
  manches = [];
  indexScoreCourant = 0;
  scoresMancheEnCours = {};
  numeroManche = 1;
  perdantsSelectionnes = new Set();
  if (jeu.configPartie) {
    const valeur = parseInt(document.getElementById("champ-config-partie").value, 10);
    const { min, max, defaut } = jeu.configPartie;
    configPartieValeur = Number.isInteger(valeur) ? Math.min(max, Math.max(min, valeur)) : defaut;
  }
  tourCourant = 0;
  manchesJouees = 0;
  plusProchesSelectionnes = new Set();
  historique = [];
  partieEnregistreeId = null;
  etape = "jeu";
  memoriserPartie();
  afficherEcran("ecran-jeu");
  rendreJeu();
}

// ---- Écran de jeu --------------------------------------------------------

function classementCourant() {
  // Même calcul que le résultat final : l'ordre affiché en cours de
  // partie ne peut pas contredire le vainqueur annoncé (issue #3).
  return jeu.classement(equipes, etatsParParticipant);
}

function rendreObjectif() {
  const objectif = document.getElementById("jeu-objectif");
  if (jeu.objectifPoints !== undefined) {
    objectif.textContent = `${t(currentLanguage, "jeuObjectif")} ${jeu.objectifPoints} ${t(currentLanguage, "jeuPoints")}`;
  } else if (jeu.objectifVictoires !== undefined) {
    objectif.textContent = `${t(currentLanguage, "jeuObjectif")} ${jeu.objectifVictoires} ${t(currentLanguage, "jeuManchesGagnees")}`;
  } else if (jeu.viesDepart !== undefined) {
    objectif.textContent = `${t(currentLanguage, "jeuViesDepart")} ${jeu.viesDepart}`;
  } else if (jeu.configPartie && configPartieValeur !== null) {
    objectif.textContent = `${t(currentLanguage, "jeuMancheSur")} ${Math.min(manchesJouees + 1, configPartieValeur)}/${configPartieValeur}`;
  } else {
    objectif.textContent = "";
  }
}

function rendreClassementJeu() {
  const classementDiv = document.getElementById("classement-jeu");
  classementDiv.innerHTML = "";
  for (const entree of classementCourant()) {
    const ligne = document.createElement("div");
    ligne.className = "classement-ligne";
    if (jeu.afficheVies && entree.vies <= 0) ligne.classList.add("elimine");
    const nom = document.createElement("span");
    nom.className = "nom";
    nom.textContent = entree.nom;
    ligne.appendChild(nom);
    if (jeu.afficheVies && entree.vies !== undefined) {
      const vies = document.createElement("span");
      vies.className = "vies";
      vies.textContent = `${entree.vies} ${t(currentLanguage, "jeuVies")}`;
      ligne.appendChild(vies);
    } else {
      const points = document.createElement("span");
      points.className = "points";
      points.textContent = String(entree.points);
      ligne.appendChild(points);
    }
    if (jeu.objectifVictoires !== undefined && entree.victoires !== undefined) {
      const victoires = document.createElement("span");
      victoires.className = "victoires";
      victoires.textContent = `${entree.victoires}/${jeu.objectifVictoires}`;
      ligne.appendChild(victoires);
    }
    classementDiv.appendChild(ligne);
  }
}

function rendreJeu() {
  rendreObjectif();
  rendreClassementJeu();
  // Pendant le choix de la valeur, le bouton "Annuler" existant suffit.
  document.getElementById("annuler-saisie").hidden = historique.length === 0 || !!vainqueurManche;

  const enVainqueurPlusValeur = jeu.modeSaisie === "vainqueur-plus-valeur";
  const enVainqueurSeul = jeu.modeSaisie === "vainqueur-seul";
  document.getElementById("jeu-saisie-vainqueur").hidden = !(enVainqueurPlusValeur || enVainqueurSeul) || !!vainqueurManche;
  document.getElementById("jeu-saisie-valeur").hidden = !enVainqueurPlusValeur || !vainqueurManche;
  document.getElementById("jeu-saisie-score-chacun").hidden = jeu.modeSaisie !== "score-chacun-son-tour";
  document.getElementById("jeu-saisie-perdant").hidden = jeu.modeSaisie !== "perdant-de-la-manche";
  document.getElementById("jeu-saisie-repere").hidden = jeu.modeSaisie !== "suivre-le-repere";

  if (enVainqueurPlusValeur || enVainqueurSeul) {
    if (!vainqueurManche) {
      const boutons = document.getElementById("equipe-boutons");
      boutons.innerHTML = "";
      for (const equipe of equipes) {
        const bouton = document.createElement("button");
        bouton.type = "button";
        bouton.className = "equipe-bouton";
        bouton.textContent = equipe.nom;
        bouton.addEventListener("click", () => {
          if (enVainqueurSeul) {
            enregistrerVainqueurSeul(equipe);
          } else {
            vainqueurManche = equipe;
            rendreJeu();
          }
        });
        boutons.appendChild(bouton);
      }
    } else if (enVainqueurPlusValeur) {
      document.getElementById("valeur-titre").textContent = `${vainqueurManche.nom} — ${t(currentLanguage, "jeuCombienPoints")}`;
      const grille = document.getElementById("valeurs-grille");
      grille.innerHTML = "";
      const valeurs = jeu.valeursPossibles(vainqueurManche);
      for (const valeur of valeurs) {
        const bouton = document.createElement("button");
        bouton.type = "button";
        bouton.className = "valeur-bouton";
        bouton.textContent = String(valeur);
        bouton.addEventListener("click", () => enregistrerManche(valeur));
        grille.appendChild(bouton);
      }
    }
  } else if (jeu.modeSaisie === "score-chacun-son-tour") {
    rendreScoreChacun();
  } else if (jeu.modeSaisie === "perdant-de-la-manche") {
    rendrePerdant();
  } else if (jeu.modeSaisie === "suivre-le-repere") {
    rendreRepere();
  }
}

function participantsEnVie() {
  return equipes.filter((e) => (etatsParParticipant[e.id] || {}).vies > 0);
}

function enregistrerManche(points) {
  if (!vainqueurManche || !debuterSaisie()) return;
  const participantId = vainqueurManche.id;
  manches.push({ participantId, points });
  etatsParParticipant[participantId] = jeu.appliquerManche(etatsParParticipant[participantId], { points });
  vainqueurManche = null;
  acheverSaisie(jeu.estTerminee(etatsParParticipant));
}

// ---- modeSaisie "vainqueur-seul" ----------------------------------------
// Un seul clic enregistre directement la manche (pas d'écran de valeur
// intermédiaire, contrairement à "vainqueur-plus-valeur") -- TOUS les
// participants reçoivent appliquerManche (comme "score-chacun-son-tour"),
// pas seulement le vainqueur, pour laisser le jeu remettre à zéro l'état
// des autres si besoin (ex. Streak : série des perdants).

function enregistrerVainqueurSeul(vainqueur) {
  if (!debuterSaisie()) return;
  for (const equipe of equipes) {
    const gagnant = equipe.id === vainqueur.id;
    manches.push({ participantId: equipe.id, gagnant });
    etatsParParticipant[equipe.id] = jeu.appliquerManche(etatsParParticipant[equipe.id], { gagnant });
  }
  acheverSaisie(jeu.estTerminee(etatsParParticipant));
}

// ---- modeSaisie "score-chacun-son-tour" ---------------------------------
// Chaque participant, à tour de rôle, saisit un score libre (pas de
// plage prédéfinie -- valeursPossibles n'existe pas pour ce mode).
// Une fois tout le monde passé, le(s) meilleur(s) score(s) de la
// manche remportent une victoire (saisie.gagnant, voir le contrat du
// jeu -- ex. moteur/jeux/triangle.js).

function rendreScoreChacun() {
  const participant = equipes[indexScoreCourant];
  const question = t(currentLanguage, jeu.grille ? "jeuQuelleCase" : "jeuQuelScore");
  document.getElementById("score-chacun-titre").textContent = `${participant.nom} — ${question}`;
  document.getElementById("champ-score-chacun").value = "0";
  document.querySelector("#jeu-saisie-score-chacun .score-chacun-form").hidden = !!jeu.grille;
  document.getElementById("grille-saisie").hidden = !jeu.grille;
  if (jeu.grille) rendreGrilleASaisir(participant);
}

// Grille du joueur dont c'est le tour (Bingo) : une case se coche en la
// touchant. Une case déjà cochée n'est plus cliquable.
function rendreGrilleASaisir(participant) {
  const { cellulesMarquees } = etatsParParticipant[participant.id];
  const conteneur = document.getElementById("grille-cases");
  conteneur.innerHTML = "";
  for (const valeur of jeu.grille.flat()) {
    const cochee = cellulesMarquees.includes(valeur);
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "case";
    bouton.classList.toggle("cochee", cochee);
    bouton.setAttribute("aria-pressed", String(cochee));
    bouton.disabled = cochee;
    bouton.textContent = String(valeur);
    bouton.addEventListener("click", () => enregistrerScoreChacun(valeur));
    conteneur.appendChild(bouton);
  }
}

function enregistrerScoreChacun(saisie) {
  if (!debuterSaisie()) return;
  const participant = equipes[indexScoreCourant];
  let valeur = parseInt(saisie, 10);
  if (Number.isNaN(valeur) || valeur < 0) valeur = 0;
  scoresMancheEnCours[participant.id] = valeur;

  indexScoreCourant += 1;
  if (indexScoreCourant < equipes.length) {
    acheverSaisie(false);
    return;
  }

  const meilleur = Math.max(...Object.values(scoresMancheEnCours));
  for (const equipe of equipes) {
    const points = scoresMancheEnCours[equipe.id];
    const gagnant = points === meilleur;
    manches.push({ participantId: equipe.id, points, gagnant });
    etatsParParticipant[equipe.id] = jeu.appliquerManche(etatsParParticipant[equipe.id], { points, gagnant });
  }

  indexScoreCourant = 0;
  scoresMancheEnCours = {};
  acheverSaisie(jeu.estTerminee(etatsParParticipant));
}

// ---- modeSaisie "perdant-de-la-manche" ----------------------------------
// On désigne le(s) perdant(s) de la manche parmi les participants
// encore en vie (sélection multiple, boutons à bascule) -- voir
// moteur/jeux/killer.js. Contrairement à "vainqueur-plus-valeur", rien
// n'est enregistré tant que "Valider" n'a pas été touché.

function rendrePerdant() {
  const boutons = document.getElementById("perdant-boutons");
  boutons.innerHTML = "";
  for (const participant of participantsEnVie()) {
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "equipe-bouton";
    bouton.classList.toggle("selectionne", perdantsSelectionnes.has(participant.id));
    bouton.textContent = participant.nom;
    bouton.addEventListener("click", () => {
      if (perdantsSelectionnes.has(participant.id)) perdantsSelectionnes.delete(participant.id);
      else perdantsSelectionnes.add(participant.id);
      rendrePerdant();
    });
    boutons.appendChild(bouton);
  }
}

function validerPerdants() {
  if (perdantsSelectionnes.size === 0 || !debuterSaisie()) return;

  for (const participant of participantsEnVie()) {
    const perdant = perdantsSelectionnes.has(participant.id);
    manches.push({ participantId: participant.id, perdant });
    etatsParParticipant[participant.id] = jeu.appliquerManche(etatsParParticipant[participant.id], {
      perdant,
      numeroManche,
    });
  }

  numeroManche += 1;
  perdantsSelectionnes = new Set();
  acheverSaisie(jeu.estTerminee(etatsParParticipant));
}

// ---- modeSaisie "suivre-le-repere" --------------------------------------
// Une manche comporte autant de tours que de participants (chacun sert
// de référence une fois, voir suivezmoi.js) -- deux niveaux, contrairement
// à tous les modes précédents où une "manche" moteur est la plus petite
// unité de jeu. tourCourant/manchesJouees (état ci-dessus) vivent dans
// jouer.js, pas dans jeu.etatInitial() : ce sont des compteurs
// d'orchestration, pas l'état d'UN participant en particulier.

function rendreRepere() {
  const reference = equipes[tourCourant];
  document.getElementById("repere-titre").textContent = `${reference.nom} — ${t(currentLanguage, "jeuRepereAction")}`;

  const boutons = document.getElementById("repere-boutons");
  boutons.innerHTML = "";
  for (const participant of equipes) {
    if (participant.id === reference.id) continue;
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "equipe-bouton";
    bouton.classList.toggle("selectionne", plusProchesSelectionnes.has(participant.id));
    bouton.textContent = participant.nom;
    bouton.addEventListener("click", () => {
      if (plusProchesSelectionnes.has(participant.id)) plusProchesSelectionnes.delete(participant.id);
      else plusProchesSelectionnes.add(participant.id);
      rendreRepere();
    });
    boutons.appendChild(bouton);
  }
}

function validerRepere() {
  if (plusProchesSelectionnes.size === 0 || !debuterSaisie()) return;

  const reference = equipes[tourCourant];
  for (const participant of equipes) {
    if (participant.id === reference.id) continue;
    const pointManche = plusProchesSelectionnes.has(participant.id);
    manches.push({ participantId: participant.id, pointManche, manche: manchesJouees + 1, referenceId: reference.id });
    etatsParParticipant[participant.id] = jeu.appliquerManche(etatsParParticipant[participant.id], { pointManche });
  }
  plusProchesSelectionnes = new Set();
  tourCourant += 1;

  if (tourCourant < equipes.length) {
    acheverSaisie(false);
    return;
  }

  // Manche complète (chacun a servi de référence une fois) --
  // détermine le(s) vainqueur(s) de la manche et remet les compteurs à
  // zéro pour la suivante (voir finaliserManche() dans suivezmoi.js).
  const meilleur = Math.max(...equipes.map((e) => etatsParParticipant[e.id].pointsManche));
  for (const equipe of equipes) {
    const mancheGagnee = etatsParParticipant[equipe.id].pointsManche === meilleur;
    etatsParParticipant[equipe.id] = jeu.finaliserManche(etatsParParticipant[equipe.id], { mancheGagnee });
  }
  manchesJouees += 1;
  tourCourant = 0;

  acheverSaisie(manchesJouees >= configPartieValeur);
}

async function terminerPartie() {
  // Bloque toute autre saisie pendant l'enregistrement.
  etape = "enregistrement";
  const participants = equipes.map((e) => ({
    id: e.id,
    type: modeParticipant === "equipe" ? "equipe" : "joueur",
    nom: e.nom,
    joueurs: e.joueurs.map((j) => (j.fleches !== undefined ? { id: j.id, nom: j.nom, fleches: j.fleches } : { id: j.id, nom: j.nom })),
  }));
  classementFinal = jeu.classement(participants, etatsParParticipant);
  let enregistree = true;
  try {
    partieEnregistreeId = (await enregistrerPartie({ jeuId: jeu.id, participants, manches, classement: classementFinal })).id;
  } catch (erreur) {
    // Stockage plein : montrer quand même le résultat de la partie.
    console.warn("Partie non enregistrée :", erreur);
    enregistree = false;
  }
  effacerPartieEnCours(jeu.id);
  document.getElementById("fin-erreur").textContent = enregistree ? "" : t(currentLanguage, "finNonEnregistree");

  etape = "fin";
  afficherEcran("ecran-fin");
  rendreFin();
}

function rendreFin() {
  const vainqueurs = classementFinal.filter((e) => e.rang === 1).map((e) => e.nom);
  const annonce = document.getElementById("fin-annonce");
  annonce.textContent = "";
  const strong = document.createElement("strong");
  strong.textContent = new Intl.ListFormat(currentLanguage).format(vainqueurs);
  annonce.appendChild(strong);
  annonce.append(` ${t(currentLanguage, vainqueurs.length > 1 ? "finExAequo" : "finVainqueur")}`);

  const liste = document.getElementById("fin-classement");
  liste.innerHTML = "";
  for (const entree of classementFinal) {
    const ligne = document.createElement("div");
    ligne.className = `fin-ligne rang-${entree.rang}`;
    const rang = document.createElement("span");
    rang.className = "rang";
    rang.textContent = `#${entree.rang}`;
    const nom = document.createElement("span");
    nom.className = "nom";
    nom.textContent = entree.nom;
    const points = document.createElement("span");
    points.className = "points";
    points.textContent = `${entree.points} ${t(currentLanguage, "jeuPoints")}`;
    // Ces jeux ne se gagnent pas aux points : montrer ce qui décide.
    if (jeu.objectifVictoires !== undefined) {
      points.textContent = `${entree.victoires}/${jeu.objectifVictoires} ${t(currentLanguage, "jeuManchesGagnees")} · ${points.textContent}`;
    } else if (jeu.afficheVies) {
      points.textContent = `${entree.vies} ${t(currentLanguage, "jeuVies")}`;
    }
    ligne.append(rang, nom, points);
    liste.appendChild(ligne);
  }
}

function reinitialiserPourNouvellePartie() {
  modeParticipant = null;
  equipes = [];
  equipeEnCours = null;
  etatsParParticipant = {};
  manches = [];
  historique = [];
  partieEnregistreeId = null;
  vainqueurManche = null;
  classementFinal = null;
  indexScoreCourant = 0;
  scoresMancheEnCours = {};
  numeroManche = 1;
  perdantsSelectionnes = new Set();
  configPartieValeur = null;
  tourCourant = 0;
  manchesJouees = 0;
  plusProchesSelectionnes = new Set();
  etape = "setup";
  document.getElementById("champ-nom-equipe").value = "";
  document.getElementById("champ-config-partie").value = "";
  afficherEcran("ecran-setup");
  rendreSetup();
}

// ---- Traductions / thème (mêmes conventions que les autres pages) ------

function applyTranslations() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(currentLanguage, el.getAttribute("data-i18n"));
  });
  document.querySelectorAll("[data-i18n-aria-label]").forEach((el) => {
    el.setAttribute("aria-label", t(currentLanguage, el.getAttribute("data-i18n-aria-label")));
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.setAttribute("placeholder", t(currentLanguage, el.getAttribute("data-i18n-placeholder")));
  });
  document.getElementById("lang-fr-btn").classList.toggle("active", currentLanguage === "fr");
  document.getElementById("lang-en-btn").classList.toggle("active", currentLanguage === "en");
  document.documentElement.lang = currentLanguage;
}

function rendreEcranCourant() {
  if (etape === "regles") rendreRegles();
  else if (etape === "setup") rendreSetup();
  else if (etape === "jeu") rendreJeu();
  else if (etape === "fin") rendreFin();
}

window.setLanguage = function setLanguage(lang) {
  currentLanguage = lang;
  localStorage.setItem("fletchgames_lang", lang);
  applyTranslations();
  if (jeu) {
    document.getElementById("jeu-titre").textContent = nomJeu();
    // Changer de langue redessine l'écran : garder le score en cours de
    // frappe, sinon il revenait à 0.
    const champScore = document.getElementById("champ-score-chacun");
    const score = champScore.value;
    rendreEcranCourant();
    champScore.value = score;
  }
};

async function init() {
  applyTranslations();

  if (!jeu) {
    document.getElementById("jeu-introuvable").hidden = false;
    return;
  }

  document.getElementById("jeu-titre").textContent = nomJeu();
  if (jeu.configParticipant) {
    const { defaut, min, max } = jeu.configParticipant;
    for (const id of ["champ-fleches-coequipier", "champ-fleches-joueur"]) {
      const champ = document.getElementById(id);
      champ.value = String(defaut);
      champ.min = String(min);
      champ.max = String(max);
    }
  }
  if (jeu.modesParticipant.length === 1) {
    modeParticipant = jeu.modesParticipant[0];
  }

  joueursConnus = await listerJoueurs();
  remplirJoueursConnus();

  afficherEcran("ecran-regles");
  rendreRegles();

  document.getElementById("regles-commencer").addEventListener("click", () => {
    // Revenu en arrière sans avoir ajouté personne : rechoisir le mode.
    if (equipes.length === 0 && !equipeEnCours && jeu.modesParticipant.length > 1) modeParticipant = null;
    etape = "setup";
    afficherEcran("ecran-setup");
    rendreSetup();
  });
  document.getElementById("mode-individuel").addEventListener("click", () => choisirMode("individuel"));
  document.getElementById("mode-equipe").addEventListener("click", () => choisirMode("equipe"));
  document.getElementById("creer-equipe").addEventListener("click", creerEquipe);
  document.getElementById("ajouter-coequipier").addEventListener("click", () => ajouterSansDoublon(ajouterCoequipier));
  document.getElementById("ajouter-joueur").addEventListener("click", () => ajouterSansDoublon(ajouterJoueurIndividuel));
  document.getElementById("equipe-suivante").addEventListener("click", passerEquipeSuivante);
  document.getElementById("commencer-partie").addEventListener("click", commencerPartie);
  document.getElementById("reprise-bouton").addEventListener("click", reprendrePartie);
  document.getElementById("annuler-saisie").addEventListener("click", annulerDerniereSaisie);
  document.getElementById("fin-corriger").addEventListener("click", corrigerPartieTerminee);
  document.getElementById("saisie-annuler").addEventListener("click", () => {
    vainqueurManche = null;
    rendreJeu();
  });
  document.getElementById("score-chacun-valider").addEventListener("click", () => {
    enregistrerScoreChacun(document.getElementById("champ-score-chacun").value);
  });
  document.getElementById("grille-aucune").addEventListener("click", () => enregistrerScoreChacun(0));
  document.getElementById("perdant-valider").addEventListener("click", validerPerdants);
  document.getElementById("repere-valider").addEventListener("click", validerRepere);
  document.getElementById("fin-accueil").addEventListener("click", () => {
    location.href = "index.html";
  });
  document.getElementById("fin-nouvelle-partie").addEventListener("click", reinitialiserPourNouvellePartie);
}

init();
