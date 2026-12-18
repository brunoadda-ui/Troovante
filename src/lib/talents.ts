/**
 * Le menu « Talents » : un annuaire des vendeurs qui se présentent comme
 * artiste, créateur ou artisan d'art. Ce ne sont pas des objets : chaque
 * talent est une boutique (table `marchands`, colonne `talents`), et sa carte
 * mène à sa page boutique.
 *
 * Une spécialité est enregistrée sous la forme « categorie/sous-categorie »,
 * par exemple « artisan-d-art/ceramique ».
 */

export type SousCategorieTalent = { slug: string; nom: string };
export type CategorieTalent = { slug: string; nom: string; pluriel: string; sous: SousCategorieTalent[] };

export const TALENTS: CategorieTalent[] = [
  {
    slug: "artiste",
    nom: "Artiste",
    pluriel: "Artistes",
    sous: [
      { slug: "peinture", nom: "Peinture" },
      { slug: "sculpture", nom: "Sculpture" },
      { slug: "photographie", nom: "Photographie" },
      { slug: "illustration", nom: "Illustration" },
      { slug: "art-numerique", nom: "Art numérique" },
    ],
  },
  {
    slug: "createur",
    nom: "Créateur",
    pluriel: "Créateurs",
    sous: [
      { slug: "bijoux", nom: "Bijoux" },
      { slug: "decoration", nom: "Décoration" },
      { slug: "design-d-objets", nom: "Design d’objets" },
    ],
  },
  {
    slug: "artisan-d-art",
    nom: "Artisan d’art",
    pluriel: "Artisans d’art",
    sous: [
      { slug: "ceramique", nom: "Céramique" },
      { slug: "ebenisterie", nom: "Ébénisterie" },
      { slug: "maroquinerie", nom: "Maroquinerie" },
      { slug: "verre-et-vitrail", nom: "Verre et vitrail" },
      { slug: "art-floral", nom: "Art floral" },
    ],
  },
];

/** Clé du lien « Talents » dans les réglages de la barre de navigation. */
export const LIEN_TALENTS = "talents";

export const LIEN_PAGE_TALENTS = "/createurs";

export const cleTalent = (categorie: string, sous: string) => `${categorie}/${sous}`;

export const lienTalent = (categorie?: string, sous?: string) =>
  [LIEN_PAGE_TALENTS, categorie, sous].filter(Boolean).join("/");

/** Toutes les spécialités possibles, pour vérifier ce qu'envoie le formulaire du vendeur. */
export const CLES_TALENTS = new Set(TALENTS.flatMap((c) => c.sous.map((s) => cleTalent(c.slug, s.slug))));

/** Les spécialités d'une boutique, en clair et dans l'ordre du menu : « Céramique », « Verre et vitrail ». */
export function metiers(talents: string[] | undefined, categorie?: string): string[] {
  if (!talents?.length) return [];
  return TALENTS.filter((c) => !categorie || c.slug === categorie).flatMap((c) =>
    c.sous.filter((s) => talents.includes(cleTalent(c.slug, s.slug))).map((s) => s.nom),
  );
}

/** Les catégories d'une boutique : « Artisan d’art · Céramique, Verre et vitrail ». */
export function resumeTalents(talents: string[] | undefined): string {
  return TALENTS.flatMap((c) => {
    const liste = metiers(talents, c.slug);
    return liste.length ? [`${c.nom} · ${liste.join(", ")}`] : [];
  }).join(" — ");
}
