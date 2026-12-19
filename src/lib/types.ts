/** Les types du catalogue, communs à la base de données et aux données de démonstration. */

export type GroupeFiltres = {
  /** Identifiant utilisé dans l'adresse de la page, par exemple « style ». */
  cle: string;
  label: string;
  options: string[];
  /**
   * Sous-catégories, rangées sous l'option qu'elles précisent :
   * { "Peinture": ["Huile", "Acrylique"] }. Une option absente n'en a pas.
   */
  sousOptions?: Record<string, string[]>;
};

/** Raccourci illustré vers une option de filtre, en haut d'une page univers. */
export type Tuile = {
  label: string;
  image?: string;
  groupe: string;
  option: string;
};

export type Univers = {
  slug: string;
  /** Libellé court, utilisé dans la navigation. */
  nom: string;
  titre: string;
  accroche: string;
  intro: string;
  /** Photo d'ambiance affichée dans le menu. */
  image?: string;
  tuiles: Tuile[];
  filtres: GroupeFiltres[];
};

export type Marchand = {
  id: string;
  slug: string;
  nom: string;
  ville?: string;
  region?: string;
  presentation?: string;
  /** Adresse de la galerie ou de l'atelier, saisie par le vendeur et visible de tous. */
  adresse?: string;
  /** Téléphone et e-mail publics, saisis par le vendeur ; jamais ceux, privés, de son compte. */
  telephone?: string;
  email?: string;
  /** Site internet (adresse complète) et compte Instagram (sans « @ »), publics et facultatifs. */
  siteInternet?: string;
  instagram?: string;
  /** Photo de profil de la boutique (adresse publique), envoyée par le vendeur. */
  photo?: string;
  /** Spécialités du menu Talents (« artisan-d-art/ceramique ») ; vide si la boutique n'est pas un talent. */
  talents?: string[];
};

export type PhotoObjet = {
  src: string;
  alt?: string;
  /** Vrai si le décor a été généré : l'image est alors signalée comme « mise en situation ». */
  miseEnSituation?: boolean;
};

export type Objet = {
  id: string;
  slug: string;
  universSlug: string;
  marchandId?: string;
  nom: string;
  nomCourt?: string;
  /** Lieu et date, par exemple « France, vers 1760 ». */
  origine: string;
  /** Estampille ou signature, par exemple « Estampillée P. Roussel ». */
  signature?: string;
  /** Prix en euros, sans centimes. */
  prix: number;
  /** Valeurs de filtres, rangées par clé de groupe : { style: ["Louis XV"] }. */
  attributs: Record<string, string[]>;
  photos: PhotoObjet[];
  histoire?: string;
  dimensions?: string;
  etat?: string;
  livraison?: string;
  /** Date de mise en ligne (format ISO). */
  publieLe: string;
  /** Place choisie par le vendeur dans sa boutique (1 = premier) ; absente si jamais classé. */
  rangBoutique?: number;
};

/** Un objet accompagné de son univers et de son marchand. */
export type ObjetComplet = Objet & {
  univers: Univers;
  marchand?: Marchand;
};

export type Catalogue = {
  univers: Univers[];
  marchands: Marchand[];
  objets: ObjetComplet[];
};

/** Ce qu'il faut pour afficher une carte objet (listes, favoris). */
export type CarteObjet = {
  slug: string;
  nom: string;
  meta: string;
  prix: number;
  image?: string;
};
