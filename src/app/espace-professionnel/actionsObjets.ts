"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { vendeurConnecte } from "@/lib/authVendeur";
import { EXEMPLAIRES_MAX, TECHNIQUE_MAX, controlerCreation, lireCreation, versAttributs } from "@/lib/creation";
import { FORMATS_PHOTO, STOCKAGE_DEPOTS, STOCKAGE_PHOTOS, TAILLE_PHOTO_MAX, type ReponsePreparation } from "@/lib/depot";
import { PHOTOS_OBJET_MAX, lireObjetDuVendeur, listerObjetsDuVendeur, type ObjetVendeur } from "@/lib/espaceVendeur";
import { lireEntier } from "@/lib/filtres";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { supprimerDepotEtObjet, supprimerObjet, viderDossier } from "@/lib/suppressionDepot";
import type { PhotoObjet } from "@/lib/types";
import { bougerTickets, soldeTickets, TICKETS_ILLIMITES, type Vendeur } from "@/lib/vendeurs";

/**
 * Ce que le vendeur peut faire de ses objets en ligne. Comme décidé avec
 * TROOVANTE, ses modifications s'affichent aussitôt sur le site, sans
 * nouvelle validation. Chaque action revérifie qui est connecté et que
 * l'objet lui appartient.
 */

export type Reponse = { ok: true; message?: string } | { ok: false; message: string };
export type EtatModification = { statut: "initial" } | { statut: "erreur"; message: string } | { statut: "ok"; message: string };

const SESSION_EXPIREE = "Votre session a expiré. Rechargez la page et reconnectez-vous.";
const INTROUVABLE = "Cet objet est introuvable dans votre espace.";
const refus = (message: string) => ({ ok: false as const, message });

const champ = (formulaire: FormData, nom: string, longueurMax: number) =>
  String(formulaire.get(nom) ?? "")
    .trim()
    .replace(/\r\n/g, "\n")
    .slice(0, longueurMax);

/** Le vendeur connecté et son objet, ou le motif du refus. */
async function objetDuVendeurConnecte(
  objetId: string,
): Promise<{ vendeur: Vendeur; objet: ObjetVendeur } | { message: string }> {
  const vendeur = await vendeurConnecte();
  if (!vendeur) return { message: SESSION_EXPIREE };
  const objet = await lireObjetDuVendeur(vendeur, objetId);
  if (!objet) return { message: INTROUVABLE };
  return { vendeur, objet };
}

/** Recalcule les pages où l'objet apparaît : son espace et le site public. */
function rafraichir(objet: ObjetVendeur) {
  revalidatePath("/espace-professionnel/mon-espace");
  revalidatePath(`/espace-professionnel/objets/${objet.id}`);
  revalidatePath(`/objets/${objet.slug}`);
}

// ---------------------------------------------------------------------------
// Texte et prix
// ---------------------------------------------------------------------------

export async function modifierObjet(_precedent: EtatModification, formulaire: FormData): Promise<EtatModification> {
  const erreur = (message: string): EtatModification => ({ statut: "erreur", message });
  const controle = await objetDuVendeurConnecte(champ(formulaire, "id", 40));
  if ("message" in controle) return erreur(controle.message);
  const { objet } = controle;
  if (objet.statut === "vendu") return erreur("Un objet vendu ne se modifie plus.");

  const nom = champ(formulaire, "nom", 160);
  const prix = lireEntier(champ(formulaire, "prix", 12));
  const origine = champ(formulaire, "origine", 200);
  const signature = champ(formulaire, "signature", 200);
  const histoire = champ(formulaire, "histoire", 4000);
  const dimensions = champ(formulaire, "dimensions", 400);
  const etat = champ(formulaire, "etat", 2000);

  if (!nom) return erreur("Donnez un nom à l’objet.");
  if (!prix) return erreur("Indiquez le prix, en euros.");
  const creation = lireCreation(objet.attributs);
  if (!origine) return erreur(creation ? "Indiquez l’année de création." : "Indiquez l’époque et l’origine.");

  // Pièce d'un créateur : la technique et les exemplaires se corrigent, le classement ne change pas.
  let attributs = objet.attributs;
  if (creation) {
    const corrigee = {
      ...creation,
      technique: champ(formulaire, "technique", TECHNIQUE_MAX),
      exemplaires: champ(formulaire, "exemplaires", EXEMPLAIRES_MAX),
    };
    const manque = controlerCreation(corrigee);
    if (manque) return erreur(manque);
    attributs = { ...attributs, ...versAttributs(corrigee) };
  }

  const { error } = await supabaseAdmin()
    .from("objets")
    .update({
      nom,
      prix,
      origine,
      signature: signature || null,
      ...(creation ? { attributs } : {}),
      histoire: histoire || null,
      dimensions: dimensions || null,
      etat: etat || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", objet.id);
  if (error) return erreur(`Enregistrement impossible : ${error.message}`);

  rafraichir(objet);
  return {
    statut: "ok",
    message: objet.statut === "publie" ? "Modifications enregistrées : elles sont déjà visibles sur le site." : "Modifications enregistrées.",
  };
}

// ---------------------------------------------------------------------------
// Vendu, retiré, remis en ligne
// ---------------------------------------------------------------------------

/** Marque l'objet vendu : il quitte le catalogue public et reste dans l'espace du vendeur. */
export async function marquerVendu(objetId: string): Promise<Reponse> {
  const controle = await objetDuVendeurConnecte(objetId);
  if ("message" in controle) return refus(controle.message);
  const { objet } = controle;
  if (objet.statut !== "publie") return refus("Seul un objet en ligne peut être marqué vendu.");

  const { error } = await supabaseAdmin()
    .from("objets")
    .update({ statut: "vendu", updated_at: new Date().toISOString() })
    .eq("id", objet.id);
  if (error) return refus(`Enregistrement impossible : ${error.message}`);
  rafraichir(objet);
  return { ok: true };
}

/** Retire l'objet de la vente. Son ticket est consommé : le remettre en ligne en coûte un nouveau. */
export async function retirerDeLaVente(objetId: string): Promise<Reponse> {
  const controle = await objetDuVendeurConnecte(objetId);
  if ("message" in controle) return refus(controle.message);
  const { objet } = controle;
  if (objet.statut !== "publie") return refus("Cet objet n’est pas en ligne.");

  const { error } = await supabaseAdmin()
    .from("objets")
    .update({ statut: "retire", updated_at: new Date().toISOString() })
    .eq("id", objet.id);
  if (error) return refus(`Enregistrement impossible : ${error.message}`);
  rafraichir(objet);
  return { ok: true };
}

/** Remet en ligne un objet retiré, contre un ticket (sauf compte de test). */
export async function remettreEnLigne(objetId: string): Promise<Reponse> {
  const controle = await objetDuVendeurConnecte(objetId);
  if ("message" in controle) return refus(controle.message);
  const { vendeur, objet } = controle;
  if (objet.statut !== "retire") return refus("Cet objet n’est pas retiré de la vente.");

  const base = supabaseAdmin();
  const payant = !vendeur.compteTest && !TICKETS_ILLIMITES;
  if (payant) {
    // Les tickets réservés par des dépôts en attente restent réservés.
    const solde = await soldeTickets(vendeur);
    if (solde.disponibles < 1) return refus("Vous n’avez plus de ticket disponible. Contactez-nous pour en obtenir.");
    const debit = await bougerTickets(vendeur.id, -1, "publication", { note: `Remise en ligne de « ${objet.nom} »` });
    if (!debit.ok) return refus(debit.message);
  }

  const { error } = await base
    .from("objets")
    .update({ statut: "publie", updated_at: new Date().toISOString() })
    .eq("id", objet.id);
  if (error) {
    if (payant) await bougerTickets(vendeur.id, 1, "correction", { note: `Remise en ligne de « ${objet.nom} » échouée` });
    return refus(`Remise en ligne impossible : ${error.message}`);
  }
  rafraichir(objet);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Suppression définitive
// ---------------------------------------------------------------------------

/**
 * Efface l'objet pour de bon : fiche, photos, favoris des acheteurs, ainsi que
 * le dépôt d'origine et ses photos privées. Un ticket déjà décompté n'est pas
 * rendu. Les conversations et demandes reçues sont gardées, sans lien vers l'objet.
 */
export async function supprimerDefinitivement(objetId: string): Promise<Reponse> {
  const controle = await objetDuVendeurConnecte(objetId);
  if ("message" in controle) return refus(controle.message);
  const { objet } = controle;

  const { data: depots, error } = await supabaseAdmin().from("depots").select("id").eq("objet_id", objet.id);
  if (error) return refus(`Suppression impossible : ${error.message}`);

  // Le dépôt d'origine emporte l'objet avec lui ; un objet sans dépôt est effacé seul.
  const resultat = depots?.length ? await supprimerDepotEtObjet(depots[0].id as string) : await supprimerObjet(objet.id);
  if (!resultat.ok) return refus(resultat.message);
  for (const autre of depots?.slice(1) ?? []) await supprimerDepotEtObjet(autre.id as string);

  rafraichir(objet);
  return { ok: true };
}

/**
 * Supprime définitivement un dépôt du vendeur connecté tant qu'il est en attente
 * de validation, avec ses photos. Aucun ticket n'est en jeu : il n'est décompté
 * qu'à la publication. Si TROOVANTE vient de publier ou de refuser le dépôt, rien n'est effacé.
 */
export async function supprimerDepotEnAttente(depotId: string): Promise<Reponse> {
  const vendeur = await vendeurConnecte();
  if (!vendeur) return refus(SESSION_EXPIREE);

  const base = supabaseAdmin();
  // La condition sur le statut se vérifie dans la base, au moment même de l'effacement.
  const { data, error } = await base
    .from("depots")
    .delete()
    .eq("id", String(depotId).slice(0, 40))
    .eq("vendeur_id", vendeur.id)
    .eq("statut", "nouveau")
    .select("id");
  if (error) return refus(`Suppression impossible : ${error.message}`);
  if (!data?.length) {
    revalidatePath("/espace-professionnel/mon-espace");
    return refus("Ce dépôt n’est plus en attente : il vient d’être validé ou n’existe plus. Rechargez la page.");
  }

  const photos = await viderDossier(STOCKAGE_DEPOTS, data[0].id as string);
  if (photos) console.error("Photos privées du dépôt supprimé par le vendeur non effacées :", photos);

  revalidatePath("/espace-professionnel/mon-espace");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Ordre dans la boutique
// ---------------------------------------------------------------------------

/**
 * Enregistre l'ordre des objets en ligne dans la boutique publique. Un objet
 * absent de la liste reçue (mis en ligne entre-temps) garde sa place actuelle.
 */
export async function ordonnerObjets(objetIds: string[]): Promise<Reponse> {
  const vendeur = await vendeurConnecte();
  if (!vendeur) return refus(SESSION_EXPIREE);
  if (!Array.isArray(objetIds)) return refus("L’ordre reçu est illisible.");

  const enLigne = new Map(
    (await listerObjetsDuVendeur(vendeur)).filter((objet) => objet.statut === "publie").map((objet) => [objet.id, objet]),
  );
  const changements = [...new Set(objetIds.map(String))]
    .filter((id) => enLigne.has(id))
    .map((id, i) => ({ id, rang: i + 1 }))
    .filter(({ id, rang }) => enLigne.get(id)?.rangBoutique !== rang);

  const base = supabaseAdmin();
  for (let i = 0; i < changements.length; i += 20) {
    const reponses = await Promise.all(
      changements
        .slice(i, i + 20)
        .map(({ id, rang }) => base.from("objets").update({ rang_boutique: rang }).eq("id", id)),
    );
    const error = reponses.find((reponse) => reponse.error)?.error;
    if (error) {
      // La colonne manque tant que la mise à jour SQL du 19 décembre 2026 n'est pas passée.
      if (/rang_boutique/.test(error.message)) return refus("Le choix de l’ordre n’est pas encore activé sur le site. Écrivez-nous.");
      return refus(`Enregistrement de l’ordre impossible : ${error.message}`);
    }
  }
  revalidatePath("/espace-professionnel/mon-espace");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------

/** « https://…/storage/v1/object/public/photos/objets/…/1.jpg » → « objets/…/1.jpg » ; `undefined` hors du stockage public. */
function cheminDansStockage(src: string): string | undefined {
  const repere = `/storage/v1/object/public/${STOCKAGE_PHOTOS}/`;
  const position = src.indexOf(repere);
  return position === -1 ? undefined : decodeURIComponent(src.slice(position + repere.length).split("?")[0]);
}

async function enregistrerPhotos(objet: ObjetVendeur, photos: PhotoObjet[]): Promise<Reponse> {
  const { error } = await supabaseAdmin()
    .from("objets")
    .update({ photos, updated_at: new Date().toISOString() })
    .eq("id", objet.id);
  if (error) return refus(`Enregistrement des photos impossible : ${error.message}`);
  rafraichir(objet);
  return { ok: true };
}

/** Délivre une autorisation d'envoi par photo ajoutée ; le navigateur envoie ensuite les fichiers. */
export async function preparerAjoutPhotosObjet(
  objetId: string,
  photos: { type: string; taille: number }[],
): Promise<ReponsePreparation> {
  const controle = await objetDuVendeurConnecte(objetId);
  if ("message" in controle) return refus(controle.message);
  const { objet } = controle;
  if (objet.statut === "vendu") return refus("Un objet vendu ne se modifie plus.");
  if (!Array.isArray(photos) || photos.length < 1) return refus("Choisissez au moins une photo.");
  if (objet.photos.length + photos.length > PHOTOS_OBJET_MAX) {
    return refus(`Un objet compte ${PHOTOS_OBJET_MAX} photos au maximum.`);
  }
  for (const photo of photos) {
    if (!FORMATS_PHOTO[photo.type]) return refus("Les photos doivent être au format JPEG, PNG ou WebP.");
    if (!(photo.taille > 0) || photo.taille > TAILLE_PHOTO_MAX) return refus("Une photo dépasse la taille maximale de 15 Mo.");
  }

  const stockage = supabaseAdmin().storage.from(STOCKAGE_PHOTOS);
  const envois = [];
  for (const photo of photos) {
    const chemin = `objets/${objet.id}/vendeur-${randomUUID()}.${FORMATS_PHOTO[photo.type]}`;
    const { data, error } = await stockage.createSignedUploadUrl(chemin);
    if (error || !data) return refus(`Autorisation d’envoi impossible : ${error?.message ?? "motif inconnu"}`);
    envois.push({ chemin: data.path, jeton: data.token });
  }
  return { ok: true, depotId: objet.id, envois };
}

/** Ajoute à l'objet les photos réellement arrivées dans le stockage, à la suite des autres. */
export async function confirmerAjoutPhotosObjet(objetId: string, chemins: string[]): Promise<Reponse> {
  const controle = await objetDuVendeurConnecte(objetId);
  if ("message" in controle) return refus(controle.message);
  const { objet } = controle;

  const base = supabaseAdmin();
  const dossier = `objets/${objet.id}`;
  const { data: fichiers, error } = await base.storage.from(STOCKAGE_PHOTOS).list(dossier);
  if (error) return refus(`Lecture des photos impossible : ${error.message}`);
  const presents = new Set((fichiers ?? []).map((fichier) => `${dossier}/${fichier.name}`));
  const dejaLa = new Set(objet.photos.map((photo) => cheminDansStockage(photo.src)));

  const nouvelles = (Array.isArray(chemins) ? chemins : [])
    .map(String)
    .filter((chemin) => chemin.startsWith(`${dossier}/vendeur-`) && presents.has(chemin) && !dejaLa.has(chemin))
    .map((chemin) => ({ src: base.storage.from(STOCKAGE_PHOTOS).getPublicUrl(chemin).data.publicUrl, alt: objet.nom }));
  if (nouvelles.length === 0) return refus("Les photos n’ont pas été reçues. Réessayez l’envoi.");

  return enregistrerPhotos(objet, [...objet.photos, ...nouvelles].slice(0, PHOTOS_OBJET_MAX));
}

export async function supprimerPhotoObjet(objetId: string, src: string): Promise<Reponse> {
  const controle = await objetDuVendeurConnecte(objetId);
  if ("message" in controle) return refus(controle.message);
  const { objet } = controle;
  if (objet.statut === "vendu") return refus("Un objet vendu ne se modifie plus.");
  if (!objet.photos.some((photo) => photo.src === src)) return refus("Cette photo n’existe plus.");
  if (objet.photos.length === 1) return refus("C’est la dernière photo : ajoutez-en une autre avant de la supprimer.");

  const reponse = await enregistrerPhotos(
    objet,
    objet.photos.filter((photo) => photo.src !== src),
  );
  if (!reponse.ok) return reponse;

  // La photo n'est déjà plus sur la fiche : un fichier resté dans le stockage ne gêne rien.
  const chemin = cheminDansStockage(src);
  if (chemin?.startsWith(`objets/${objet.id}/`)) {
    const retrait = await supabaseAdmin().storage.from(STOCKAGE_PHOTOS).remove([chemin]);
    if (retrait.error) console.error("Suppression d'une photo du stockage impossible :", retrait.error.message);
  }
  return { ok: true };
}

/** Met une photo en tête : c'est elle qui s'affiche en premier dans les listes et sur la fiche. */
export async function mettrePhotoEnPremier(objetId: string, src: string): Promise<Reponse> {
  const controle = await objetDuVendeurConnecte(objetId);
  if ("message" in controle) return refus(controle.message);
  const { objet } = controle;
  if (objet.statut === "vendu") return refus("Un objet vendu ne se modifie plus.");
  const photo = objet.photos.find((p) => p.src === src);
  if (!photo) return refus("Cette photo n’existe plus.");
  return enregistrerPhotos(objet, [photo, ...objet.photos.filter((p) => p.src !== src)]);
}
