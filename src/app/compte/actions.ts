"use server";

import { createClient } from "@supabase/supabase-js";
import { ADMINS } from "@/lib/auth";
import { ROLE_ACHETEUR, acheteurConnecte, clientSessionAcheteur, connexionAcheteurConfiguree } from "@/lib/authAcheteur";
import { acheteurDuCompte, ajouterFavoris, retirerFavori, slugValide } from "@/lib/acheteurs";
import { remplacerFavorisVisiteur, visiteurValide } from "@/lib/favorisVisiteurs";
import { retourSur } from "@/lib/liensAcheteur";
import { cleSupabase, urlSupabase } from "@/lib/supabase";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * L'espace acheteur : inscription, connexion, profil, adresse, mot de passe,
 * suppression du compte et favoris. Chaque action revérifie qui est connecté.
 */

export type EtatAcces = { statut: "initial" } | { statut: "erreur"; message: string } | { statut: "ok"; retour: string };

export type EtatCompte =
  | { statut: "initial" }
  | { statut: "erreur"; message: string }
  | { statut: "ok"; message: string };

const erreur = (message: string) => ({ statut: "erreur" as const, message });
const ok = (message: string) => ({ statut: "ok" as const, message });

const NON_BRANCHE = "La base de données n’est pas branchée : les comptes ne fonctionnent pas encore.";
const PANNE = "Le serveur a rencontré un problème. Réessayez dans un instant.";

const champ = (formulaire: FormData, nom: string, longueurMax: number) =>
  String(formulaire.get(nom) ?? "")
    .trim()
    .slice(0, longueurMax);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MDP_MIN = 8;
const MDP_MAX = 72;

// ---------------------------------------------------------------------------
// Contrôle des saisies
// ---------------------------------------------------------------------------

type Identite = {
  prenom: string;
  nom: string;
  telephone: string | null;
  professionnel: boolean;
  societe: string | null;
  siret: string | null;
};

function lireIdentite(formulaire: FormData): { valeurs: Identite } | { message: string } {
  const prenom = champ(formulaire, "prenom", 80);
  const nom = champ(formulaire, "nom", 80);
  const telephone = champ(formulaire, "telephone", 30);
  const professionnel = formulaire.get("professionnel") === "on";
  const societe = champ(formulaire, "societe", 160);
  const siret = champ(formulaire, "siret", 30).replace(/\s/g, "");

  if (!prenom) return { message: "Indiquez votre prénom." };
  if (!nom) return { message: "Indiquez votre nom." };
  if (telephone) {
    const chiffres = telephone.replace(/\D/g, "").length;
    if (chiffres < 9 || chiffres > 15) return { message: "Ce numéro de téléphone ne semble pas valide." };
  }
  if (professionnel) {
    if (!societe) return { message: "Indiquez le nom de votre société." };
    if (!/^\d{14}$/.test(siret)) return { message: "Le numéro SIRET compte 14 chiffres." };
  }

  return {
    valeurs: {
      prenom,
      nom,
      telephone: telephone || null,
      professionnel,
      societe: professionnel ? societe : null,
      siret: professionnel ? siret : null,
    },
  };
}

function lireMotDePasse(formulaire: FormData, nom = "mot_de_passe"): { valeur: string } | { message: string } {
  const valeur = String(formulaire.get(nom) ?? "");
  const confirmation = String(formulaire.get(`${nom}_confirmation`) ?? "");
  if (valeur.length < MDP_MIN) return { message: `Le mot de passe doit compter au moins ${MDP_MIN} caractères.` };
  if (valeur.length > MDP_MAX) return { message: `Le mot de passe ne doit pas dépasser ${MDP_MAX} caractères.` };
  if (valeur !== confirmation) return { message: "Les deux mots de passe saisis ne sont pas identiques." };
  return { valeur };
}

/**
 * Vérifie un mot de passe sans toucher à la session en cours : on passe par
 * un accès à part, oublié aussitôt.
 */
async function motDePasseCorrect(email: string, motDePasse: string): Promise<boolean> {
  if (!urlSupabase || !cleSupabase || !motDePasse) return false;
  const essai = createClient(urlSupabase, cleSupabase, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await essai.auth.signInWithPassword({ email, password: motDePasse });
  if (error || !data.session) return false;
  await essai.auth.signOut({ scope: "local" });
  return true;
}

// ---------------------------------------------------------------------------
// Inscription et connexion
// ---------------------------------------------------------------------------

export async function sInscrire(_precedent: EtatAcces, formulaire: FormData): Promise<EtatAcces> {
  if (!connexionAcheteurConfiguree) return erreur(NON_BRANCHE);
  // Champ invisible pour un humain : s'il est rempli, c'est un robot.
  if (champ(formulaire, "site_web", 200)) return erreur("Inscription impossible.");

  const identite = lireIdentite(formulaire);
  if ("message" in identite) return erreur(identite.message);

  const email = champ(formulaire, "email", 160).toLowerCase();
  if (!EMAIL.test(email)) return erreur("Cette adresse e-mail ne semble pas valide.");
  if (ADMINS.includes(email)) return erreur("Cette adresse ne peut pas servir à un compte acheteur. Utilisez-en une autre.");

  const mdp = lireMotDePasse(formulaire);
  if ("message" in mdp) return erreur(mdp.message);
  if (formulaire.get("cgu") !== "on") {
    return erreur("Pour créer votre compte, confirmez que vous avez 18 ans ou plus et acceptez les conditions d’utilisation.");
  }

  const retour = retourSur(formulaire.get("retour"));

  try {
    const base = supabaseAdmin();
    const compte = await base.auth.admin.createUser({
      email,
      password: mdp.valeur,
      // Pas encore d'envoi d'e-mails : l'adresse est acceptée telle quelle (voir acheteurs.email_verifie).
      email_confirm: true,
      app_metadata: { role: ROLE_ACHETEUR },
    });
    if (compte.error || !compte.data.user) {
      const motif = compte.error?.message ?? "";
      if (/already|registered|exists/i.test(motif)) {
        return erreur("Un compte existe déjà avec cette adresse e-mail. Connectez-vous, ou écrivez-nous si vous avez oublié votre mot de passe.");
      }
      console.error("Création d'un compte acheteur impossible :", motif);
      return erreur(PANNE);
    }
    const userId = compte.data.user.id;

    const insertion = await base.from("acheteurs").insert({
      ...identite.valeurs,
      email,
      user_id: userId,
      cgu_acceptees_le: new Date().toISOString(),
    });
    if (insertion.error) {
      // Pas de compte de connexion sans fiche acheteur.
      await base.auth.admin.deleteUser(userId);
      console.error("Enregistrement d'un acheteur impossible :", insertion.error.message);
      return erreur(PANNE);
    }

    const session = await clientSessionAcheteur();
    const connexion = await session.auth.signInWithPassword({ email, password: mdp.valeur });
    if (connexion.error) return { statut: "ok", retour: `/compte/connexion?retour=${encodeURIComponent(retour)}` };
    return { statut: "ok", retour };
  } catch (probleme) {
    console.error("Inscription d'un acheteur impossible :", probleme);
    return erreur(PANNE);
  }
}

export async function seConnecterAcheteur(_precedent: EtatAcces, formulaire: FormData): Promise<EtatAcces> {
  if (!connexionAcheteurConfiguree) return erreur(NON_BRANCHE);
  const email = champ(formulaire, "email", 160).toLowerCase();
  const motDePasse = String(formulaire.get("mot_de_passe") ?? "").slice(0, MDP_MAX);
  if (!email) return erreur("Saisissez votre adresse e-mail.");
  if (!motDePasse) return erreur("Saisissez votre mot de passe.");

  try {
    const session = await clientSessionAcheteur();
    const { data, error } = await session.auth.signInWithPassword({ email, password: motDePasse });
    if (error?.status === 429) return erreur("Trop de tentatives. Patientez quelques minutes avant de réessayer.");
    if (error || !data.user) return erreur("E-mail ou mot de passe incorrect.");

    // « local » : seule cette connexion est fermée, pas celle d'un vendeur sur un autre écran.
    const acheteur = await acheteurDuCompte(data.user.id);
    if (!acheteur) {
      await session.auth.signOut({ scope: "local" });
      return erreur("Cette adresse n’a pas de compte acheteur. Créez-en un, ou utilisez une autre adresse.");
    }
    if (!acheteur.actif) {
      await session.auth.signOut({ scope: "local" });
      return erreur("Ce compte est désactivé. Contactez-nous pour en savoir plus.");
    }
    return { statut: "ok", retour: retourSur(formulaire.get("retour")) };
  } catch (probleme) {
    console.error("Connexion d'un acheteur impossible :", probleme);
    return erreur(PANNE);
  }
}

export async function seDeconnecterAcheteur(): Promise<void> {
  if (!connexionAcheteurConfiguree) return;
  await (await clientSessionAcheteur()).auth.signOut({ scope: "local" });
}

// ---------------------------------------------------------------------------
// Mon compte
// ---------------------------------------------------------------------------

const DECONNECTE = "Votre session a expiré. Rechargez la page et reconnectez-vous.";

export async function modifierInformations(_precedent: EtatCompte, formulaire: FormData): Promise<EtatCompte> {
  const acheteur = await acheteurConnecte();
  if (!acheteur) return erreur(DECONNECTE);
  const identite = lireIdentite(formulaire);
  if ("message" in identite) return erreur(identite.message);

  const { error } = await supabaseAdmin().from("acheteurs").update(identite.valeurs).eq("id", acheteur.id);
  if (error) {
    console.error("Mise à jour d'un acheteur impossible :", error.message);
    return erreur(PANNE);
  }
  return ok("Vos informations sont enregistrées.");
}

export async function modifierAdresse(_precedent: EtatCompte, formulaire: FormData): Promise<EtatCompte> {
  const acheteur = await acheteurConnecte();
  if (!acheteur) return erreur(DECONNECTE);

  const adresse = champ(formulaire, "adresse", 200);
  const complement = champ(formulaire, "complement", 200);
  const codePostal = champ(formulaire, "code_postal", 10).replace(/\s/g, "");
  const ville = champ(formulaire, "ville", 120);

  const vide = !adresse && !complement && !codePostal && !ville;
  if (!vide) {
    if (!adresse) return erreur("Indiquez le numéro et le nom de la rue.");
    if (!/^\d{5}$/.test(codePostal)) return erreur("Le code postal compte 5 chiffres.");
    if (!ville) return erreur("Indiquez la ville.");
  }

  const { error } = await supabaseAdmin()
    .from("acheteurs")
    .update({
      adresse: adresse || null,
      complement: complement || null,
      code_postal: codePostal || null,
      ville: ville || null,
    })
    .eq("id", acheteur.id);
  if (error) {
    console.error("Mise à jour d'une adresse impossible :", error.message);
    return erreur(PANNE);
  }
  return ok(vide ? "Votre adresse de livraison est effacée." : "Votre adresse de livraison est enregistrée.");
}

export async function changerMotDePasse(_precedent: EtatCompte, formulaire: FormData): Promise<EtatCompte> {
  const acheteur = await acheteurConnecte();
  if (!acheteur?.userId) return erreur(DECONNECTE);

  const actuel = String(formulaire.get("actuel") ?? "").slice(0, MDP_MAX);
  const nouveau = lireMotDePasse(formulaire, "nouveau");
  if ("message" in nouveau) return erreur(nouveau.message);
  if (!(await motDePasseCorrect(acheteur.email, actuel))) return erreur("Votre mot de passe actuel est incorrect.");

  const { error } = await supabaseAdmin().auth.admin.updateUserById(acheteur.userId, { password: nouveau.valeur });
  if (error) {
    console.error("Changement de mot de passe impossible :", error.message);
    return erreur(PANNE);
  }
  return ok("Votre mot de passe est changé.");
}

/**
 * Supprime définitivement le compte : la fiche, les favoris et le compte de
 * connexion. Les demandes déjà envoyées aux vendeurs restent chez eux, sans
 * les coordonnées de l'acheteur.
 */
export async function supprimerCompte(_precedent: EtatCompte, formulaire: FormData): Promise<EtatCompte> {
  const acheteur = await acheteurConnecte();
  if (!acheteur?.userId) return erreur(DECONNECTE);
  const motDePasse = String(formulaire.get("mot_de_passe") ?? "").slice(0, MDP_MAX);
  if (!(await motDePasseCorrect(acheteur.email, motDePasse))) return erreur("Mot de passe incorrect : le compte n’a pas été supprimé.");

  const base = supabaseAdmin();
  const anonymes = await base
    .from("demandes")
    .update({ prenom: "Compte supprimé", email: null, telephone: null })
    .eq("acheteur_id", acheteur.id);
  if (anonymes.error) {
    console.error("Effacement des coordonnées des demandes impossible :", anonymes.error.message);
    return erreur(PANNE);
  }

  await (await clientSessionAcheteur()).auth.signOut({ scope: "local" });
  // Supprimer le compte de connexion efface aussi la fiche acheteur et ses favoris (« on delete cascade »).
  const suppression = await base.auth.admin.deleteUser(acheteur.userId);
  if (suppression.error) {
    console.error("Suppression d'un compte acheteur impossible :", suppression.error.message);
    return erreur("Votre compte n’a pas pu être supprimé. Écrivez-nous et nous le ferons pour vous.");
  }
  return ok("Votre compte est supprimé.");
}

// ---------------------------------------------------------------------------
// Favoris (appelés par le navigateur quand l'acheteur est connecté)
// ---------------------------------------------------------------------------

export async function enregistrerFavori(slug: string, actif: boolean): Promise<boolean> {
  if (!slugValide(slug)) return false;
  try {
    const acheteur = await acheteurConnecte();
    if (!acheteur) return false;
    if (actif) await ajouterFavoris(acheteur.id, [slug]);
    else await retirerFavori(acheteur.id, slug);
    return true;
  } catch (probleme) {
    console.error("Enregistrement d'un favori impossible :", probleme);
    return false;
  }
}

/**
 * Favoris d'un visiteur sans compte acheteur, pour le compteur des fiches. Ouvert à tous :
 * n'écrit que sous le numéro anonyme donné. Liste vide : ses favoris ne sont plus comptés.
 */
export async function enregistrerFavorisVisiteur(visiteurId: string, slugs: string[]): Promise<boolean> {
  if (!visiteurValide(visiteurId) || !Array.isArray(slugs)) return false;
  try {
    await remplacerFavorisVisiteur(visiteurId, slugs);
    return true;
  } catch (probleme) {
    console.error("Enregistrement des favoris d'un visiteur impossible :", probleme);
    return false;
  }
}

/** Ajoute au compte les favoris gardés dans le navigateur avant la connexion. */
export async function reprendreFavoris(slugs: string[]): Promise<boolean> {
  if (!Array.isArray(slugs)) return false;
  try {
    const acheteur = await acheteurConnecte();
    if (!acheteur) return false;
    await ajouterFavoris(acheteur.id, slugs);
    return true;
  } catch (probleme) {
    console.error("Reprise des favoris impossible :", probleme);
    return false;
  }
}
