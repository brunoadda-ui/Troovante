import "server-only";
import type { Profil } from "./depot";
import { JUSTIFICATIFS, STOCKAGE_JUSTIFICATIFS, type CleJustificatif } from "./justificatifs";
import { supabaseAdmin } from "./supabaseAdmin";

/**
 * Les vendeurs de l'espace vendeur et leurs tickets. Tout passe par la clé
 * secrète : à n'appeler qu'après avoir vérifié qui est connecté
 * (`exigerAdmin()` ou `exigerVendeur()`).
 *
 * Règle des tickets : un ticket met un objet en ligne jusqu'à sa vente ou son
 * retrait. Il est réservé au dépôt et décompté à la publication ; un objet
 * refusé ne coûte rien.
 */

/**
 * Tant que c'est vrai, les tickets ne limitent plus rien : tout vendeur dépose
 * et remet en ligne autant d'objets qu'il veut, et aucun ticket n'est décompté.
 * Repasser à `false` pour rétablir la limite.
 */
export const TICKETS_ILLIMITES = true;

/** Un compte créé depuis le site attend la vérification de ses justificatifs par TROOVANTE. */
export type Validation = "en_attente" | "validee" | "refusee";

/**
 * L'entreprise du vendeur, telle que trouvée dans l'annuaire officiel à l'inscription,
 * et ses justificatifs. Le SIREN est facultatif depuis le 15 décembre 2026 : un
 * vendeur peut n'avoir que des justificatifs.
 */
export type EntrepriseVendeur = {
  siren?: string;
  siret?: string;
  raisonSociale?: string;
  adresse?: string;
  dirigeant?: string;
  justificatifVigilance?: string;
  justificatifAffiliation?: string;
  justificatifKbis?: string;
};

export type Vendeur = {
  id: string;
  userId?: string;
  marchandId?: string;
  profil: Profil;
  /** Prénom du contact (colonne ajoutée le 18 décembre 2026 ; avant, `nom` contenait « Prénom Nom »). */
  prenom?: string;
  nom: string;
  societe?: string;
  email: string;
  telephone: string;
  ville?: string;
  /** Tickets restants (sans compter ceux réservés par les dépôts en attente). */
  tickets: number;
  compteTest: boolean;
  actif: boolean;
  validation: Validation;
  validationLe?: string;
  /** Absente pour les comptes créés par TROOVANTE avant l'arrivée du SIREN. */
  entreprise?: EntrepriseVendeur;
  noteInterne?: string;
  codeCreeLe?: string;
  creeLe: string;
};

type Ligne = {
  id: string;
  user_id: string | null;
  marchand_id: string | null;
  profil: Profil;
  // Colonne ajoutée le 18 décembre 2026 : absente tant que la mise à jour SQL n'est pas passée.
  prenom?: string | null;
  nom: string;
  societe: string | null;
  email: string;
  telephone: string;
  ville: string | null;
  tickets: number;
  compte_test: boolean;
  actif: boolean;
  // Colonnes ajoutées le 7 décembre 2026 : absentes tant que la mise à jour SQL n'est pas passée.
  validation?: Validation | null;
  validation_le?: string | null;
  siren?: string | null;
  siret?: string | null;
  raison_sociale?: string | null;
  adresse_entreprise?: string | null;
  dirigeant?: string | null;
  justificatif_vigilance?: string | null;
  justificatif_affiliation?: string | null;
  // Colonne ajoutée le 7 décembre 2026 (extrait Kbis).
  justificatif_kbis?: string | null;
  note_interne: string | null;
  code_cree_le: string | null;
  created_at: string;
};

const versVendeur = (l: Ligne): Vendeur => ({
  id: l.id,
  userId: l.user_id ?? undefined,
  marchandId: l.marchand_id ?? undefined,
  profil: l.profil,
  prenom: l.prenom ?? undefined,
  nom: l.nom,
  societe: l.societe ?? undefined,
  email: l.email,
  telephone: l.telephone,
  ville: l.ville ?? undefined,
  tickets: l.tickets,
  compteTest: l.compte_test,
  actif: l.actif,
  validation: l.validation ?? "validee",
  validationLe: l.validation_le ?? undefined,
  entreprise:
    l.siren || l.justificatif_vigilance || l.justificatif_affiliation || l.justificatif_kbis
    ? {
        siren: l.siren ?? undefined,
        siret: l.siret ?? undefined,
        raisonSociale: l.raison_sociale ?? undefined,
        adresse: l.adresse_entreprise ?? undefined,
        dirigeant: l.dirigeant ?? undefined,
        justificatifVigilance: l.justificatif_vigilance ?? undefined,
        justificatifAffiliation: l.justificatif_affiliation ?? undefined,
        justificatifKbis: l.justificatif_kbis ?? undefined,
      }
    : undefined,
  noteInterne: l.note_interne ?? undefined,
  codeCreeLe: l.code_cree_le ?? undefined,
  creeLe: l.created_at,
});

/** Le nom affiché du vendeur : sa boutique ou son atelier, sinon son nom. */
export const nomPublic = (vendeur: Pick<Vendeur, "nom" | "societe" | "prenom">) =>
  vendeur.societe ?? nomComplet(vendeur);

/** « Prénom Nom » du contact. */
export const nomComplet = (vendeur: Pick<Vendeur, "nom" | "prenom">) =>
  [vendeur.prenom, vendeur.nom].filter(Boolean).join(" ");

/**
 * Prénom et nom pour les deux champs des réglages. Les comptes d'avant le
 * 18 décembre 2026 n'ont que « Prénom Nom » dans `nom` : le premier mot
 * sert alors de prénom, à corriger par le vendeur si besoin.
 */
export function prenomEtNom(vendeur: Pick<Vendeur, "nom" | "prenom">): { prenom: string; nom: string } {
  if (vendeur.prenom) return { prenom: vendeur.prenom, nom: vendeur.nom };
  const [premier = "", ...reste] = vendeur.nom.trim().split(/\s+/);
  return reste.length > 0 ? { prenom: premier, nom: reste.join(" ") } : { prenom: "", nom: premier };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function lireVendeur(id: string): Promise<Vendeur | undefined> {
  if (!UUID.test(id)) return undefined;
  const { data, error } = await supabaseAdmin().from("vendeurs").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Lecture du vendeur impossible : ${error.message}`);
  return data ? versVendeur(data as Ligne) : undefined;
}

export async function vendeurDuCompte(userId: string): Promise<Vendeur | undefined> {
  const { data, error } = await supabaseAdmin().from("vendeurs").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`Lecture du vendeur impossible : ${error.message}`);
  return data ? versVendeur(data as Ligne) : undefined;
}

export async function listerVendeurs(): Promise<Vendeur[]> {
  const { data, error } = await supabaseAdmin()
    .from("vendeurs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`Lecture des vendeurs impossible : ${error.message}`);
  return (data as Ligne[]).map(versVendeur);
}

/** Nombre de dépôts en attente de validation, par vendeur : chacun réserve un ticket. */
export async function reservations(vendeurIds?: string[]): Promise<Record<string, number>> {
  let requete = supabaseAdmin().from("depots").select("vendeur_id").eq("statut", "nouveau").not("vendeur_id", "is", null);
  if (vendeurIds) requete = requete.in("vendeur_id", vendeurIds);
  const { data, error } = await requete;
  if (error) throw new Error(`Lecture des dépôts impossible : ${error.message}`);
  const comptes: Record<string, number> = {};
  for (const ligne of data as { vendeur_id: string }[]) comptes[ligne.vendeur_id] = (comptes[ligne.vendeur_id] ?? 0) + 1;
  return comptes;
}

export type SoldeTickets = {
  /** Un compte de test a des tickets illimités. */
  illimite: boolean;
  restants: number;
  reserves: number;
  /** Ce qui reste pour un nouveau dépôt : restants − réservés. */
  disponibles: number;
};

export async function soldeTickets(vendeur: Vendeur): Promise<SoldeTickets> {
  const reserves = (await reservations([vendeur.id]))[vendeur.id] ?? 0;
  return {
    illimite: TICKETS_ILLIMITES || vendeur.compteTest,
    restants: vendeur.tickets,
    reserves,
    disponibles: Math.max(0, vendeur.tickets - reserves),
  };
}

export type MouvementTickets = {
  id: string;
  quantite: number;
  motif: "offert" | "publication" | "correction";
  depotId?: string;
  note?: string;
  creeLe: string;
};

export async function mouvementsTickets(vendeurId: string): Promise<MouvementTickets[]> {
  const { data, error } = await supabaseAdmin()
    .from("tickets_mouvements")
    .select("id, quantite, motif, depot_id, note, created_at")
    .eq("vendeur_id", vendeurId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Lecture des tickets impossible : ${error.message}`);
  return (
    data as { id: string; quantite: number; motif: MouvementTickets["motif"]; depot_id: string | null; note: string | null; created_at: string }[]
  ).map((l) => ({
    id: l.id,
    quantite: l.quantite,
    motif: l.motif,
    depotId: l.depot_id ?? undefined,
    note: l.note ?? undefined,
    creeLe: l.created_at,
  }));
}

/**
 * Ajoute (quantité positive) ou retire (négative) des tickets, en notant le
 * mouvement. Renvoie le nouveau solde, ou un message si l'opération est refusée.
 */
export async function bougerTickets(
  vendeurId: string,
  quantite: number,
  motif: MouvementTickets["motif"],
  options: { depotId?: string; note?: string } = {},
): Promise<{ ok: true; solde: number } | { ok: false; message: string }> {
  const { data, error } = await supabaseAdmin().rpc("mouvement_tickets", {
    p_vendeur: vendeurId,
    p_quantite: quantite,
    p_motif: motif,
    p_depot: options.depotId ?? null,
    p_note: options.note ?? null,
  });
  if (error) {
    if (error.message.includes("tickets_check")) return { ok: false, message: "Le vendeur n’a pas assez de tickets." };
    return { ok: false, message: `Mise à jour des tickets impossible : ${error.message}` };
  }
  return { ok: true, solde: data as number };
}

/** Initiales du nom affiché, pour le rond du menu : « SCP LA MARNE » → « LM » (la forme juridique est sautée). */
export function initiales(nom: string): string {
  const mots = nom
    .split(/[\s\-'’]+/)
    .filter((mot) => mot.length > 0 && !/^(scp|sarl|sas|sasu|sa|eurl|ei|snc)$/i.test(mot));
  const choisis = mots.length > 0 ? mots : nom.split(/\s+/).filter(Boolean);
  return choisis
    .slice(0, 2)
    .map((mot) => mot[0])
    .join("")
    .toUpperCase();
}

/** Le solde de tickets en une phrase : « 12 tickets disponibles », « Tickets illimités ». */
export function phraseTickets(solde: SoldeTickets): string {
  if (solde.illimite) return "Tickets illimités";
  const n = solde.disponibles;
  return `${n} ticket${n > 1 ? "s" : ""} disponible${n > 1 ? "s" : ""}`;
}

/**
 * Les justificatifs joints par le vendeur, avec un lien de lecture valable une
 * heure (espace privé seulement). Un seul pour les inscrits depuis le
 * 7 décembre 2026, parfois deux pour les plus anciens, parfois aucun.
 */
export async function liensJustificatifs(vendeur: Vendeur): Promise<{ libelle: string; lien?: string }[]> {
  const chemins: Record<CleJustificatif, string | undefined> = {
    affiliation: vendeur.entreprise?.justificatifAffiliation,
    vigilance: vendeur.entreprise?.justificatifVigilance,
    kbis: vendeur.entreprise?.justificatifKbis,
  };
  const stockage = supabaseAdmin().storage.from(STOCKAGE_JUSTIFICATIFS);
  const liens: { libelle: string; lien?: string }[] = [];
  for (const { cle, libelle } of JUSTIFICATIFS) {
    const chemin = chemins[cle];
    if (!chemin) continue;
    const { data, error } = await stockage.createSignedUrl(chemin, 3600);
    if (error) console.error(`Lien du justificatif « ${cle} » impossible :`, error.message);
    liens.push({ libelle, lien: data?.signedUrl });
  }
  return liens;
}
