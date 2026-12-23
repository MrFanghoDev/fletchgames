// Touche Retour (Android) -- même besoin que fletchlog/ecrans.js, en
// plus simple. Les écrans de jouer.html (règles, mise en place, partie)
// et la confirmation d'aide.html vivent dans une seule page : Retour la
// quittait au lieu de revenir à l'écran précédent.
//
// - profondeur() : nombre de Retours à garder avant de quitter la page.
// - fermer()     : revient d'un écran en arrière.
// Renvoie la fonction à appeler après chaque changement d'écran.
//
// Elle doit être appelée dans la foulée du geste de l'utilisateur :
// Chrome saute les étapes d'historique ajoutées sans geste.
function installerRetour(profondeur, fermer) {
  let retourProgramme = false; // history.go() lancé par nous, popstate attendu
  let etapesConnues = 0; // pour distinguer Retour de Suivant
  const etapes = () => (history.state && history.state.ecrans) || 0;

  function aligner() {
    if (retourProgramme) return;
    const voulues = profondeur();
    const presentes = etapes();
    for (let n = presentes + 1; n <= voulues; n++) history.pushState({ ecrans: n }, "");
    etapesConnues = etapes();
    if (voulues < presentes) {
      retourProgramme = true;
      history.go(voulues - presentes);
    }
  }

  window.addEventListener("popstate", () => {
    if (retourProgramme) {
      retourProgramme = false;
    } else if (etapes() < etapesConnues) {
      etapesConnues = etapes();
      fermer();
    }
    aligner();
  });

  return aligner;
}
