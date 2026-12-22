import "server-only";
import { supabaseAdmin } from "./supabaseAdmin";

/**
 * Les comptes acheteurs et leurs favoris. Tout passe par la clé secrète : à
 * n'appeler qu'après avoir vérifié qui est connecté (`exigerAcheteur()` ou
 * `exigerAdmin()`).
 */

export type Acheteur = {
  id: string;
  userId?: string;
  prenom: string;
  nom: string;
  email: string;
  telephone?: string;
  professionnel: boolean;
  societe?: string;
  siret?: string;
  adresse?: string;
  complement?: string;
  codePostal?: string;
  ville?: string;
  actif: boolean;
  emailVerifie: boolean;
  cguAccepteesLe?: string;
  creeLe: string;
};

type Ligne = {
  id: string;
  user_id: string | null;
  prenom: string;
  nom: string;
  email: string;
  telephone: string | null;
  professionnel: boolean;
  societe: string | null;
  siret: string | null;
  adresse: string | null;
  complement: string | null;
  code_postal: string | null;
  ville: string | null;
  actif: boolean;
  email_verifie: boolean;
  cgu_acceptees_le: string | null;
  created_at: string;
};

const versAcheteur = (l: Ligne): Acheteur => ({
  id: l.id,
  userId: l.user_id ?? undefined,
  prenom: l.prenom,
  nom: l.nom,
  email: l.email,
  telephone: l.telephone ?? undefined,
  professionnel: l.professionnel,
  societe: l.societe ?? undefined,
  siret: l.siret ?? undefined,
  adresse: l.adresse ?? undefined,
  complement: l.complement ?? undefined,
  codePostal: l.code_postal ?? undefined,
  ville: l.ville ?? undefined,
  actif: l.actif,
  emailVerifie: l.email_verifie,
  cguAccepteesLe: l.cgu_acceptees_le ?? undefined,
  creeLe: l.created_at,
});

export const nomComplet = (a: Pick<Acheteur, "prenom" | "nom">) => `${a.prenom} ${a.nom}`;

/** « 12345678901234 » → « 123 456 789 01234 » */
export const siretLisible = (siret: string) => siret.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, "$1 $2 $3 $4");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function acheteurDuCompte(userId: string): Promise<Acheteur | undefined> {
  const { data, error } = await supabaseAdmin().from("acheteurs").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`Lecture de l'acheteur impossible : ${error.message}`);
  return data ? versAcheteur(data as Ligne) : undefined;
}

export async function lireAcheteur(id: string): Promise<Acheteur | undefined> {
  if (!UUID.test(id)) return undefined;
  const { data, error } = await supabaseAdmin().from("acheteurs").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Lecture de l'acheteur impossible : ${error.message}`);
  return data ? versAcheteur(data as Ligne) : undefined;
}

export async function listerAcheteurs(): Promise<Acheteur[]> {
  const { data, error } = await supabaseAdmin()
    .from("acheteurs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(`Lecture des acheteurs impossible : ${error.message}`);
  return (data as Ligne[]).map(versAcheteur);
}

// ---------------------------------------------------------------------------
// Favoris
// ---------------------------------------------------------------------------

/** Au-delà, les plus anciens favoris ne sont plus gardés (même limite que dans le navigateur). */
export const FAVORIS_MAX = 200;

const SLUG = /^[a-z0-9][a-z0-9-]{0,199}$/;
export const slugValide = (slug: unknown): slug is string => typeof slug === "string" && SLUG.test(slug);

/** Les favoris de l'acheteur, du plus récent au plus ancien. */
export async function favorisDe(acheteurId: string): Promise<string[]> {
  const { data, error } = await supabaseAdmin()
    .from("favoris")
    .select("objet_slug")
    .eq("acheteur_id", acheteurId)
    .order("created_at", { ascending: false })
    .limit(FAVORIS_MAX);
  if (error) throw new Error(`Lecture des favoris impossible : ${error.message}`);
  return (data as { objet_slug: string }[]).map((l) => l.objet_slug);
}

export async function ajouterFavoris(acheteurId: string, slugs: string[]): Promise<void> {
  const valides = [...new Set(slugs.filter(slugValide))].slice(0, FAVORIS_MAX);
  if (valides.length === 0) return;
  // Le plus récent en tête : on l'enregistre en dernier.
  const maintenant = Date.now();
  const lignes = valides.map((objet_slug, rang) => ({
    acheteur_id: acheteurId,
    objet_slug,
    created_at: new Date(maintenant - rang).toISOString(),
  }));
  const { error } = await supabaseAdmin()
    .from("favoris")
    .upsert(lignes, { onConflict: "acheteur_id,objet_slug", ignoreDuplicates: true });
  if (error) throw new Error(`Enregistrement des favoris impossible : ${error.message}`);
}

export async function retirerFavori(acheteurId: string, slug: string): Promise<void> {
  if (!slugValide(slug)) return;
  const { error } = await supabaseAdmin().from("favoris").delete().eq("acheteur_id", acheteurId).eq("objet_slug", slug);
  if (error) throw new Error(`Suppression du favori impossible : ${error.message}`);
}

/**
 * Nombre de personnes qui ont mis l'objet en favori (acheteurs connectés et visiteurs sans
 * compte), pour le compteur public de la fiche. Ne révèle pas qui. Une lecture impossible
 * compte pour 0 : la fiche s'affiche quand même.
 */
export async function nombreDeFavoris(slug: string): Promise<number> {
  if (!slugValide(slug)) return 0;
  const base = supabaseAdmin();
  const [acheteurs, visiteurs] = await Promise.all([
    base.from("favoris").select("objet_slug", { count: "exact", head: true }).eq("objet_slug", slug),
    base.from("favoris_visiteurs").select("objet_slug", { count: "exact", head: true }).eq("objet_slug", slug),
  ]);
  return (acheteurs.error ? 0 : (acheteurs.count ?? 0)) + (visiteurs.error ? 0 : (visiteurs.count ?? 0));
}

export async function compterFavoris(acheteurIds: string[]): Promise<Record<string, number>> {
  if (acheteurIds.length === 0) return {};
  const { data, error } = await supabaseAdmin().from("favoris").select("acheteur_id").in("acheteur_id", acheteurIds);
  if (error) throw new Error(`Lecture des favoris impossible : ${error.message}`);
  const comptes: Record<string, number> = {};
  for (const l of data as { acheteur_id: string }[]) comptes[l.acheteur_id] = (comptes[l.acheteur_id] ?? 0) + 1;
  return comptes;
}

// ---------------------------------------------------------------------------
// Demandes envoyées
// ---------------------------------------------------------------------------

export type DemandeAcheteur = {
  id: string;
  type: "achat" | "question";
  objetNom?: string;
  objetSlug?: string;
  message?: string;
  creeLe: string;
};

export async function demandesDe(acheteurId: string): Promise<DemandeAcheteur[]> {
  const { data, error } = await supabaseAdmin()
    .from("demandes")
    .select("id, type, objet_nom, message, created_at, objets (slug)")
    .eq("acheteur_id", acheteurId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Lecture des demandes impossible : ${error.message}`);
  return (
    data as unknown as {
      id: string;
      type: "achat" | "question";
      objet_nom: string | null;
      message: string | null;
      created_at: string;
      objets: { slug: string } | null;
    }[]
  ).map((l) => ({
    id: l.id,
    type: l.type,
    objetNom: l.objet_nom ?? undefined,
    objetSlug: l.objets?.slug,
    message: l.message ?? undefined,
    creeLe: l.created_at,
  }));
}
