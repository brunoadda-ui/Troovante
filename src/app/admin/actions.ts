"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ADMINS, LIEN_CONNEXION, clientSession, connexionConfiguree, exigerAdmin } from "@/lib/auth";
import { getUnivers } from "@/lib/catalogue";
import { EXEMPLAIRES_MAX, TECHNIQUE_MAX, controlerCreation, lireCreation, versAttributs } from "@/lib/creation";
import { STOCKAGE_DEPOTS, STOCKAGE_PHOTOS, estMarqueeIA } from "@/lib/depot";
import { lireDepot } from "@/lib/depots";
import { cleSous, lireEntier } from "@/lib/filtres";
import { emailObjetPublie, emailObjetRefuse } from "@/lib/emailsVendeur";
import { detourer } from "@/lib/detourage";
import { mettreEnSituation } from "@/lib/miseEnSituation";
import { confirmerAjout, marquerIA, mettreEnPrincipale, preparerAjout, supprimerPhoto } from "@/lib/photosDepot";
import { slugifier } from "@/lib/slug";
import { supprimerDepotEtObjet, type ResultatSuppression } from "@/lib/suppressionDepot";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { ficheParDefaut } from "@/lib/publicationDirecte";
import type { PhotoObjet } from "@/lib/types";
import { bougerTickets, lireVendeur, nomPublic, TICKETS_ILLIMITES } from "@/lib/vendeurs";

export type EtatAction = { statut: "initial" } | { statut: "erreur"; message: string };

/** Résultat d'une publication : réussie, ou refusée avec son motif. */
export type EtatPublication = EtatAction | { statut: "publie"; avertissement?: string };

const erreur = (message: string): EtatAction => ({ statut: "erreur", message });

const champ = (formulaire: FormData, nom: string, longueurMax: number) =>
  String(formulaire.get(nom) ?? "")
    .trim()
    .replace(/\r\n/g, "\n")
    .slice(0, longueurMax);

// ---------------------------------------------------------------------------
// Connexion
// ---------------------------------------------------------------------------

export async function seConnecter(_precedent: EtatAction, formulaire: FormData): Promise<EtatAction> {
  if (!connexionConfiguree) return erreur("La base de données n’est pas branchée.");

  const email = champ(formulaire, "email", 160).toLowerCase();
  const motDePasse = String(formulaire.get("mot_de_passe") ?? "");
  if (!email || !motDePasse) return erreur("Saisissez votre e-mail et votre mot de passe.");

  const session = await clientSession();
  const { data, error } = await session.auth.signInWithPassword({ email, password: motDePasse });
  if (error || !data.user) return erreur("E-mail ou mot de passe incorrect.");

  // Un compte valide mais non autorisé est aussitôt déconnecté.
  if (!data.user.email_confirmed_at || !ADMINS.includes(data.user.email?.toLowerCase() ?? "")) {
    await session.auth.signOut();
    return erreur("Ce compte n’a pas accès à l’espace privé.");
  }

  redirect("/admin");
}

export async function seDeconnecter() {
  if (connexionConfiguree) await (await clientSession()).auth.signOut();
  redirect(LIEN_CONNEXION);
}

// ---------------------------------------------------------------------------
// Dépôts
// ---------------------------------------------------------------------------

/**
 * Publie un dépôt : crée l'objet au catalogue (et le marchand s'il est
 * nouveau), copie les photos retenues dans le stockage public.
 */
export async function publierDepot(_precedent: EtatAction, formulaire: FormData): Promise<EtatPublication> {
  await exigerAdmin();
  return avecMotif(() => publierSansControle(formulaire));
}

/** Publie un dépôt depuis la liste, tel que le professionnel l'a rempli, sans passer par sa fiche. */
export async function publierDepotDirect(depotId: string): Promise<EtatPublication> {
  await exigerAdmin();
  return avecMotif(async () => {
    const depot = await lireDepot(String(depotId).slice(0, 40));
    if (!depot) return erreur("Ce dépôt est introuvable.");
    if (depot.statut !== "nouveau") return erreur("Ce dépôt n’est plus à traiter.");
    if (depot.iaStatut === "en_cours") {
      return erreur("Sa mise en situation est en cours de génération. Réessayez dans une minute.");
    }
    return publierSansControle(ficheParDefaut(depot, await getUnivers()));
  });
}

/**
 * Toute erreur imprévue est renvoyée avec son motif, pour s'afficher dans la page
 * au lieu de la remplacer par un écran d'erreur générique.
 */
async function avecMotif(publier: () => Promise<EtatPublication>): Promise<EtatPublication> {
  try {
    return await publier();
  } catch (probleme) {
    const motif = probleme instanceof Error ? probleme.message : String(probleme);
    console.error("Publication d'un dépôt impossible :", probleme);
    return erreur(`Publication impossible : ${motif}`);
  }
}

/** La publication elle-même. À n'appeler qu'après exigerAdmin(). */
async function publierSansControle(formulaire: FormData): Promise<EtatPublication> {
  const depot = await lireDepot(champ(formulaire, "id", 40));
  if (!depot) return erreur("Ce dépôt est introuvable.");
  if (depot.statut === "publie") return erreur("Ce dépôt est déjà publié.");

  // Dépôt de l'espace vendeur : la publication décompte un ticket (sauf compte de test).
  const vendeur = depot.vendeurId ? await lireVendeur(depot.vendeurId) : undefined;
  if (vendeur && !vendeur.compteTest && !TICKETS_ILLIMITES && vendeur.tickets < 1) {
    return erreur("Ce vendeur n’a plus de ticket. Ajoutez-en depuis sa fiche (menu Vendeurs), puis publiez.");
  }

  const nom = champ(formulaire, "nom", 160);
  const universSlug = champ(formulaire, "univers", 80);
  const origine = champ(formulaire, "origine", 200);
  const signature = champ(formulaire, "signature", 200);
  const histoire = champ(formulaire, "histoire", 4000);
  const dimensions = champ(formulaire, "dimensions", 400);
  const etat = champ(formulaire, "etat", 2000);
  const prix = lireEntier(champ(formulaire, "prix", 12));
  // Le nom public d'un vendeur est celui de son compte ; sinon, celui saisi dans la fiche.
  const marchandNom = vendeur ? nomPublic(vendeur) : champ(formulaire, "marchand_nom", 160);
  const marchandVille = vendeur ? (vendeur.ville ?? "") : champ(formulaire, "marchand_ville", 120);

  if (!nom) return erreur("Donnez un nom à l’objet.");
  if (!origine) return erreur("Indiquez l’époque et l’origine.");
  if (!prix) return erreur("Indiquez le prix affiché, en euros.");
  if (!marchandNom) return erreur("Indiquez le nom public du marchand ou du créateur.");

  const univers = (await getUnivers()).find((u) => u.slug === universSlug);
  if (!univers) return erreur("Choisissez la catégorie de l’objet.");

  // Caractéristiques cochées : on ne garde que celles qui existent dans l'univers choisi.
  const attributs: Record<string, string[]> = {};
  for (const groupe of univers.filtres) {
    const cochees = formulaire.getAll(`attribut:${groupe.cle}`).map(String);
    const valides = groupe.options.filter((option) => cochees.includes(option));

    // Précisions (sous-catégories) : « Peinture||Huile ». Une précision cochée vaut aussi pour sa catégorie.
    const precisions: string[] = [];
    for (const valeur of formulaire.getAll(`attribut:${cleSous(groupe.cle)}`).map(String)) {
      const [option, precision] = valeur.split("||");
      if (!groupe.sousOptions?.[option]?.includes(precision)) continue;
      if (!valides.includes(option)) valides.push(option);
      if (!precisions.includes(precision)) precisions.push(precision);
    }

    if (valides.length > 0) attributs[groupe.cle] = valides;
    if (precisions.length > 0) attributs[cleSous(groupe.cle)] = precisions;
  }

  // Dépôt d'un créateur : spécialité Talents, technique et exemplaires, tels que relus dans la fiche.
  if (lireCreation(depot.attributs)) {
    const creation = {
      specialite: champ(formulaire, "specialite", 80),
      technique: champ(formulaire, "technique", TECHNIQUE_MAX),
      exemplaires: champ(formulaire, "exemplaires", EXEMPLAIRES_MAX),
    };
    const manque = controlerCreation(creation);
    if (manque) return erreur(manque);
    Object.assign(attributs, versAttributs(creation));
  }

  // Photos retenues : uniquement parmi celles du dépôt (détourée en tête), puis les mises en situation Photoroom.
  const cochees = new Set(formulaire.getAll("photo").map(String));
  const retenues = [
    ...depot.photosOrigine.filter((chemin) => cochees.has(chemin)).map((chemin) => ({ chemin, situation: estMarqueeIA(chemin) })),
    ...depot.photosSituation.filter((chemin) => cochees.has(chemin)).map((chemin) => ({ chemin, situation: true })),
  ];
  if (retenues.length === 0) return erreur("Gardez au moins une photo.");

  const base = supabaseAdmin();

  // Adresse de la fiche : dérivée du nom, avec un numéro si elle est déjà prise.
  const racine = slugifier(nom) || "objet";
  const { data: pris, error: erreurSlug } = await base.from("objets").select("slug").like("slug", `${racine}%`);
  if (erreurSlug) return erreur(`Lecture du catalogue impossible : ${erreurSlug.message}`);
  const dejaPris = new Set((pris ?? []).map((ligne) => ligne.slug as string));
  let slug = racine;
  for (let numero = 2; dejaPris.has(slug); numero++) slug = `${racine}-${numero}`;

  // Marchand (ou créateur) : celui du vendeur, ou repris s'il existe déjà, ou créé.
  let marchandId = vendeur?.marchandId;
  if (!marchandId) {
    const existant = await base.from("marchands").select("id").eq("slug", slugifier(marchandNom)).maybeSingle();
    if (existant.error) return erreur(`Lecture des marchands impossible : ${existant.error.message}`);
    marchandId = existant.data?.id as string | undefined;
  }
  if (!marchandId) {
    const marchandSlug = slugifier(marchandNom);
    const cree = await base
      .from("marchands")
      .insert({ slug: marchandSlug, nom: marchandNom, ville: marchandVille || null })
      .select("id")
      .single();
    if (cree.error) return erreur(`Création du marchand impossible : ${cree.error.message}`);
    marchandId = cree.data.id as string;
  }

  // Copie des photos du stockage privé vers le stockage public.
  const objetId = randomUUID();
  const photos: PhotoObjet[] = [];
  for (const [rang, photo] of retenues.entries()) {
    const fichier = await base.storage.from(STOCKAGE_DEPOTS).download(photo.chemin);
    if (fichier.error) return erreur(`Lecture d’une photo impossible : ${fichier.error.message}`);
    const extension = photo.chemin.split(".").pop() ?? "jpg";
    const destination = `objets/${objetId}/${rang + 1}.${extension}`;
    const envoi = await base.storage
      .from(STOCKAGE_PHOTOS)
      .upload(destination, fichier.data, { contentType: fichier.data.type || undefined, upsert: true });
    if (envoi.error) return erreur(`Publication d’une photo impossible : ${envoi.error.message}`);
    photos.push({
      src: base.storage.from(STOCKAGE_PHOTOS).getPublicUrl(destination).data.publicUrl,
      alt: nom,
      ...(photo.situation ? { miseEnSituation: true } : {}),
    });
  }

  const creation = await base.from("objets").insert({
    id: objetId,
    slug,
    univers_slug: univers.slug,
    marchand_id: marchandId,
    nom,
    origine,
    signature: signature || null,
    prix,
    statut: "publie",
    attributs,
    photos,
    histoire: histoire || null,
    dimensions: dimensions || null,
    etat: etat || null,
    publie_le: new Date().toISOString(),
  });
  if (creation.error) return erreur(`Création de la fiche impossible : ${creation.error.message}`);

  const suivi = await base.from("depots").update({ statut: "publie", objet_id: objetId }).eq("id", depot.id);
  if (suivi.error) {
    return erreur(`La fiche est en ligne, mais le dépôt n’a pas pu être marqué comme publié : ${suivi.error.message}`);
  }

  if (vendeur && !vendeur.compteTest && !TICKETS_ILLIMITES) {
    const debit = await bougerTickets(vendeur.id, -1, "publication", { depotId: depot.id });
    if (!debit.ok) return erreur(`La fiche est en ligne, mais le ticket n’a pas pu être décompté : ${debit.message}`);
  }

  // Le vendeur est prévenu par e-mail (sauf compte de test). Un échec n'annule pas la publication.
  if (!vendeur?.compteTest) {
    const envoi = await emailObjetPublie(vendeur?.email || depot.email, nom, slug);
    if (!envoi.ok) {
      console.error("E-mail de publication non envoyé :", envoi.message);
      return { statut: "publie", avertissement: `La fiche est en ligne, mais l’e-mail au vendeur n’est pas parti : ${envoi.message}` };
    }
  }

  return { statut: "publie" };
}

/**
 * Lance (ou relance) la mise en situation d'un dépôt, avec le décor choisi.
 * L'action attend la fin de la génération (jusqu'à une minute) ; la page se recharge ensuite.
 */
export async function relancerMiseEnSituation(formulaire: FormData) {
  await exigerAdmin();

  const depot = await lireDepot(champ(formulaire, "id", 40));
  if (!depot) redirect("/admin");

  // Ne lève jamais d'erreur : le résultat (image ou motif d'échec) est noté dans le dépôt.
  await mettreEnSituation(depot.id, champ(formulaire, "decor", 40) || undefined);
}

/**
 * Détoure (ou détoure à nouveau) la photo 1 du vendeur sur fond blanc et la place en tête du dépôt.
 * Renvoie le motif d'un échec, ou rien.
 */
export async function relancerDetourage(depotId: string): Promise<string | undefined> {
  await exigerAdmin();
  const depot = await lireDepot(depotId);
  if (depot?.statut !== "nouveau") return "Ce dépôt n’est plus à traiter : ses photos ne se modifient plus ici.";
  return detourer(depot.id);
}

/** Ajout de photos à un dépôt, en deux temps comme au dépôt : autorisations, puis rattachement. */
export async function preparerAjoutPhotos(depotId: string, photos: { type: string; taille: number }[]) {
  await exigerAdmin();
  return preparerAjout(depotId, photos);
}

export async function confirmerAjoutPhotos(depotId: string, chemins: string[]) {
  await exigerAdmin();
  return confirmerAjout(depotId, chemins);
}

export async function supprimerPhotoDepot(depotId: string, chemin: string) {
  await exigerAdmin();
  return supprimerPhoto(depotId, chemin);
}

export async function choisirPhotoPrincipale(depotId: string, chemin: string) {
  await exigerAdmin();
  return mettreEnPrincipale(depotId, chemin);
}

export async function marquerPhotoIA(depotId: string, chemin: string, ia: boolean) {
  await exigerAdmin();
  return marquerIA(depotId, chemin, ia);
}

/** Refuse un dépôt (avec une note interne facultative), ou le remet en attente. */
export async function changerStatutDepot(formulaire: FormData) {
  await exigerAdmin();

  const depot = await lireDepot(champ(formulaire, "id", 40));
  const statut = champ(formulaire, "statut", 20);
  // Un dépôt publié a un objet en ligne : son statut ne se change pas ici.
  if (!depot || depot.statut === "publie" || (statut !== "refuse" && statut !== "nouveau")) {
    redirect("/admin");
  }

  const note = champ(formulaire, "note", 2000);
  const { error } = await supabaseAdmin()
    .from("depots")
    .update({ statut, ...(statut === "refuse" ? { note_interne: note || null } : {}) })
    .eq("id", depot.id);
  if (error) throw new Error(`Mise à jour du dépôt impossible : ${error.message}`);

  // Refus : le vendeur est prévenu par e-mail (sauf compte de test), sans la note interne.
  if (statut === "refuse") {
    const vendeur = depot.vendeurId ? await lireVendeur(depot.vendeurId) : undefined;
    if (!vendeur?.compteTest) {
      const envoi = await emailObjetRefuse(vendeur?.email || depot.email, depot.titre);
      if (!envoi.ok) {
        console.error("E-mail de refus non envoyé :", envoi.message);
        redirect("/admin?alerte=email-refus");
      }
    }
  }

  redirect(statut === "refuse" ? "/admin" : `/admin/depots/${depot.id}`);
}

/**
 * Supprime définitivement un dépôt (en attente, refusé ou publié) et, s'il est publié,
 * l'objet en ligne. Le ticket déjà décompté d'un objet publié n'est pas rendu.
 */
export async function supprimerDepot(depotId: string): Promise<ResultatSuppression> {
  await exigerAdmin();

  const resultat = await supprimerDepotEtObjet(String(depotId).slice(0, 40));
  // Listes de l'administration, de l'espace vendeur et pages publiques (accueil, univers, fiche).
  revalidatePath("/", "layout");
  return resultat;
}
