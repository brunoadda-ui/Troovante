"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { after } from "next/server";
import {
  LIEN_CONNEXION_VENDEUR,
  LIEN_ESPACE_VENDEUR,
  clientSessionVendeur,
  connexionVendeurConfiguree,
  vendeurConnecte,
} from "@/lib/authVendeur";
import { getUnivers } from "@/lib/catalogue";
import { normaliserCode } from "@/lib/codeAcces";
import {
  CHOIX_AUTRE,
  FORMATS_PHOTO,
  PHOTOS_MAX,
  STOCKAGE_DEPOTS,
  TAILLE_PHOTO_MAX,
  listesDeClassement,
  type EnvoiPhoto,
  type ReponseDepot,
  type ReponsePreparation,
} from "@/lib/depot";
import { cleSous, lireEntier } from "@/lib/filtres";
import { mettreEnSituationAuto } from "@/lib/miseEnSituation";
import { supabaseAdmin, supabaseAdminConfigure } from "@/lib/supabaseAdmin";
import { soldeTickets, vendeurDuCompte, type Vendeur } from "@/lib/vendeurs";

// ---------------------------------------------------------------------------
// Connexion à l'espace vendeur : e-mail + code d'accès
// ---------------------------------------------------------------------------

export type EtatConnexion = { statut: "initial" } | { statut: "erreur"; message: string };

export async function seConnecterVendeur(_precedent: EtatConnexion, formulaire: FormData): Promise<EtatConnexion> {
  const erreur = (message: string): EtatConnexion => ({ statut: "erreur", message });
  if (!connexionVendeurConfiguree) return erreur("La base de données n’est pas branchée.");

  const email = String(formulaire.get("email") ?? "").trim().toLowerCase().slice(0, 160);
  const code = normaliserCode(String(formulaire.get("code") ?? "").slice(0, 40));
  if (!email) return erreur("Saisissez votre adresse e-mail.");
  if (!code) return erreur("Le code d’accès a la forme TRV-XXXX-XXXX. Vérifiez votre saisie.");

  const session = await clientSessionVendeur();
  const { data, error } = await session.auth.signInWithPassword({ email, password: code });
  if (error?.status === 429) return erreur("Trop de tentatives. Patientez quelques minutes avant de réessayer.");
  if (error || !data.user) return erreur("E-mail ou code d’accès incorrect.");

  // Un compte valide mais qui n'est pas (ou plus) un vendeur actif est aussitôt déconnecté.
  const vendeur = await vendeurDuCompte(data.user.id);
  if (!vendeur?.actif) {
    await session.auth.signOut();
    return erreur("Ce compte n’a pas accès à l’espace vendeur. Contactez-nous.");
  }

  redirect(LIEN_ESPACE_VENDEUR);
}

export async function seDeconnecterVendeur() {
  if (connexionVendeurConfiguree) await (await clientSessionVendeur()).auth.signOut();
  redirect(LIEN_CONNEXION_VENDEUR);
}

// ---------------------------------------------------------------------------
// Dépôt d'un objet
// ---------------------------------------------------------------------------

/**
 * Dépôt d'un objet par un vendeur connecté, en deux temps :
 *  1. `preparerEnvoi` délivre des autorisations d'envoi, une par photo ; le
 *     navigateur envoie alors les photos directement dans le stockage privé ;
 *  2. `enregistrerDepot` contrôle la saisie et crée la ligne dans « depots ».
 * Chaque dépôt réserve un ticket du vendeur, décompté à la publication.
 */

const NON_BRANCHE =
  "Le dépôt ne peut pas encore être enregistré : la base de données n’est pas complètement branchée.";
const ECHEC = "Votre dépôt n’a pas pu être enregistré. Réessayez, ou appelez-nous.";
const SESSION_EXPIREE = "Votre session a expiré. Reconnectez-vous pour déposer un objet.";
const SANS_TICKET = "Vous n’avez plus de ticket disponible. Contactez-nous pour en obtenir.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const refus = (message: string) => ({ ok: false as const, message });

/** Le vendeur connecté, s'il lui reste un ticket ; sinon le motif du refus. */
async function vendeurQuiPeutDeposer(): Promise<{ vendeur: Vendeur } | { message: string }> {
  if (!supabaseAdminConfigure) return { message: NON_BRANCHE };
  const vendeur = await vendeurConnecte();
  if (!vendeur) return { message: SESSION_EXPIREE };
  const solde = await soldeTickets(vendeur);
  if (!solde.illimite && solde.disponibles < 1) return { message: SANS_TICKET };
  return { vendeur };
}

export async function preparerEnvoi(photos: { type: string; taille: number }[]): Promise<ReponsePreparation> {
  if (!Array.isArray(photos) || photos.length < 1) return refus("Ajoutez au moins une photo de l’objet.");
  if (photos.length > PHOTOS_MAX) return refus(`Vous pouvez envoyer ${PHOTOS_MAX} photos au maximum.`);
  for (const photo of photos) {
    if (!FORMATS_PHOTO[photo.type]) return refus("Les photos doivent être au format JPEG, PNG ou WebP.");
    if (!(photo.taille > 0) || photo.taille > TAILLE_PHOTO_MAX) {
      return refus("Une photo dépasse la taille maximale de 15 Mo.");
    }
  }
  const controle = await vendeurQuiPeutDeposer();
  if ("message" in controle) return refus(controle.message);

  const depotId = randomUUID();
  const stockage = supabaseAdmin().storage.from(STOCKAGE_DEPOTS);
  const envois: EnvoiPhoto[] = [];

  for (const [rang, photo] of photos.entries()) {
    const chemin = `${depotId}/${rang + 1}.${FORMATS_PHOTO[photo.type]}`;
    const { data, error } = await stockage.createSignedUploadUrl(chemin);
    if (error || !data) {
      console.error("Autorisation d'envoi de photo impossible :", error?.message);
      return refus(ECHEC);
    }
    envois.push({ chemin: data.path, jeton: data.token });
  }

  return { ok: true, depotId, envois };
}

const champ = (formulaire: FormData, nom: string, longueurMax: number) =>
  String(formulaire.get(nom) ?? "")
    .trim()
    // Les navigateurs envoient les retours à la ligne des zones de texte sous la forme « \r\n ».
    .replace(/\r\n/g, "\n")
    .slice(0, longueurMax);

/** « 128,5 » → 128.5. Renvoie `undefined` si ce n'est pas une mesure plausible. */
function lireMesure(valeur: string): number | undefined {
  if (!valeur) return undefined;
  const nombre = Number.parseFloat(valeur.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(nombre) && nombre > 0 && nombre < 100_000 ? Math.round(nombre * 10) / 10 : undefined;
}

export async function enregistrerDepot(formulaire: FormData): Promise<ReponseDepot> {
  // Champ invisible pour un humain : s'il est rempli, c'est un robot. On fait comme si de rien n'était.
  if (champ(formulaire, "site_web", 200)) return { ok: true };

  const titre = champ(formulaire, "titre", 160);
  const universSlug = champ(formulaire, "univers", 80);
  const description = champ(formulaire, "description", 4000);
  const origine = champ(formulaire, "origine", 200);
  const signature = champ(formulaire, "signature", 200);
  const etat = champ(formulaire, "etat", 2000);
  const hauteur = lireMesure(champ(formulaire, "hauteur", 12));
  const largeur = lireMesure(champ(formulaire, "largeur", 12));
  const profondeurSaisie = champ(formulaire, "profondeur", 12);
  const profondeur = lireMesure(profondeurSaisie);
  const poidsSaisi = champ(formulaire, "poids", 12);
  const poids = lireMesure(poidsSaisi);
  const prix = lireEntier(champ(formulaire, "prix", 12));
  const depotId = champ(formulaire, "depotId", 40);

  if (!titre) return refus("Donnez un nom à l’objet.");
  if (!description) return refus("Décrivez l’objet en quelques lignes.");
  if (!origine) return refus("Indiquez l’époque et l’origine de l’objet.");
  if (!etat) return refus("Décrivez l’état de l’objet.");
  if (!hauteur || !largeur) return refus("Indiquez au moins la hauteur et la largeur, en centimètres.");
  if (profondeurSaisie && !profondeur) return refus("La profondeur doit être un nombre, en centimètres.");
  if (poidsSaisi && !poids) return refus("Le poids doit être un nombre, en kilos.");
  if (!prix) return refus("Indiquez le prix de vente souhaité, en euros.");
  if (formulaire.get("droit_de_vendre") !== "on") return refus("Confirmez que vous avez le droit de vendre cet objet.");

  const univers = (await getUnivers()).find((u) => u.slug === universSlug);
  if (!univers) return refus("Choisissez la catégorie de l’objet.");

  // Un choix par déroulant. « Autre », ou une valeur retirée de la liste entre-temps, n'est pas gardé.
  const attributs: Record<string, string[]> = {};
  for (const [rang, groupe] of listesDeClassement(univers.slug, univers.filtres).entries()) {
    const choix = champ(formulaire, `attribut:${groupe.cle}`, 200);
    if (!choix) {
      return refus(rang === 0 ? "Choisissez la sous-catégorie de l’objet." : `Choisissez une valeur pour « ${groupe.label} ».`);
    }
    if (choix !== CHOIX_AUTRE && groupe.options.includes(choix)) attributs[groupe.cle] = [choix];

    // La précision (sous-catégorie), quand la catégorie choisie en a.
    const precisions = groupe.sousOptions?.[choix] ?? [];
    if (precisions.length === 0) continue;
    const precision = champ(formulaire, `attribut:${cleSous(groupe.cle)}`, 200);
    if (!precision) return refus(`Choisissez une précision pour « ${choix} ».`);
    if (precisions.includes(precision)) attributs[cleSous(groupe.cle)] = [precision];
  }

  if (!UUID.test(depotId)) return refus("Les photos n’ont pas été reçues. Réessayez l’envoi.");
  const controle = await vendeurQuiPeutDeposer();
  if ("message" in controle) return refus(controle.message);
  const { vendeur } = controle;

  // On ne fait pas confiance à la liste de photos annoncée par le navigateur :
  // on regarde ce qui est réellement arrivé dans le stockage.
  const base = supabaseAdmin();
  const { data: fichiers, error: erreurListe } = await base.storage.from(STOCKAGE_DEPOTS).list(depotId);
  if (erreurListe) {
    console.error("Lecture des photos d'un dépôt impossible :", erreurListe.message);
    return refus(ECHEC);
  }
  const photos = (fichiers ?? [])
    .map((fichier) => fichier.name)
    .sort()
    .slice(0, PHOTOS_MAX)
    .map((nomFichier) => `${depotId}/${nomFichier}`);
  if (photos.length === 0) return refus("Les photos n’ont pas été reçues. Réessayez l’envoi.");

  const { error } = await base.from("depots").insert({
    id: depotId,
    vendeur_id: vendeur.id,
    // Les coordonnées viennent du compte du vendeur, pas du formulaire.
    profil: vendeur.profil,
    nom: vendeur.nom,
    societe: vendeur.societe ?? null,
    email: vendeur.email,
    telephone: vendeur.telephone,
    ville: vendeur.ville ?? null,
    titre,
    univers_slug: universSlug,
    attributs,
    description,
    origine,
    signature: signature || null,
    etat,
    hauteur_cm: hauteur,
    largeur_cm: largeur,
    profondeur_cm: profondeur ?? null,
    poids_kg: poids ?? null,
    prix_souhaite: prix,
    photos_origine: photos,
  });

  if (error) {
    console.error("Enregistrement d'un dépôt impossible :", error.message);
    return refus(ECHEC);
  }

  // La mise en situation, si elle est demandée, part une fois la réponse envoyée : le professionnel n'attend pas.
  if (formulaire.get("mise_en_situation") === "on") after(() => mettreEnSituationAuto(depotId));

  return { ok: true };
}
