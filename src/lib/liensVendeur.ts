/** Adresses de l'espace vendeur, utilisables aussi dans le navigateur. */
export const LIEN_CONNEXION_VENDEUR = "/connexion";
export const LIEN_ESPACE_VENDEUR = "/espace-professionnel/mon-espace";
/** Page publique : les conditions de l'adhésion (lien « Adhésion » du menu). */
export const LIEN_ADHESION = "/adhesion";
/** Création d'un compte professionnel, ouvert après validation des justificatifs par TROOVANTE. */
export const LIEN_INSCRIPTION_VENDEUR = "/adhesion/inscription";
/** Confirmation affichée une fois la demande d'adhésion envoyée. */
export const LIEN_INSCRIPTION_ENVOYEE = "/adhesion/inscription/envoyee";
/** Cible du petit bonhomme : mène à l'espace de la personne connectée, sinon à la connexion unique. */
export const LIEN_MON_ESPACE = "/connexion";
export const LIEN_DEPOT_VENDEUR = "/espace-professionnel/deposer";
export const LIEN_DEMANDES_VENDEUR = "/espace-professionnel/demandes";
export const LIEN_REGLAGES_VENDEUR = "/espace-professionnel/reglages";
/** Page publique d'un marchand (sa boutique) : présentation, adresse et objets en vente. */
export const lienBoutique = (slugMarchand: string) => `/marchands/${slugMarchand}`;
