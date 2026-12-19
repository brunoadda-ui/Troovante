"use server";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { acheteurDuCompte } from "@/lib/acheteurs";
import { chiffresSeuls, rechercherEntreprise, type ResultatRecherche } from "@/lib/annuaireEntreprises";
import { ADMINS } from "@/lib/auth";
import { clientSessionAcheteur, connexionAcheteurConfiguree } from "@/lib/authAcheteur";
import { LIEN_ESPACE_VENDEUR, clientSessionVendeur, connexionVendeurConfiguree } from "@/lib/authVendeur";
import { normaliserCode } from "@/lib/codeAcces";
import { PROFILS } from "@/lib/depot";
import { alerterNouveauVendeur } from "@/lib/emailsAdmin";
import {
  FORMATS_JUSTIFICATIF,
  STOCKAGE_JUSTIFICATIFS,
  TAILLE_JUSTIFICATIF_MAX,
  estCleJustificatif,
  type CleJustificatif,
} from "@/lib/justificatifs";
import { retourSur } from "@/lib/liensAcheteur";
import { lireInstagram, lireSiteInternet, sansColonnesLiens } from "@/lib/liensPublics";
import { LIEN_INSCRIPTION_ENVOYEE } from "@/lib/liensVendeur";
import { slugifier } from "@/lib/slug";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { bougerTickets, vendeurDuCompte } from "@/lib/vendeurs";
import type { EtatAcces } from "../compte/actions";

/**
 * Connexion unique du site et inscription des professionnels.
 * Après une réussite, le navigateur recharge la page entière : l'en-tête
 * apprend ainsi qui est connecté (rond aux initiales du vendeur, etc.).
 */

const erreur = (message: string): EtatAcces => ({ statut: "erreur", message });
const TROP = "Trop de tentatives. Patientez quelques minutes avant de réessayer.";
const INCORRECT = "E-mail, mot de passe ou code d’accès incorrect.";
const PANNE = "Le serveur a rencontré un problème. Réessayez dans un instant.";
const NON_BRANCHE = "La base de données n’est pas branchée : la connexion est impossible.";
const EN_ATTENTE =
  "Votre compte est en attente de validation : TROOVANTE vérifie votre entreprise. Vous pourrez vous connecter dès qu’il sera validé.";
const ECHEC_ENVOI = "Votre justificatif n’a pas pu être envoyé. Réessayez dans un instant.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Tickets offerts à un professionnel qui crée son compte : de quoi déposer un premier objet. */
const TICKETS_BIENVENUE = 1;
const MDP_MIN = 8;
const MDP_MAX = 72;

const champ = (formulaire: FormData, nom: string, longueurMax: number) =>
  String(formulaire.get(nom) ?? "")
    .trim()
    .slice(0, longueurMax);

// ---------------------------------------------------------------------------
// Connexion : e-mail + mot de passe (acheteur ou vendeur) ou code d'accès (vendeur)
// ---------------------------------------------------------------------------

type Essai = EtatAcces | "suivant";

/** Un vendeur se connecte avec le mot de passe choisi à l'inscription, ou avec le code remis par TROOVANTE. */
async function essaiVendeur(email: string, secrets: string[]): Promise<Essai> {
  if (!connexionVendeurConfiguree) return "suivant";
  const session = await clientSessionVendeur();
  for (const secret of secrets) {
    const { data, error } = await session.auth.signInWithPassword({ email, password: secret });
    if (error?.status === 429) return erreur(TROP);
    if (error || !data.user) continue;

    const vendeur = await vendeurDuCompte(data.user.id);
    if (vendeur?.actif && vendeur.validation === "validee") return { statut: "ok", retour: LIEN_ESPACE_VENDEUR };
    // Bon mot de passe, mais pas (encore) un vendeur ouvert, ou pas un vendeur du tout
    // (un acheteur, sans doute) : on ferme cette session-ci.
    await session.auth.signOut({ scope: "local" });
    if (!vendeur) return "suivant";
    if (vendeur.validation === "en_attente") return erreur(EN_ATTENTE);
    if (vendeur.validation === "refusee") return erreur("Votre demande d’adhésion n’a pas été retenue. Contactez-nous pour en savoir plus.");
    return erreur("Votre espace professionnel est suspendu. Contactez-nous.");
  }
  return "suivant";
}

async function essaiAcheteur(email: string, motDePasse: string, retour: string): Promise<Essai> {
  if (!connexionAcheteurConfiguree) return "suivant";
  const session = await clientSessionAcheteur();
  const { data, error } = await session.auth.signInWithPassword({ email, password: motDePasse });
  if (error?.status === 429) return erreur(TROP);
  if (error || !data.user) return "suivant";

  // « local » : seule cette connexion est fermée, pas celle d'un vendeur sur un autre écran.
  const acheteur = await acheteurDuCompte(data.user.id);
  if (acheteur?.actif) return { statut: "ok", retour };
  await session.auth.signOut({ scope: "local" });
  return acheteur ? erreur("Ce compte est désactivé. Contactez-nous pour en savoir plus.") : "suivant";
}

export async function seConnecter(_precedent: EtatAcces, formulaire: FormData): Promise<EtatAcces> {
  if (!connexionVendeurConfiguree && !connexionAcheteurConfiguree) return erreur(NON_BRANCHE);
  const email = champ(formulaire, "email", 160).toLowerCase();
  const secret = String(formulaire.get("secret") ?? "").slice(0, MDP_MAX);
  if (!email) return erreur("Saisissez votre adresse e-mail.");
  if (!secret) return erreur("Saisissez votre mot de passe ou votre code d’accès.");

  try {
    const code = normaliserCode(secret);
    const secretsVendeur = code && code !== secret ? [secret, code] : [secret];
    const resultat = await essaiVendeur(email, secretsVendeur);
    if (resultat !== "suivant") return resultat;
    const achat = await essaiAcheteur(email, secret, retourSur(formulaire.get("retour")));
    return achat === "suivant" ? erreur(INCORRECT) : achat;
  } catch (probleme) {
    console.error("Connexion impossible :", probleme);
    return erreur(PANNE);
  }
}

// ---------------------------------------------------------------------------
// Inscription d'un professionnel : SIREN vérifié dans l'annuaire officiel,
// justificatif facultatif joint, compte en attente de validation par TROOVANTE
// ---------------------------------------------------------------------------

/** Le formulaire affiche la société dès que le SIREN ou le SIRET est saisi. */
export async function chercherEntreprise(numero: string): Promise<ResultatRecherche> {
  return rechercherEntreprise(chiffresSeuls(String(numero ?? "")).slice(0, 20));
}

export type PreparationJustificatif =
  | { ok: true; dossier: string; chemin: string; jeton: string }
  | { ok: false; message: string };

/**
 * Le justificatif part directement du navigateur vers le stockage privé
 * (un fichier peut peser plusieurs Mo) : on remet ici une autorisation
 * d'envoi à usage unique, dans un dossier tiré au hasard.
 */
export async function preparerJustificatif(fichier: {
  cle: string;
  type: string;
  taille: number;
}): Promise<PreparationJustificatif> {
  if (!connexionVendeurConfiguree) return { ok: false, message: NON_BRANCHE };
  if (!estCleJustificatif(fichier?.cle)) return { ok: false, message: "Choisissez le type de document du justificatif." };
  const extension = FORMATS_JUSTIFICATIF[fichier.type];
  if (!extension) return { ok: false, message: "Justificatif : envoyez un PDF ou une photo (JPEG, PNG, WebP)." };
  if (!(fichier.taille > 0) || fichier.taille > TAILLE_JUSTIFICATIF_MAX) {
    return { ok: false, message: "Le justificatif dépasse la taille maximale de 10 Mo." };
  }
  const dossier = randomUUID();
  const { data, error } = await supabaseAdmin()
    .storage.from(STOCKAGE_JUSTIFICATIFS)
    .createSignedUploadUrl(`inscriptions/${dossier}/${fichier.cle}.${extension}`);
  if (error || !data) {
    console.error("Autorisation d'envoi d'un justificatif impossible :", error?.message);
    return { ok: false, message: ECHEC_ENVOI };
  }
  return { ok: true, dossier, chemin: data.path, jeton: data.token };
}

/** Le chemin du justificatif bien arrivé dans le dossier, ou un message. */
async function justificatifRecu(dossier: string, cle: CleJustificatif): Promise<{ chemin: string } | { message: string }> {
  const perdu = { message: "Le justificatif n’est pas arrivé. Joignez-le de nouveau." };
  if (!UUID.test(dossier)) return perdu;
  const { data, error } = await supabaseAdmin().storage.from(STOCKAGE_JUSTIFICATIFS).list(`inscriptions/${dossier}`);
  if (error) throw new Error(`Lecture des justificatifs impossible : ${error.message}`);
  const fichier = (data ?? []).find((f) => f.name.startsWith(`${cle}.`));
  return fichier ? { chemin: `inscriptions/${dossier}/${fichier.name}` } : perdu;
}

export async function inscrireVendeur(_precedent: EtatAcces, formulaire: FormData): Promise<EtatAcces> {
  // Champ invisible pour un humain : s'il est rempli, c'est un robot.
  if (champ(formulaire, "site_web", 200)) return erreur(PANNE);
  if (!connexionVendeurConfiguree) return erreur(NON_BRANCHE);

  const profil = champ(formulaire, "profil", 20);
  const prenom = champ(formulaire, "prenom", 80);
  const nom = champ(formulaire, "nom", 120);
  const societe = champ(formulaire, "societe", 160);
  const email = champ(formulaire, "email", 160).toLowerCase();
  const telephone = champ(formulaire, "telephone", 30);
  const ville = champ(formulaire, "ville", 120);
  // « site_web », plus haut, est le piège à robots : le vrai champ s'appelle « site_internet ».
  const siteInternet = lireSiteInternet(champ(formulaire, "site_internet", 200));
  const instagram = lireInstagram(champ(formulaire, "instagram", 200));
  const motDePasse = String(formulaire.get("mot_de_passe") ?? "");
  const numero = chiffresSeuls(champ(formulaire, "siren", 30));
  const dossier = champ(formulaire, "dossier", 40);
  const typeJustificatif = champ(formulaire, "justificatif_type", 20);

  if (!PROFILS.some((p) => p.valeur === profil)) return erreur("Précisez si vous êtes marchand ou créateur.");
  if (!prenom) return erreur("Indiquez votre prénom.");
  if (!nom) return erreur("Indiquez votre nom.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return erreur("Cette adresse e-mail ne semble pas valide.");
  const chiffres = telephone.replace(/\D/g, "").length;
  if (chiffres < 9 || chiffres > 15) return erreur("Ce numéro de téléphone ne semble pas valide.");
  if (!siteInternet.ok) return erreur(siteInternet.message);
  if (!instagram.ok) return erreur(instagram.message);
  if (motDePasse.length < MDP_MIN) return erreur(`Choisissez un mot de passe d’au moins ${MDP_MIN} caractères.`);
  if (motDePasse.length > MDP_MAX) return erreur(`Le mot de passe ne doit pas dépasser ${MDP_MAX} caractères.`);
  // SIREN facultatif pour l'instant (décision du 15 décembre 2026) ; s'il est saisi, il est vérifié.
  if (formulaire.get("conditions") !== "on") return erreur("Acceptez les conditions de l’adhésion pour continuer.");
  // Un compte de l'espace privé ne doit jamais devenir un compte vendeur.
  if (ADMINS.includes(email)) return erreur("Cette adresse ne peut pas servir à un compte professionnel.");

  const affiche = societe || `${prenom} ${nom}`;
  const racine = slugifier(affiche);
  if (!racine) return erreur("Le nom de votre boutique doit contenir au moins une lettre ou un chiffre.");

  try {
    // L'entreprise est revérifiée ici : on ne se fie jamais à ce que le navigateur a affiché.
    let entreprise: Extract<ResultatRecherche, { ok: true }>["entreprise"] | null = null;
    if (numero) {
      const recherche = await rechercherEntreprise(numero);
      if (!recherche.ok) return erreur(recherche.message);
      entreprise = recherche.entreprise;
    }

    // Justificatif facultatif : rangé dans la colonne de son type
    // (justificatif_affiliation, justificatif_vigilance ou justificatif_kbis).
    const justificatif: Partial<Record<`justificatif_${CleJustificatif}`, string>> = {};
    if (dossier) {
      if (!estCleJustificatif(typeJustificatif)) return erreur("Choisissez le type de document du justificatif.");
      const recu = await justificatifRecu(dossier, typeJustificatif);
      if ("message" in recu) return erreur(recu.message);
      justificatif[`justificatif_${typeJustificatif}`] = recu.chemin;
    }

    const base = supabaseAdmin();

    const deja = await base.from("vendeurs").select("id").eq("email", email).maybeSingle();
    if (deja.error) throw new Error(deja.error.message);
    if (deja.data) return erreur("Un compte professionnel existe déjà avec cette adresse. Connectez-vous.");

    // Nom public : jamais celui d'un marchand existant (on ne reprend pas les objets d'un autre) ;
    // en cas de doublon, l'adresse de la boutique reçoit un numéro.
    const { data: pris, error: erreurSlug } = await base.from("marchands").select("slug").like("slug", `${racine}%`);
    if (erreurSlug) throw new Error(erreurSlug.message);
    const dejaPris = new Set((pris ?? []).map((ligne) => ligne.slug as string));
    let slug = racine;
    for (let numero = 2; dejaPris.has(slug); numero++) slug = `${racine}-${numero}`;

    const compte = await base.auth.admin.createUser({
      email,
      password: motDePasse,
      // Pas encore d'envoi d'e-mails : l'adresse est acceptée telle quelle, comme pour les acheteurs.
      email_confirm: true,
      app_metadata: { role: "vendeur" },
    });
    if (compte.error || !compte.data.user) {
      if (/already|registered|exists/i.test(compte.error?.message ?? "")) {
        return erreur("Cette adresse a déjà un compte TROOVANTE (peut-être un compte acheteur). Connectez-vous, ou utilisez une autre adresse.");
      }
      throw new Error(compte.error?.message ?? "compte non créé");
    }
    const userId = compte.data.user.id;

    const ligneMarchand = { slug, nom: affiche, ville: ville || null, masque: false };
    let marchand = await base
      .from("marchands")
      .insert({ ...ligneMarchand, site_internet: siteInternet.valeur, instagram: instagram.valeur })
      .select("id")
      .single();
    // Sans ces deux colonnes, l'inscription aboutit quand même ; le vendeur les saisira dans ses réglages.
    if (marchand.error && sansColonnesLiens(marchand.error.message)) {
      marchand = await base.from("marchands").insert(ligneMarchand).select("id").single();
    }
    if (marchand.error) {
      await base.auth.admin.deleteUser(userId);
      throw new Error(marchand.error.message);
    }
    const marchandId = marchand.data.id as string;

    const ligneVendeur = {
      profil,
      prenom,
      nom,
      societe: societe || null,
      email,
      telephone,
      ville: ville || null,
      compte_test: false,
      actif: true,
      // Le compte ne s'ouvre qu'après la vérification de l'entreprise par TROOVANTE.
      validation: "en_attente",
      siren: entreprise?.siren ?? null,
      siret: entreprise?.siret ?? null,
      raison_sociale: entreprise?.nom ?? null,
      adresse_entreprise: entreprise?.adresse ?? null,
      dirigeant: entreprise?.dirigeant ?? null,
      ...justificatif,
      user_id: userId,
      marchand_id: marchandId,
      tickets: 0,
      note_interne: "Compte créé par le professionnel depuis le site.",
    };
    let vendeur = await base.from("vendeurs").insert(ligneVendeur).select("id").single();
    // Tant que la colonne « prenom » manque (mise à jour SQL du 18 décembre 2026), le nom complet va dans « nom ».
    if (vendeur.error && /prenom/i.test(vendeur.error.message)) {
      const sansPrenom: Partial<typeof ligneVendeur> = { ...ligneVendeur };
      delete sansPrenom.prenom;
      vendeur = await base.from("vendeurs").insert({ ...sansPrenom, nom: `${prenom} ${nom}` }).select("id").single();
    }
    if (vendeur.error) {
      // Pas de compte de connexion ni de boutique sans vendeur.
      await base.auth.admin.deleteUser(userId);
      await base.from("marchands").delete().eq("id", marchandId);
      throw new Error(vendeur.error.message);
    }

    if (TICKETS_BIENVENUE > 0) {
      const credit = await bougerTickets(vendeur.data.id as string, TICKETS_BIENVENUE, "offert", {
        note: "Ticket de bienvenue à l’inscription",
      });
      if (!credit.ok) console.error("Ticket de bienvenue non ajouté :", credit.message);
    }

    // TROOVANTE est prévenue par e-mail, après la réponse : le professionnel n'attend pas l'envoi.
    const vendeurId = vendeur.data.id as string;
    after(() =>
      alerterNouveauVendeur({
        vendeurId,
        boutique: affiche,
        contact: `${prenom} ${nom}`,
        profil: PROFILS.find((p) => p.valeur === profil)?.label ?? profil,
        email,
        telephone,
        ville,
        entreprise: entreprise ? `${entreprise.nom} (SIREN ${entreprise.siren})` : undefined,
        justificatifJoint: Object.keys(justificatif).length > 0,
      }),
    );

    // Pas de connexion tout de suite : le compte attend la validation de TROOVANTE.
    return { statut: "ok", retour: LIEN_INSCRIPTION_ENVOYEE };
  } catch (probleme) {
    console.error("Inscription d'un professionnel impossible :", probleme);
    return erreur(PANNE);
  }
}
