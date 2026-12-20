import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { PREFIXE_DETOUREE, STOCKAGE_DEPOTS, estDetouree } from "./depot";
import { lireDepot } from "./depots";
import { supabaseAdmin } from "./supabaseAdmin";

/**
 * Détourage de la photo 1 d'un dépôt sur fond blanc. Photoroom découpe l'objet
 * tel quel, sans le redessiner (service « Remove Background », formule Basic à
 * 0,02 $ l'image, cinq fois moins chère que l'édition d'image). Le site le
 * centre ensuite lui-même sur fond blanc, avec une marge égale, dans le format
 * 4:5 de la photo principale d'une fiche. L'image est placée en tête des
 * photos du dépôt : c'est elle qui ouvrira la fiche. Le vendeur ne la voit pas
 * avant la publication (voir `photosDuVendeur`).
 *
 * Référence : https://docs.photoroom.com/remove-background-api-basic-plan
 */

const PHOTOROOM_URL = "https://sdk.photoroom.com/v1/segment";

/** Format de la photo détourée (4:5) et marge laissée autour de l'objet, de chaque côté. */
const LARGEUR = 1600;
const HAUTEUR = 2000;
const MARGE = 0.1;

/** Pose l'objet découpé (PNG transparent, ajusté au plus près) au centre d'une image blanche 4:5. */
async function poserSurFondBlanc(decoupe: ArrayBuffer): Promise<Buffer> {
  const objet = await sharp(Buffer.from(decoupe))
    .resize({
      width: Math.round(LARGEUR * (1 - 2 * MARGE)),
      height: Math.round(HAUTEUR * (1 - 2 * MARGE)),
      fit: "inside",
    })
    .toBuffer();
  return sharp({ create: { width: LARGEUR, height: HAUTEUR, channels: 3, background: "#ffffff" } })
    .composite([{ input: objet, gravity: "center" }])
    .jpeg({ quality: 92 })
    .toBuffer();
}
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
    const photo = await base.storage.from(STOCKAGE_DEPOTS).download(source);
    if (photo.error) throw new Error(`photo d'origine illisible (${photo.error.message})`);

    const formulaire = new FormData();
    formulaire.append("image_file", photo.data, source.split("/").pop());
    // Objet sur fond transparent, ajusté au plus près : le cadrage est fait ici.
    formulaire.append("format", "png");
    formulaire.append("crop", "true");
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
      .upload(chemin, await poserSurFondBlanc(await reponse.arrayBuffer()), { contentType: "image/jpeg" });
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
