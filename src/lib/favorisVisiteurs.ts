import "server-only";
import { FAVORIS_MAX, slugValide } from "./acheteurs";
import { supabaseAdmin } from "./supabaseAdmin";

/**
 * Les favoris des visiteurs sans compte acheteur (vendeurs compris), gardés
 * uniquement pour le compteur des fiches. Le visiteur est un numéro tiré au
 * hasard dans son navigateur : on ne sait pas qui il est.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const visiteurValide = (id: unknown): id is string => typeof id === "string" && UUID.test(id);

/** Remplace les favoris de ce visiteur par la liste donnée (vide : tout est effacé). */
export async function remplacerFavorisVisiteur(visiteurId: string, slugs: unknown[]): Promise<void> {
  const base = supabaseAdmin();
  const demandes = [...new Set(slugs.slice(0, FAVORIS_MAX).filter(slugValide))];

  // Un objet retiré du catalogue peut rester dans la liste du navigateur : on l'ignore.
  let voulus: string[] = [];
  if (demandes.length > 0) {
    const { data, error } = await base.from("objets").select("slug").in("slug", demandes);
    if (error) throw new Error(`Lecture des objets impossible : ${error.message}`);
    voulus = (data as { slug: string }[]).map((l) => l.slug);
  }

  let menage = base.from("favoris_visiteurs").delete().eq("visiteur_id", visiteurId);
  if (voulus.length > 0) menage = menage.not("objet_slug", "in", `(${voulus.join(",")})`);
  const { error: erreurMenage } = await menage;
  if (erreurMenage) throw new Error(`Ménage des favoris impossible : ${erreurMenage.message}`);

  if (voulus.length === 0) return;
  const { error } = await base.from("favoris_visiteurs").upsert(
    voulus.map((objet_slug) => ({ visiteur_id: visiteurId, objet_slug })),
    { onConflict: "visiteur_id,objet_slug", ignoreDuplicates: true },
  );
  if (error) throw new Error(`Enregistrement des favoris impossible : ${error.message}`);
}
