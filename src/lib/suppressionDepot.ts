import "server-only";
import { STOCKAGE_DEPOTS, STOCKAGE_PHOTOS } from "./depot";
import { lireDepot } from "./depots";
import { supabaseAdmin } from "./supabaseAdmin";

export type ResultatSuppression = { ok: true; slug?: string } | { ok: false; message: string };

/** Efface tous les fichiers d'un dossier du stockage (un seul niveau, comme les dépôts et les objets). */
export async function viderDossier(stockage: string, dossier: string): Promise<string | null> {
  const fichiers = supabaseAdmin().storage.from(stockage);
  const { data, error } = await fichiers.list(dossier, { limit: 1000 });
  if (error) return error.message;
  const chemins = (data ?? []).filter((f) => f.id).map((f) => `${dossier}/${f.name}`);
  if (chemins.length === 0) return null;
  const effacement = await fichiers.remove(chemins);
  return effacement.error ? effacement.error.message : null;
}

/**
 * Supprime définitivement un objet du catalogue : sa fiche (retirée du site en
 * premier), les favoris des acheteurs et ses photos publiques. Les demandes et
 * l'historique des tickets sont gardés (la base vide leur lien vers l'objet).
 */
export async function supprimerObjet(objetId: string): Promise<ResultatSuppression> {
  const base = supabaseAdmin();
  const { data: objet, error } = await base.from("objets").select("id, slug").eq("id", objetId).maybeSingle();
  if (error) return { ok: false, message: `Lecture de l’objet impossible : ${error.message}` };
  if (!objet) return { ok: true };

  const slug = objet.slug as string;
  const effacement = await base.from("objets").delete().eq("id", objet.id);
  if (effacement.error) return { ok: false, message: `Suppression de la fiche impossible : ${effacement.error.message}` };

  const favoris = await base.from("favoris").delete().eq("objet_slug", slug);
  if (favoris.error) console.error("Favoris de l'objet supprimé non effacés :", favoris.error.message);

  const photos = await viderDossier(STOCKAGE_PHOTOS, `objets/${objet.id}`);
  if (photos) console.error("Photos publiques de l'objet supprimé non effacées :", photos);

  return { ok: true, slug };
}

/**
 * Supprime définitivement un dépôt et, s'il a été publié, l'objet en ligne :
 * fiche du catalogue, photos publiques, favoris des acheteurs, photos privées du dépôt.
 * Les demandes d'acheteurs et l'historique des tickets sont gardés (leur lien vers
 * l'objet est simplement vidé par la base). À n'appeler qu'après exigerAdmin().
 */
export async function supprimerDepotEtObjet(depotId: string): Promise<ResultatSuppression> {
  const depot = await lireDepot(depotId);
  if (!depot) return { ok: false, message: "Ce dépôt est introuvable (il a peut-être déjà été supprimé)." };

  const base = supabaseAdmin();
  let slug: string | undefined;

  // 1. L'objet publié : d'abord retiré du site, pour qu'il disparaisse même si la suite échoue.
  if (depot.objetId) {
    const resultat = await supprimerObjet(depot.objetId);
    if (!resultat.ok) return resultat;
    slug = resultat.slug;
  }

  // 2. Le dépôt lui-même et ses photos privées.
  const effacement = await base.from("depots").delete().eq("id", depot.id);
  if (effacement.error) {
    return {
      ok: false,
      message: slug
        ? `L’objet est retiré du site, mais le dépôt n’a pas pu être supprimé : ${effacement.error.message}`
        : `Suppression du dépôt impossible : ${effacement.error.message}`,
    };
  }

  const photos = await viderDossier(STOCKAGE_DEPOTS, depot.id);
  if (photos) console.error("Photos privées du dépôt supprimé non effacées :", photos);

  return { ok: true, slug };
}
