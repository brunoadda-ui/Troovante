"use server";

import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { vendeurConnecte } from "@/lib/authVendeur";
import { normaliserCode } from "@/lib/codeAcces";
import { FORMATS_PHOTO, STOCKAGE_PHOTOS } from "@/lib/depot";
import { changerEmailConnexion } from "@/lib/emailConnexion";
import { emailAdresseChangee } from "@/lib/emailsVendeur";
import { lireInstagram, lireSiteInternet, sansColonnesLiens } from "@/lib/liensPublics";
import { LIEN_REGLAGES_VENDEUR } from "@/lib/liensVendeur";
import { cleSupabase, urlSupabase } from "@/lib/supabase";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { CLES_TALENTS } from "@/lib/talents";

/* ---------- Photo de profil de la boutique ---------- */

export type ReponsePhoto = { ok: true } | { ok: false; message: string };

/** Une photo de profil s'affiche petite : 5 Mo suffisent largement (elle est allégée avant l'envoi). */
const TAILLE_PROFIL_MAX = 5 * 1024 * 1024;

/** La boutique (marchand) du vendeur connecté, avec sa photo actuelle. */
async function boutiqueDuVendeur(): Promise<{ id: string; photo?: string } | { message: string }> {
  const vendeur = await vendeurConnecte();
  if (!vendeur) return { message: "Votre session a expiré. Rechargez la page et reconnectez-vous." };
  if (!vendeur.marchandId) return { message: "Votre boutique n’est pas encore créée. Écrivez-nous." };
  const { data, error } = await supabaseAdmin().from("marchands").select("photo").eq("id", vendeur.marchandId).maybeSingle();
  if (error) return { message: "La photo de profil n’est pas encore activée sur le site. Écrivez-nous." };
  return { id: vendeur.marchandId, photo: (data as { photo?: string | null } | null)?.photo ?? undefined };
}

/** Chemin d'un fichier du stockage « photos » d'après son adresse publique. */
function cheminPhoto(src: string): string | undefined {
  const repere = `/storage/v1/object/public/${STOCKAGE_PHOTOS}/`;
  const position = src.indexOf(repere);
  return position === -1 ? undefined : decodeURIComponent(src.slice(position + repere.length));
}

/** Autorise l'envoi d'une photo de profil ; le navigateur envoie ensuite le fichier lui-même. */
export async function preparerPhotoProfil(
  photo: { type: string; taille: number },
): Promise<{ ok: true; chemin: string; jeton: string } | { ok: false; message: string }> {
  const boutique = await boutiqueDuVendeur();
  if ("message" in boutique) return { ok: false, message: boutique.message };
  const extension = FORMATS_PHOTO[photo?.type];
  if (!extension) return { ok: false, message: "La photo doit être au format JPEG, PNG ou WebP." };
  if (!(photo.taille > 0) || photo.taille > TAILLE_PROFIL_MAX) {
    return { ok: false, message: "La photo dépasse la taille maximale de 5 Mo." };
  }
  const chemin = `marchands/${boutique.id}/profil-${randomUUID()}.${extension}`;
  const { data, error } = await supabaseAdmin().storage.from(STOCKAGE_PHOTOS).createSignedUploadUrl(chemin);
  if (error || !data) return { ok: false, message: `Autorisation d’envoi impossible : ${error?.message ?? "motif inconnu"}` };
  return { ok: true, chemin: data.path, jeton: data.token };
}

/** Enregistre la photo réellement arrivée dans le stockage et retire l'ancienne. */
export async function confirmerPhotoProfil(chemin: string): Promise<ReponsePhoto> {
  const boutique = await boutiqueDuVendeur();
  if ("message" in boutique) return { ok: false, message: boutique.message };
  const dossier = `marchands/${boutique.id}`;
  if (typeof chemin !== "string" || !chemin.startsWith(`${dossier}/profil-`)) {
    return { ok: false, message: "La photo n’a pas été reçue. Réessayez l’envoi." };
  }

  const base = supabaseAdmin();
  const { data: fichiers, error: erreurListe } = await base.storage.from(STOCKAGE_PHOTOS).list(dossier);
  if (erreurListe) return { ok: false, message: `Lecture de la photo impossible : ${erreurListe.message}` };
  if (!(fichiers ?? []).some((fichier) => `${dossier}/${fichier.name}` === chemin)) {
    return { ok: false, message: "La photo n’a pas été reçue. Réessayez l’envoi." };
  }

  const src = base.storage.from(STOCKAGE_PHOTOS).getPublicUrl(chemin).data.publicUrl;
  const { error } = await base.from("marchands").update({ photo: src }).eq("id", boutique.id);
  if (error) return { ok: false, message: `Enregistrement de la photo impossible : ${error.message}` };

  await retirerDuStockage(boutique.photo, dossier);
  revalidatePath(LIEN_REGLAGES_VENDEUR);
  return { ok: true };
}

export async function supprimerPhotoProfil(): Promise<ReponsePhoto> {
  const boutique = await boutiqueDuVendeur();
  if ("message" in boutique) return { ok: false, message: boutique.message };
  const { error } = await supabaseAdmin().from("marchands").update({ photo: null }).eq("id", boutique.id);
  if (error) return { ok: false, message: `Suppression impossible : ${error.message}` };
  await retirerDuStockage(boutique.photo, `marchands/${boutique.id}`);
  revalidatePath(LIEN_REGLAGES_VENDEUR);
  return { ok: true };
}

/** L'ancienne photo n'est plus affichée : un fichier resté dans le stockage ne gêne rien. */
async function retirerDuStockage(src: string | undefined, dossier: string) {
  const ancien = src ? cheminPhoto(src) : undefined;
  if (!ancien?.startsWith(`${dossier}/`)) return;
  const retrait = await supabaseAdmin().storage.from(STOCKAGE_PHOTOS).remove([ancien]);
  if (retrait.error) console.error("Suppression d'une photo de profil du stockage impossible :", retrait.error.message);
}

/* ---------- Coordonnées ---------- */

export type EtatCoordonnees = { statut: "initial" } | { statut: "erreur"; message: string } | { statut: "ok"; message: string };

const champ = (formulaire: FormData, nom: string, longueurMax: number) =>
  String(formulaire.get(nom) ?? "")
    .trim()
    .slice(0, longueurMax);

/** La colonne « prenom » manque tant que la mise à jour SQL du 18 décembre 2026 n'est pas passée. */
const sansColonnePrenom = (message: string) => /prenom/i.test(message);

const telephoneValide = (numero: string) => /^\+?\d{6,}$/.test(numero.replace(/[\s.\-()]/g, ""));

/**
 * Le vendeur met à jour le nom de sa boutique et ses coordonnées de contact.
 * Le téléphone du compte reste privé ; seuls les champs « publics » s'affichent sur le site.
 * L'adresse de la boutique (lien public) ne change pas avec le nom.
 */
export async function modifierCoordonnees(_precedent: EtatCoordonnees, formulaire: FormData): Promise<EtatCoordonnees> {
  const vendeur = await vendeurConnecte();
  if (!vendeur) return { statut: "erreur", message: "Votre session a expiré. Rechargez la page et reconnectez-vous." };

  const boutique = champ(formulaire, "boutique", 160);
  const prenom = champ(formulaire, "prenom", 80);
  const nom = champ(formulaire, "nom", 120);
  const telephone = champ(formulaire, "telephone", 40);
  const ville = champ(formulaire, "ville", 120);
  const adresse = champ(formulaire, "adresse", 200);
  const telephonePublic = champ(formulaire, "telephonePublic", 40);
  const emailPublic = champ(formulaire, "emailPublic", 160);
  const siteInternet = lireSiteInternet(champ(formulaire, "siteInternet", 200));
  const instagram = lireInstagram(champ(formulaire, "instagram", 200));
  if (!boutique) return { statut: "erreur", message: "Indiquez le nom de votre boutique." };
  if (!/[\p{L}\p{N}]/u.test(boutique)) {
    return { statut: "erreur", message: "Le nom de la boutique doit contenir au moins une lettre ou un chiffre." };
  }
  if (!prenom) return { statut: "erreur", message: "Indiquez votre prénom." };
  if (!nom) return { statut: "erreur", message: "Indiquez votre nom." };
  if (!/\d{6,}/.test(telephone.replace(/[\s.\-+()]/g, ""))) {
    return { statut: "erreur", message: "Indiquez un numéro de téléphone valide." };
  }
  if (telephonePublic && !telephoneValide(telephonePublic)) {
    return { statut: "erreur", message: "Le téléphone public ne semble pas valide." };
  }
  if (emailPublic && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailPublic)) {
    return { statut: "erreur", message: "L’e-mail public ne semble pas valide." };
  }
  if (!siteInternet.ok) return { statut: "erreur", message: siteInternet.message };
  if (!instagram.ok) return { statut: "erreur", message: instagram.message };

  const base = supabaseAdmin();
  const commun = { societe: boutique, telephone, ville: ville || null };
  let { error } = await base.from("vendeurs").update({ ...commun, prenom, nom }).eq("id", vendeur.id);
  // Sans la colonne « prenom », le nom complet reste dans « nom » comme avant.
  if (error && sansColonnePrenom(error.message)) {
    ({ error } = await base.from("vendeurs").update({ ...commun, nom: `${prenom} ${nom}` }).eq("id", vendeur.id));
  }
  if (error) return { statut: "erreur", message: `Enregistrement impossible : ${error.message}` };

  // Nom et coordonnées publics : ceux de la boutique, affichés sur le site.
  if (vendeur.marchandId) {
    const publiques = {
      nom: boutique,
      ville: ville || null,
      adresse: adresse || null,
      telephone: telephonePublic || null,
      email: emailPublic || null,
    };
    let maj = await base
      .from("marchands")
      .update({ ...publiques, site_internet: siteInternet.valeur, instagram: instagram.valeur })
      .eq("id", vendeur.marchandId);
    if (maj.error && sansColonnesLiens(maj.error.message)) {
      maj = await base.from("marchands").update(publiques).eq("id", vendeur.marchandId);
      if (!maj.error && (siteInternet.valeur || instagram.valeur)) {
        return {
          statut: "erreur",
          message: "Le site internet et l’Instagram ne sont pas encore activés sur le site. Le reste est enregistré.",
        };
      }
    }
    if (maj.error) {
      return {
        statut: "erreur",
        message: "Vos coordonnées sont enregistrées, mais pas la boutique sur le site. Écrivez-nous si cela persiste.",
      };
    }
    // Les fiches, la page boutique et le menu de l’en-tête relisent la base à chaque visite.
  }

  revalidatePath(LIEN_REGLAGES_VENDEUR);
  return { statut: "ok", message: "Vos modifications sont enregistrées." };
}

/* ---------- E-mail de connexion ---------- */

/**
 * Le vendeur change l'adresse avec laquelle il se connecte. Son mot de passe (ou code d'accès) est
 * redemandé : une session restée ouverte ne suffit pas pour s'approprier le compte.
 */
export async function modifierEmailConnexion(_precedent: EtatCoordonnees, formulaire: FormData): Promise<EtatCoordonnees> {
  const vendeur = await vendeurConnecte();
  if (!vendeur || !urlSupabase || !cleSupabase) {
    return { statut: "erreur", message: "Votre session a expiré. Rechargez la page et reconnectez-vous." };
  }
  const secret = String(formulaire.get("secret") ?? "").slice(0, 72);
  if (!secret) return { statut: "erreur", message: "Saisissez votre mot de passe actuel." };

  // Client éphémère : il sert seulement à vérifier le mot de passe, sans toucher à la session en cours.
  const verif = createClient(urlSupabase, cleSupabase, { auth: { persistSession: false, autoRefreshToken: false } });
  const code = normaliserCode(secret);
  let reconnu = false;
  for (const essai of code && code !== secret ? [secret, code] : [secret]) {
    const { data, error } = await verif.auth.signInWithPassword({ email: vendeur.email, password: essai });
    if (error?.status === 429) {
      return { statut: "erreur", message: "Trop de tentatives. Patientez quelques minutes avant de réessayer." };
    }
    if (!error && data.user?.id === vendeur.userId) {
      reconnu = true;
      await verif.auth.signOut({ scope: "local" });
      break;
    }
  }
  if (!reconnu) return { statut: "erreur", message: "Mot de passe ou code d’accès incorrect." };

  const changement = await changerEmailConnexion(vendeur, champ(formulaire, "email", 160));
  if (!changement.ok) return { statut: "erreur", message: changement.message };

  // L'ancienne adresse est prévenue, au cas où le vendeur ne serait pas à l'origine du changement.
  const avis = await emailAdresseChangee(vendeur.email, changement.email);
  if (!avis.ok) console.error("Avis de changement d'adresse non envoyé :", avis.message);

  revalidatePath(LIEN_REGLAGES_VENDEUR);
  return {
    statut: "ok",
    message: `C’est enregistré : connectez-vous désormais avec ${changement.email}. Votre mot de passe reste le même.`,
  };
}

/* ---------- Talents ---------- */

/**
 * Le vendeur se présente (ou non) comme talent et choisit ses spécialités :
 * sa boutique apparaît aussitôt dans les listes du menu « Talents ».
 */
export async function modifierTalents(_precedent: EtatCoordonnees, formulaire: FormData): Promise<EtatCoordonnees> {
  const vendeur = await vendeurConnecte();
  if (!vendeur) return { statut: "erreur", message: "Votre session a expiré. Rechargez la page et reconnectez-vous." };
  if (!vendeur.marchandId) return { statut: "erreur", message: "Votre boutique n’est pas encore créée. Écrivez-nous." };

  const actif = formulaire.get("talent") === "oui";
  const choisies = actif
    ? [...new Set(formulaire.getAll("specialite").map(String))].filter((cle) => CLES_TALENTS.has(cle))
    : [];
  if (actif && choisies.length === 0) {
    return { statut: "erreur", message: "Cochez au moins une spécialité, ou décochez « Je suis un talent »." };
  }

  const { error } = await supabaseAdmin().from("marchands").update({ talents: choisies }).eq("id", vendeur.marchandId);
  if (error) {
    return {
      statut: "erreur",
      message: /talents/i.test(error.message)
        ? "Le menu Talents n’est pas encore activé sur le site. Écrivez-nous."
        : `Enregistrement impossible : ${error.message}`,
    };
  }

  revalidatePath(LIEN_REGLAGES_VENDEUR);
  return {
    statut: "ok",
    message: actif ? "C’est enregistré : votre boutique apparaît dans le menu Talents." : "C’est enregistré. Vos créations en vente restent présentées dans le menu Talents, sous leur spécialité.",
  };
}
