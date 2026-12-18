import { CLES_TALENTS, TALENTS, cleTalent } from "./talents";
import type { GroupeFiltres } from "./types";

/**
 * Les pièces des créateurs ne figurent dans aucun menu d'objets : on les trouve
 * par le menu Talents, la boutique du créateur, la recherche et les nouveautés.
 * La base exige une catégorie : elles sont rangées dans celle-ci, masquée du menu.
 */
export const UNIVERS_CREATIONS = "createurs";

/** Les styles proposés aux créateurs : ceux de toutes les catégories du site, sans doublon. */
export function stylesCreation(univers: { filtres: GroupeFiltres[] }[]): string[] {
  const styles = univers.flatMap((u) => u.filtres.filter((g) => g.cle === "style").flatMap((g) => g.options));
  return [...new Set(styles)].filter((style) => style !== "Autre").sort((a, b) => a.localeCompare(b, "fr"));
}

/** « artisan-d-art/ceramique » → la catégorie Artisan d'art et sa spécialité Céramique. */
export function trouverSpecialite(cle: string) {
  for (const categorie of TALENTS) {
    const sous = categorie.sous.find((x) => cleTalent(categorie.slug, x.slug) === cle);
    if (sous) return { categorie, sous };
  }
  return undefined;
}

/**
 * Ce que le formulaire de dépôt des créateurs demande en plus de celui des
 * marchands : la spécialité du menu Talents, la technique et le nombre
 * d'exemplaires. Ces informations sont rangées avec les autres
 * caractéristiques de l'objet (colonne `attributs`), sous des clés réservées.
 */
export const CLE_SPECIALITE = "creation-specialite";
export const CLE_TECHNIQUE = "creation-technique";
export const CLE_EXEMPLAIRES = "creation-exemplaires";

export const TECHNIQUE_MAX = 300;
export const EXEMPLAIRES_MAX = 120;

type Attributs = Record<string, string[]>;

export type Creation = { specialite: string; technique: string; exemplaires: string };

export const TIRAGES = [
  { valeur: "unique", label: "Pièce unique" },
  { valeur: "serie", label: "Série limitée" },
  { valeur: "commande", label: "Réalisable sur commande" },
] as const;

/** « Pièce unique », « Série limitée à 12 exemplaires »… ; `undefined` si le choix ou le nombre n'est pas valable. */
export function texteExemplaires(tirage: string, nombre?: number): string | undefined {
  if (tirage === "serie") {
    return nombre && nombre >= 2 && nombre <= 100_000 ? `Série limitée à ${nombre} exemplaires` : undefined;
  }
  return TIRAGES.find((t) => t.valeur === tirage)?.label;
}

/** Les informations de création d'un objet ; `undefined` s'il ne vient pas du formulaire des créateurs. */
export function lireCreation(attributs: Attributs): Creation | undefined {
  if (![CLE_SPECIALITE, CLE_TECHNIQUE, CLE_EXEMPLAIRES].some((cle) => attributs[cle]?.length)) return undefined;
  return {
    specialite: attributs[CLE_SPECIALITE]?.[0] ?? "",
    technique: attributs[CLE_TECHNIQUE]?.[0] ?? "",
    exemplaires: attributs[CLE_EXEMPLAIRES]?.[0] ?? "",
  };
}

/** Motif de refus d'une saisie incomplète ; `undefined` si tout est rempli. */
export function controlerCreation({ specialite, technique, exemplaires }: Creation): string | undefined {
  if (!CLES_TALENTS.has(specialite)) return "Choisissez la catégorie et la spécialité Talents de la pièce.";
  if (!technique) return "Indiquez les matières et la technique.";
  if (!exemplaires) return "Précisez s’il s’agit d’une pièce unique, d’une série ou d’une pièce sur commande.";
  return undefined;
}

export const versAttributs = ({ specialite, technique, exemplaires }: Creation): Attributs => ({
  [CLE_SPECIALITE]: [specialite],
  [CLE_TECHNIQUE]: [technique],
  [CLE_EXEMPLAIRES]: [exemplaires],
});

/** L'année de création : quatre chiffres, pas dans le futur. */
export const anneeValable = (annee: string) =>
  /^\d{4}$/.test(annee) && Number(annee) >= 1900 && Number(annee) <= new Date().getFullYear();
