/**
 * Le justificatif qu'un professionnel peut joindre à sa demande d'adhésion
 * (facultatif) : il choisit le type de document, puis joint le fichier.
 * Rangé dans l'espace de stockage privé « justificatifs » : seul le serveur
 * du site (et donc l'espace privé) peut le lire.
 *
 * Chaque type a sa colonne dans la table des vendeurs (justificatif_<cle>).
 * Les vendeurs inscrits avant le 7 décembre 2026 ont pu joindre à la fois
 * l'attestation de vigilance et l'attestation d'affiliation.
 */

export const STOCKAGE_JUSTIFICATIFS = "justificatifs";

export const JUSTIFICATIFS = [
  { cle: "affiliation", libelle: "Attestation d’affiliation URSSAF" },
  { cle: "vigilance", libelle: "Attestation de vigilance URSSAF" },
  { cle: "kbis", libelle: "Extrait Kbis" },
] as const;

/**
 * Les deux documents proposés dans le formulaire « Devenir vendeur » depuis le
 * 18 décembre 2026. L'attestation d'affiliation reste lisible dans l'espace privé
 * pour les vendeurs qui l'ont jointe avant.
 */
export const JUSTIFICATIFS_PROPOSES = [
  { cle: "vigilance", libelle: "Attestation URSSAF" },
  { cle: "kbis", libelle: "Extrait Kbis" },
] as const;

export type CleJustificatif = (typeof JUSTIFICATIFS)[number]["cle"];

export const estCleJustificatif = (valeur: unknown): valeur is CleJustificatif =>
  JUSTIFICATIFS.some((j) => j.cle === valeur);

export const libelleJustificatif = (cle: CleJustificatif) => JUSTIFICATIFS.find((j) => j.cle === cle)!.libelle;

/** Formats acceptés et extension du fichier rangé. */
export const FORMATS_JUSTIFICATIF: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const TAILLE_JUSTIFICATIF_MAX = 10 * 1024 * 1024;
