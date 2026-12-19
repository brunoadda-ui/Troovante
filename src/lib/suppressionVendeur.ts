import "server-only";
import { ADMINS } from "./auth";
import { STOCKAGE_PHOTOS } from "./depot";
import { STOCKAGE_JUSTIFICATIFS } from "./justificatifs";
import { supabaseAdmin } from "./supabaseAdmin";
import { viderDossier } from "./suppressionDepot";
import { lireVendeur } from "./vendeurs";

type Resultat = { ok: true } | { ok: false; message: string };

const refus = (message: string): Resultat => ({ ok: false, message });

/**
 * Supprime définitivement un vendeur refusé ou en attente de validation : compte de
 * connexion, boutique, photo de profil, justificatifs, puis sa fiche (et ses tickets).
 * La fiche part en dernier : si une étape échoue, le vendeur reste dans la liste et on
 * peut relancer la suppression. À n'appeler qu'après exigerAdmin().
 */
export async function supprimerVendeurNonValide(vendeurId: string): Promise<Resultat> {
  const vendeur = await lireVendeur(vendeurId);
  if (!vendeur) return refus("Ce vendeur est introuvable (il a peut-être déjà été supprimé).");
  if (vendeur.validation === "validee") return refus("Un vendeur validé ne peut pas être supprimé. Vous pouvez désactiver son compte.");
  if (ADMINS.includes(vendeur.email.toLowerCase())) return refus("Cette adresse sert à l’espace privé : ce compte ne peut pas être supprimé ici.");

  const base = supabaseAdmin();

  const depots = await base.from("depots").select("id").eq("vendeur_id", vendeur.id).limit(1);
  if (depots.error) return refus(`Lecture des dépôts impossible : ${depots.error.message}`);
  if (depots.data.length > 0) return refus("Ce vendeur a des dépôts. Supprimez-les d’abord, puis recommencez.");
  if (vendeur.marchandId) {
    const objets = await base.from("objets").select("id").eq("marchand_id", vendeur.marchandId).limit(1);
    if (objets.error) return refus(`Lecture des objets impossible : ${objets.error.message}`);
    if (objets.data.length > 0) return refus("La boutique de ce vendeur contient des objets. Supprimez-les d’abord, puis recommencez.");
  }

  // Le compte de connexion, sauf s'il sert aussi à un acheteur (il serait effacé avec ses favoris).
  if (vendeur.userId) {
    const acheteur = await base.from("acheteurs").select("id").eq("user_id", vendeur.userId).limit(1);
    if (acheteur.error) return refus(`Lecture des acheteurs impossible : ${acheteur.error.message}`);
    if (acheteur.data.length === 0) {
      const compte = await base.auth.admin.deleteUser(vendeur.userId);
      if (compte.error && compte.error.status !== 404) return refus(`Suppression du compte de connexion impossible : ${compte.error.message}`);
    }
  }

  const chemins = [
    vendeur.entreprise?.justificatifAffiliation,
    vendeur.entreprise?.justificatifVigilance,
    vendeur.entreprise?.justificatifKbis,
  ].filter((chemin): chemin is string => Boolean(chemin));
  if (chemins.length > 0) {
    const retrait = await base.storage.from(STOCKAGE_JUSTIFICATIFS).remove(chemins);
    if (retrait.error) return refus(`Suppression des justificatifs impossible, réessayez : ${retrait.error.message}`);
  }

  if (vendeur.marchandId) {
    const photos = await viderDossier(STOCKAGE_PHOTOS, `marchands/${vendeur.marchandId}`);
    if (photos) return refus(`Suppression de la photo de profil impossible, réessayez : ${photos}`);
    const boutique = await base.from("marchands").delete().eq("id", vendeur.marchandId);
    if (boutique.error) return refus(`Suppression de la boutique impossible, réessayez : ${boutique.error.message}`);
  }

  const fiche = await base.from("vendeurs").delete().eq("id", vendeur.id);
  if (fiche.error) return refus(`Suppression de la fiche impossible, réessayez : ${fiche.error.message}`);
  return { ok: true };
}
