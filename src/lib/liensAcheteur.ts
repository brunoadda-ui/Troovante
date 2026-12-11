/** Les adresses de l'espace acheteur, utilisables aussi dans le navigateur. */

export const LIEN_COMPTE = "/compte";
/** La connexion est unique pour tout le site (acheteurs et vendeurs). */
export const LIEN_CONNEXION_ACHETEUR = "/connexion";
const ANCIENNE_CONNEXION = "/compte/connexion";
export const LIEN_INSCRIPTION = "/compte/inscription";
export const LIEN_CONDITIONS = "/conditions-utilisation";
/** « Mot de passe oublié », pour tous les comptes du site (acheteurs, professionnels, espace privé). */
export const LIEN_OUBLI = "/mot-de-passe-oublie";
/** Page où mène le lien de l'e-mail : choix du nouveau mot de passe. */
export const LIEN_NOUVEAU_MDP = "/nouveau-mot-de-passe";

/**
 * Une page du site où revenir après la connexion. Toute autre valeur (adresse
 * d'un autre site, « //… », texte quelconque) est remplacée par « Mon compte ».
 */
export function retourSur(saisie: unknown): string {
  const valeur = typeof saisie === "string" ? saisie.trim() : "";
  if (!valeur.startsWith("/") || valeur.startsWith("//") || valeur.includes("\\") || valeur.length > 300) return LIEN_COMPTE;
  if (valeur.startsWith(LIEN_CONNEXION_ACHETEUR) || valeur.startsWith(ANCIENNE_CONNEXION) || valeur.startsWith(LIEN_INSCRIPTION)) return LIEN_COMPTE;
  return valeur;
}

/** Le lien de connexion qui ramène ensuite sur `retour`. */
export const lienConnexion = (retour: string) => `${LIEN_CONNEXION_ACHETEUR}?retour=${encodeURIComponent(retour)}`;
export const lienInscription = (retour: string) => `${LIEN_INSCRIPTION}?retour=${encodeURIComponent(retour)}`;
