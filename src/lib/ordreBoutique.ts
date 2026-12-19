/**
 * Ordre des objets dans une boutique : celui que le vendeur a choisi. Un objet
 * jamais classé (mis en ligne depuis) passe devant. Le tri étant stable, les
 * objets de même rang gardent l'ordre reçu, du plus récent au plus ancien.
 */
export const parRangBoutique = (a: { rangBoutique?: number }, b: { rangBoutique?: number }) =>
  (a.rangBoutique ?? 0) - (b.rangBoutique ?? 0);

export type Deplacement = "debut" | "monter" | "descendre" | "fin";

/** Déplace les éléments choisis d'un cran, en tête ou en fin ; ils gardent leur ordre entre eux. */
export function deplacerDansOrdre(ordre: string[], choisis: ReadonlySet<string>, sens: Deplacement): string[] {
  const pris = ordre.filter((cle) => choisis.has(cle));
  const autres = ordre.filter((cle) => !choisis.has(cle));
  if (sens === "debut") return [...pris, ...autres];
  if (sens === "fin") return [...autres, ...pris];

  const suite = sens === "monter" ? [...ordre] : [...ordre].reverse();
  for (let i = 1; i < suite.length; i++) {
    if (choisis.has(suite[i]) && !choisis.has(suite[i - 1])) [suite[i - 1], suite[i]] = [suite[i], suite[i - 1]];
  }
  return sens === "monter" ? suite : suite.reverse();
}
