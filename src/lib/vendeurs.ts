import "server-only";
import type { Profil } from "./depot";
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

export type Vendeur = {
  id: string;
  userId?: string;
  marchandId?: string;
  profil: Profil;
  nom: string;
  societe?: string;
  email: string;
  telephone: string;
  ville?: string;
  /** Tickets restants (sans compter ceux réservés par les dépôts en attente). */
  tickets: number;
  compteTest: boolean;
  actif: boolean;
  noteInterne?: string;
  codeCreeLe?: string;
  creeLe: string;
};

type Ligne = {
  id: string;
  user_id: string | null;
  marchand_id: string | null;
  profil: Profil;
  nom: string;
  societe: string | null;
  email: string;
  telephone: string;
  ville: string | null;
  tickets: number;
  compte_test: boolean;
  actif: boolean;
  note_interne: string | null;
  code_cree_le: string | null;
  created_at: string;
};

const versVendeur = (l: Ligne): Vendeur => ({
  id: l.id,
  userId: l.user_id ?? undefined,
  marchandId: l.marchand_id ?? undefined,
  profil: l.profil,
  nom: l.nom,
  societe: l.societe ?? undefined,
  email: l.email,
  telephone: l.telephone,
  ville: l.ville ?? undefined,
  tickets: l.tickets,
  compteTest: l.compte_test,
  actif: l.actif,
  noteInterne: l.note_interne ?? undefined,
  codeCreeLe: l.code_cree_le ?? undefined,
  creeLe: l.created_at,
});

/** Le nom affiché du vendeur : sa boutique ou son atelier, sinon son nom. */
export const nomPublic = (vendeur: Pick<Vendeur, "nom" | "societe">) => vendeur.societe ?? vendeur.nom;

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
    illimite: vendeur.compteTest,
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
