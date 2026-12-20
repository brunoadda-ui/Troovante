import { UNIVERS_CREATIONS, lireCreation } from "./creation";
import { estMarqueeIA } from "./depot";
import type { Depot } from "./depots";
import { cleSous } from "./filtres";
import type { GroupeFiltres } from "./types";

/** 42.5 → « 42,5 » */
const mesure = (valeur: number) => String(valeur).replace(".", ",");

/** « Hauteur 85 cm · Largeur 128,5 cm · Profondeur 60 cm · 62 kg » */
export function dimensionsEnTexte(depot: Depot): string {
  return [
    `Hauteur ${mesure(depot.hauteurCm)} cm`,
    `Largeur ${mesure(depot.largeurCm)} cm`,
    depot.profondeurCm && `Profondeur ${mesure(depot.profondeurCm)} cm`,
    depot.poidsKg && `${mesure(depot.poidsKg)} kg`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Photos publiées sans relecture : toutes celles du dépôt (détourée en tête), puis la dernière mise
 * en situation automatique, sauf si une image marquée IA a été ajoutée à la main : elle la remplace.
 */
function photosParDefaut(depot: Depot): string[] {
  const faiteALaMain = depot.photosOrigine.some(estMarqueeIA);
  return [...depot.photosOrigine, ...(faiteALaMain ? [] : depot.photosSituation.slice(0, 1))];
}

/**
 * La fiche d'un dépôt telle que la saisie du professionnel la préremplit, pour la
 * publier depuis la liste. Mêmes champs que le formulaire FichePublication.
 */
export function ficheParDefaut(depot: Depot, univers: { slug: string; filtres: GroupeFiltres[] }[]): FormData {
  const fiche = new FormData();
  const champs: Record<string, string> = {
    id: depot.id,
    nom: depot.titre,
    univers: depot.universSlug ?? "",
    prix: String(depot.prixSouhaite),
    origine: depot.origine,
    signature: depot.signature ?? "",
    histoire: depot.description,
    dimensions: dimensionsEnTexte(depot),
    etat: depot.etat,
    marchand_nom: depot.societe ?? depot.nom,
    marchand_ville: depot.ville ?? "",
  };
  for (const [nom, valeur] of Object.entries(champs)) fiche.set(nom, valeur);

  const creation = lireCreation(depot.attributs);
  if (creation) {
    for (const [nom, valeur] of Object.entries(creation)) fiche.set(nom, valeur);
  }

  // Une pièce de créateur hors des menus n'a pas de sous-catégorie.
  const horsMenus = Boolean(creation) && depot.universSlug === UNIVERS_CREATIONS;
  const groupes = horsMenus ? [] : (univers.find((u) => u.slug === depot.universSlug)?.filtres ?? []);
  for (const groupe of groupes) {
    const precisions = depot.attributs[cleSous(groupe.cle)] ?? [];
    for (const option of depot.attributs[groupe.cle] ?? []) {
      fiche.append(`attribut:${groupe.cle}`, option);
      for (const precision of groupe.sousOptions?.[option] ?? []) {
        if (precisions.includes(precision)) fiche.append(`attribut:${cleSous(groupe.cle)}`, `${option}||${precision}`);
      }
    }
  }

  for (const chemin of photosParDefaut(depot)) fiche.append("photo", chemin);
  return fiche;
}
