"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { after } from "next/server";
import {
  LIEN_CONNEXION_VENDEUR,
  clientSessionVendeur,
  connexionVendeurConfiguree,
  vendeurConnecte,
} from "@/lib/authVendeur";
import { getUnivers } from "@/lib/catalogue";
import {
  TECHNIQUE_MAX,
  UNIVERS_CREATIONS,
  anneeValable,
  controlerCreation,
  stylesCreation,
  texteExemplaires,
  versAttributs,
} from "@/lib/creation";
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
import { alerterNouveauDepot } from "@/lib/emailsAdmin";
import { cleSous, lireEntier } from "@/lib/filtres";
import { mettreEnSituationAuto } from "@/lib/miseEnSituation";
import { supabaseAdmin, supabaseAdminConfigure } from "@/lib/supabaseAdmin";
import { nomComplet, soldeTickets, type Vendeur } from "@/lib/vendeurs";

// ---------------------------------------------------------------------------
// Déconnexion de l'espace vendeur (la connexion, unique, est dans app/connexion/actions.ts)
// ---------------------------------------------------------------------------

export async function seDeconnecterVendeur() {
  if (connexionVendeurConfiguree) await (await clientSessionVendeur()).auth.signOut();
  redirect(LIEN_CONNEXION_VENDEUR);
}

/** Même déconnexion, sans redirection : appelée depuis le menu de l'en-tête, qui recharge la page lui-même. */
export async function quitterEspaceVendeur() {
  if (connexionVendeurConfiguree) await (await clientSessionVendeur()).auth.signOut({ scope: "local" });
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

  // Le profil du compte, et non le formulaire reçu, dit quelles informations sont attendues.
  const controle = await vendeurQuiPeutDeposer();
  if ("message" in controle) return refus(controle.message);
  const { vendeur } = controle;
  const createur = vendeur.profil === "createur";

  const titre = champ(formulaire, "titre", 160);
  // Les créateurs ne choisissent pas de catégorie du site : leurs pièces restent hors des menus d'objets.
  const universSlug = createur ? UNIVERS_CREATIONS : champ(formulaire, "univers", 80);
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
  if (createur) {
    if (!anneeValable(origine)) return refus("Indiquez l’année de création en quatre chiffres, sans dépasser l’année en cours.");
  } else if (!origine) return refus("Indiquez l’époque et l’origine de l’objet.");
  if (!etat) return refus("Décrivez l’état de l’objet.");
  if (!hauteur || !largeur) return refus("Indiquez au moins la hauteur et la largeur, en centimètres.");
  if (profondeurSaisie && !profondeur) return refus("La profondeur doit être un nombre, en centimètres.");
  if (poidsSaisi && !poids) return refus("Le poids doit être un nombre, en kilos.");
  if (!prix) return refus("Indiquez le prix de vente souhaité, en euros.");
  if (formulaire.get("droit_de_vendre") !== "on") return refus("Confirmez que vous avez le droit de vendre cet objet.");

  const tousUnivers = await getUnivers();
  const univers = tousUnivers.find((u) => u.slug === universSlug);
  if (!univers) return refus("Choisissez la catégorie de l’objet.");

  // Un choix par déroulant. « Autre », ou une valeur retirée de la liste entre-temps, n'est pas gardé.
  const attributs: Record<string, string[]> = {};
  const listes = createur ? [] : listesDeClassement(univers.slug, univers.filtres);
  for (const [rang, groupe] of listes.entries()) {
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

  // Créateurs : spécialité Talents, style facultatif, technique et nombre d'exemplaires.
  if (createur) {
    const style = champ(formulaire, "style", 80);
    if (stylesCreation(tousUnivers).includes(style)) attributs.style = [style];
    const tirage = champ(formulaire, "tirage", 20);
    const exemplaires = texteExemplaires(tirage, lireEntier(champ(formulaire, "nombre", 10)));
    if (tirage === "serie" && !exemplaires) return refus("Indiquez le nombre d’exemplaires de la série (2 au minimum).");
    const creation = {
      specialite: champ(formulaire, "specialite", 80),
      technique: champ(formulaire, "technique", TECHNIQUE_MAX),
      exemplaires: exemplaires ?? "",
    };
    const manque = controlerCreation(creation);
    if (manque) return refus(manque);
    Object.assign(attributs, versAttributs(creation));
  }

  if (!UUID.test(depotId)) return refus("Les photos n’ont pas été reçues. Réessayez l’envoi.");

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

  const situationDemandee = formulaire.get("mise_en_situation") === "on";
  const ligneDepot = {
    id: depotId,
    vendeur_id: vendeur.id,
    // Les coordonnées viennent du compte du vendeur, pas du formulaire.
    profil: vendeur.profil,
    nom: nomComplet(vendeur),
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
    mise_en_situation_demandee: situationDemandee,
  };
  let { error } = await base.from("depots").insert(ligneDepot);
  // Tant que la colonne manque (mise à jour SQL du 18 décembre 2026), le dépôt part sans elle.
  if (error && /mise_en_situation_demandee/.test(error.message)) {
    const sansChoix: Partial<typeof ligneDepot> = { ...ligneDepot };
    delete sansChoix.mise_en_situation_demandee;
    ({ error } = await base.from("depots").insert(sansChoix));
  }

  if (error) {
    console.error("Enregistrement d'un dépôt impossible :", error.message);
    return refus(ECHEC);
  }

  // La mise en situation, si elle est demandée, part une fois la réponse envoyée : le professionnel n'attend pas.
  if (situationDemandee) after(() => mettreEnSituationAuto(depotId));

  // TROOVANTE est prévenue par e-mail, après la réponse : le vendeur n'attend pas l'envoi.
  const nomVendeur = vendeur.societe ? `${nomComplet(vendeur)} (${vendeur.societe})` : nomComplet(vendeur);
  after(() => alerterNouveauDepot({ depotId, titre, vendeur: nomVendeur, prix, nombrePhotos: photos.length, situationDemandee }));

  return { ok: true };
}
