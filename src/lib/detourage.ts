import "server-only";
import { randomUUID } from "node:crypto";
import { PREFIXE_DETOUREE, STOCKAGE_DEPOTS, estDetouree } from "./depot";
import { lireDepot } from "./depots";
import { supabaseAdmin } from "./supabaseAdmin";

/**
 * Détourage de la photo 1 d'un dépôt sur fond blanc, par Photoroom. L'objet
 * est découpé tel quel (il n'est pas redessiné) puis centré, avec une marge
 * égale, dans le format 4:5 de la photo principale d'une fiche. L'image est
 * placée en tête des photos du dépôt : c'est elle qui ouvrira la fiche.
 * Le vendeur ne la voit pas avant la publication (voir `photosDuVendeur`).
 *
 * Référence : https://docs.photoroom.com/image-editing-api-plus-plan
 */

const PHOTOROOM_URL = "https://image-api.photoroom.com/v2/edit";
const clePhotoroom = process.env.PHOTOROOM_API_KEY?.trim() || undefined;

/** Garde-fou de coût : au-delà de ce nombre de dépôts reçus dans la journée, le détourage automatique s'arrête. */
const DETOURAGES_AUTO_PAR_JOUR = 40;

export const detourageConfigure = Boolean(clePhotoroom);

/**
 * Détoure la photo 1 du vendeur et l'ajoute en tête du dépôt, à la place d'un
 * éventuel détourage précédent. Renvoie un message d'échec, ou rien si tout s'est bien passé.
 */
export async function detourer(depotId: string): Promise<string | undefined> {
  if (!clePhotoroom) return "La clé Photoroom (PHOTOROOM_API_KEY) n’est pas renseignée.";

  const depot = await lireDepot(depotId);
  const source = depot?.photosOrigine.find((chemin) => !estDetouree(chemin));
  if (!depot || !source) return "Ce dépôt n’a pas de photo à détourer.";

  try {
    const base = supabaseAdmin();
    // Photoroom vient chercher la photo lui-même, par une adresse valable dix minutes.
    const lien = await base.storage.from(STOCKAGE_DEPOTS).createSignedUrl(source, 600);
    if (lien.error) throw new Error(`photo d'origine illisible (${lien.error.message})`);

    const formulaire = new FormData();
    formulaire.append("imageUrl", lien.data.signedUrl);
    formulaire.append("background.color", "FFFFFF");
    formulaire.append("padding", "0.1");
    formulaire.append("outputSize", "1600x2000");
    formulaire.append("export.format", "jpeg");
    const reponse = await fetch(PHOTOROOM_URL, {
      method: "POST",
      headers: { "x-api-key": clePhotoroom },
      body: formulaire,
      signal: AbortSignal.timeout(90_000),
    });
    if (!reponse.ok) {
      throw new Error(`Photoroom a répondu ${reponse.status} : ${(await reponse.text()).slice(0, 300)}`);
    }

    const chemin = `${depotId}/${PREFIXE_DETOUREE}${randomUUID()}.jpg`;
    const envoi = await base.storage
      .from(STOCKAGE_DEPOTS)
      .upload(chemin, await reponse.arrayBuffer(), { contentType: "image/jpeg" });
    if (envoi.error) throw new Error(`enregistrement de l'image impossible (${envoi.error.message})`);

    // Relu juste avant d'écrire : TROOVANTE a pu changer les photos pendant le détourage.
    const actuel = await lireDepot(depotId);
    if (!actuel) throw new Error("le dépôt n'existe plus");
    const anciennes = actuel.photosOrigine.filter(estDetouree);
    const suivi = await base
      .from("depots")
      .update({ photos_origine: [chemin, ...actuel.photosOrigine.filter((c) => !estDetouree(c))] })
      .eq("id", depotId);
    if (suivi.error) throw new Error(`mise à jour du dépôt impossible (${suivi.error.message})`);
    if (anciennes.length > 0) await base.storage.from(STOCKAGE_DEPOTS).remove(anciennes);
    return undefined;
  } catch (erreur) {
    const motif = erreur instanceof Error ? erreur.message : String(erreur);
    console.error(`Détourage du dépôt ${depotId} impossible :`, motif);
    return `Le détourage a échoué : ${motif}`;
  }
}

/** Détourage lancé à la réception de chaque dépôt, après la réponse au vendeur. */
export async function detourerAuto(depotId: string): Promise<void> {
  if (!clePhotoroom) return;
  try {
    const debutDuJour = new Date();
    debutDuJour.setHours(0, 0, 0, 0);
    const { count } = await supabaseAdmin()
      .from("depots")
      .select("id", { count: "exact", head: true })
      .gte("created_at", debutDuJour.toISOString());
    if ((count ?? 0) > DETOURAGES_AUTO_PAR_JOUR) {
      console.warn("Détourage automatique suspendu : trop de dépôts reçus aujourd'hui.");
      return;
    }
    await detourer(depotId);
  } catch (erreur) {
    console.error("Détourage automatique impossible :", erreur);
  }
}
