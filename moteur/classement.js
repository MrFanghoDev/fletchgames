/* Classement commun à tous les jeux (issue #3).
 *
 * `comparer(a, b)` trie du meilleur au moins bon et renvoie 0 pour une
 * vraie égalité : les ex æquo partagent alors le même rang, et le rang
 * suivant en tient compte (1, 1, 3). Avant, le rang venait de la
 * position dans la liste -- à égalité, le premier joueur SAISI gagnait.
 */
export function classer(entrees, comparer) {
  const triees = [...entrees].sort(comparer);
  let rang = 1;
  return triees.map((entree, index) => {
    if (index > 0 && comparer(triees[index - 1], entree) !== 0) rang = index + 1;
    return { ...entree, rang };
  });
}

export function parPoints(a, b) {
  return b.points - a.points;
}
