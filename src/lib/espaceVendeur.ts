import "server-only";
import type { PhotoObjet } from "./types";
import { supabaseAdmin } from "./supabaseAdmin";
import type { Vendeur } from "./vendeurs";

/**
 * Les objets en ligne d'un vendeur et les demandes d'acheteurs qu'ils ont
 * reçues. Un objet appartient au vendeur quand il est publié sous son nom
 * public (marchand). À n'appeler qu'après `exigerVendeur()`.
 */

/** Nombre maximal de photos d'un objet en ligne (photos d'origine et mises en situation). */
export const PHOTOS_OBJET_MAX = 8;

export const STATUTS_OBJET_VENDEUR = ["publie", "vendu", "retire"] as const;
export type StatutObjetVendeur = (typeof STATUTS_OBJET_VENDEUR)[number];

export const ETIQUETTES_OBJET: Record<StatutObjetVendeur, string> = {
  publie: "En ligne",
  vendu: "Vendu",
  retire: "Retiré de la vente",
};

export type ObjetVendeur = {
  id: string;
  slug: string;
  nom: string;
  prix: number;
  statut: StatutObjetVendeur;
  photos: PhotoObjet[];
  origine: string;
  attributs: Record<string, string[]>;
  signature?: string;
  histoire?: string;
  dimensions?: string;
  etat?: string;
  publieLe?: string;
  /** Place choisie dans la boutique (1 = premier) ; absente si jamais classé. */
  rangBoutique?: number;
};

type Ligne = {
  id: string;
  slug: string;
  nom: string;
  prix: number;
  statut: string;
  photos: PhotoObjet[] | null;
  origine: string;
  attributs: Record<string, string[]> | null;
  signature: string | null;
  histoire: string | null;
  dimensions: string | null;
  etat: string | null;
  publie_le: string | null;
  rang_boutique?: number | null;
};

const versObjet = (l: Ligne): ObjetVendeur => ({
  id: l.id,
  slug: l.slug,
  nom: l.nom,
  prix: l.prix,
  statut: l.statut as StatutObjetVendeur,
  photos: l.photos ?? [],
  origine: l.origine,
  attributs: l.attributs ?? {},
  signature: l.signature ?? undefined,
  histoire: l.histoire ?? undefined,
  dimensions: l.dimensions ?? undefined,
  etat: l.etat ?? undefined,
  publieLe: l.publie_le ?? undefined,
  rangBoutique: l.rang_boutique ?? undefined,
});

const COLONNES = "id, slug, nom, prix, statut, photos, origine, attributs, signature, histoire, dimensions, etat, publie_le";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Les objets en ligne, vendus ou retirés du vendeur, du plus récent au plus ancien. */
export async function listerObjetsDuVendeur(vendeur: Vendeur): Promise<ObjetVendeur[]> {
  if (!vendeur.marchandId) return [];
  const { data, error } = await supabaseAdmin()
    .from("objets")
    // Toutes les colonnes : « rang_boutique » manque tant que sa mise à jour SQL n'est pas passée.
    .select("*")
    .eq("marchand_id", vendeur.marchandId)
    .in("statut", [...STATUTS_OBJET_VENDEUR])
    .order("publie_le", { ascending: false, nullsFirst: false })
    .limit(500);
  if (error) throw new Error(`Lecture des objets impossible : ${error.message}`);
  return (data as Ligne[]).map(versObjet);
}

/** Un objet du vendeur ; `undefined` s'il n'existe pas ou appartient à quelqu'un d'autre. */
export async function lireObjetDuVendeur(vendeur: Vendeur, id: string): Promise<ObjetVendeur | undefined> {
  if (!vendeur.marchandId || !UUID.test(id)) return undefined;
  const { data, error } = await supabaseAdmin()
    .from("objets")
    .select(COLONNES)
    .eq("id", id)
    .eq("marchand_id", vendeur.marchandId)
    .in("statut", [...STATUTS_OBJET_VENDEUR])
    .maybeSingle();
  if (error) throw new Error(`Lecture de l’objet impossible : ${error.message}`);
  return data ? versObjet(data as Ligne) : undefined;
}

export type DemandeAcheteur = {
  id: string;
  type: "achat" | "question";
  objetId: string;
  objetNom?: string;
  prenom: string;
  email?: string;
  telephone?: string;
  message?: string;
  creeLe: string;
};

/** Les demandes d'achat et questions reçues sur les objets du vendeur, de la plus récente à la plus ancienne. */
export async function listerDemandesDuVendeur(vendeur: Vendeur, objets?: ObjetVendeur[]): Promise<DemandeAcheteur[]> {
  const ids = (objets ?? (await listerObjetsDuVendeur(vendeur))).map((objet) => objet.id);
  if (ids.length === 0) return [];
  const { data, error } = await supabaseAdmin()
    .from("demandes")
    .select("id, type, objet_id, objet_nom, prenom, email, telephone, message, created_at")
    .in("objet_id", ids)
    .in("type", ["achat", "question"])
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error(`Lecture des demandes impossible : ${error.message}`);
  return (
    data as {
      id: string;
      type: DemandeAcheteur["type"];
      objet_id: string;
      objet_nom: string | null;
      prenom: string;
      email: string | null;
      telephone: string | null;
      message: string | null;
      created_at: string;
    }[]
  ).map((l) => ({
    id: l.id,
    type: l.type,
    objetId: l.objet_id,
    objetNom: l.objet_nom ?? undefined,
    prenom: l.prenom,
    email: l.email ?? undefined,
    telephone: l.telephone ?? undefined,
    message: l.message ?? undefined,
    creeLe: l.created_at,
  }));
}
