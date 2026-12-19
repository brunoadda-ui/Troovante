"use server";

import { createClient } from "@supabase/supabase-js";
import type { EtatAcces } from "@/app/compte/actions";
import { ADMINS, LIEN_CONNEXION } from "@/lib/auth";
import { LIEN_NOUVEAU_MDP as LIEN_NOUVEAU, LIEN_OUBLI } from "@/lib/liensAcheteur";
import { adresseSite, emailConfigure, envoyerEmail, gabaritEmail } from "@/lib/email";
import { cleSupabase, urlSupabase } from "@/lib/supabase";
import { supabaseAdmin, supabaseAdminConfigure } from "@/lib/supabaseAdmin";

/**
 * « Mot de passe oublié » pour tous les comptes du site : acheteurs,
 * professionnels et espace privé. Un lien valable une heure part par e-mail ;
 * il mène à une page où la personne choisit son nouveau mot de passe.
 */

const MDP_MIN = 8;
const MDP_MAX = 72;
const erreur = (message: string): EtatAcces => ({ statut: "erreur", message });
const PANNE = "Le serveur a rencontré un problème. Réessayez dans un instant.";
const SANS_COMPTE =
  "Aucun compte TROOVANTE n’existe à cette adresse. Vérifiez qu’il s’agit exactement de celle donnée à l’inscription.";

/** Une demande par adresse et par minute, pour qu'on ne puisse pas inonder une boîte aux lettres. */
const dernieresDemandes = new Map<string, number>();
const DELAI_MS = 60_000;

export async function demanderLien(_precedent: EtatAcces, formulaire: FormData): Promise<EtatAcces> {
  // Champ invisible pour un humain : s'il est rempli, c'est un robot.
  if (String(formulaire.get("site_web") ?? "")) return erreur(PANNE);
  if (!supabaseAdminConfigure || !emailConfigure) {
    return erreur("L’envoi d’e-mails n’est pas encore branché. Écrivez-nous et nous vous aiderons.");
  }
  const email = String(formulaire.get("email") ?? "").trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return erreur("Cette adresse e-mail ne semble pas valide.");

  const envoye: EtatAcces = { statut: "ok", retour: `${LIEN_OUBLI}?envoye=1` };

  const maintenant = Date.now();
  const precedente = dernieresDemandes.get(email);
  if (precedente && maintenant - precedente < DELAI_MS) return envoye;
  dernieresDemandes.set(email, maintenant);
  if (dernieresDemandes.size > 5000) dernieresDemandes.clear();

  try {
    const { data, error } = await supabaseAdmin().auth.admin.generateLink({ type: "recovery", email });
    // Aucun compte à cette adresse : on le dit, sinon la personne attend un e-mail qui ne
    // viendra jamais. L'inscription signale déjà les adresses connues : rien de plus n'est révélé.
    if (error?.code === "user_not_found") {
      dernieresDemandes.delete(email);
      return erreur(SANS_COMPTE);
    }
    if (error || !data.properties?.hashed_token) throw new Error(error?.message ?? "Lien de réinitialisation absent");

    const lien = `${adresseSite()}${LIEN_NOUVEAU}?jeton=${encodeURIComponent(data.properties.hashed_token)}`;
    const envoi = await envoyerEmail({
      a: email,
      sujet: "Choisir un nouveau mot de passe TROOVANTE",
      texte: [
        "Bonjour,",
        "",
        "Vous avez demandé à changer le mot de passe de votre compte TROOVANTE.",
        "Pour en choisir un nouveau, ouvrez ce lien (valable une heure) :",
        "",
        lien,
        "",
        "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail : votre mot de passe actuel reste valable.",
        "",
        "L’équipe TROOVANTE",
      ].join("\n"),
      html: gabaritEmail(
        ["Bonjour,", "Vous avez demandé à changer le mot de passe de votre compte TROOVANTE."],
        { libelle: "Choisir un nouveau mot de passe", lien },
        [
          "Ce lien est valable une heure.",
          "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail : votre mot de passe actuel reste valable.",
          "L’équipe TROOVANTE",
        ],
      ),
    });
    if (!envoi.ok) {
      console.error("E-mail de mot de passe oublié non envoyé :", envoi.message);
      dernieresDemandes.delete(email);
      return erreur("L’e-mail n’a pas pu partir. Réessayez dans un instant.");
    }
    return envoye;
  } catch (probleme) {
    console.error("Mot de passe oublié :", probleme);
    dernieresDemandes.delete(email);
    return erreur(PANNE);
  }
}

export async function choisirNouveauMotDePasse(_precedent: EtatAcces, formulaire: FormData): Promise<EtatAcces> {
  if (!urlSupabase || !cleSupabase || !supabaseAdminConfigure) return erreur(PANNE);
  const jeton = String(formulaire.get("jeton") ?? "").trim().slice(0, 200);
  const motDePasse = String(formulaire.get("mot_de_passe") ?? "");
  const confirmation = String(formulaire.get("confirmation") ?? "");

  if (!jeton) return erreur("Ce lien est incomplet. Redemandez un e-mail.");
  if (motDePasse.length < MDP_MIN) return erreur(`Choisissez un mot de passe d’au moins ${MDP_MIN} caractères.`);
  if (motDePasse.length > MDP_MAX) return erreur(`Le mot de passe ne doit pas dépasser ${MDP_MAX} caractères.`);
  if (motDePasse !== confirmation) return erreur("Les deux mots de passe ne sont pas identiques.");

  try {
    // Le jeton n'est utilisé qu'ici, à l'envoi du formulaire : les antivirus qui
    // « visitent » les liens des e-mails ne peuvent donc pas le gâcher.
    // Client éphémère, propre à cette demande : la session obtenue ne sert qu'à prouver le lien.
    const verif = createClient(urlSupabase, cleSupabase, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await verif.auth.verifyOtp({ token_hash: jeton, type: "recovery" });
    if (error || !data.user) {
      return erreur("Ce lien a expiré ou a déjà servi. Redemandez un e-mail depuis « Mot de passe oublié ».");
    }

    const admin = supabaseAdmin();
    const maj = await admin.auth.admin.updateUserById(data.user.id, { password: motDePasse });
    if (maj.error) throw new Error(maj.error.message);

    // Toutes les connexions ouvertes avec l'ancien mot de passe sont fermées.
    if (data.session) {
      const sortie = await admin.auth.admin.signOut(data.session.access_token, "global");
      if (sortie.error) console.error("Déconnexion des anciennes sessions impossible :", sortie.error.message);
    }
    // Un compte de l'espace privé retourne à sa propre page de connexion.
    const email = data.user.email?.toLowerCase() ?? "";
    const estAdmin = ADMINS.includes(email) && data.user.app_metadata?.role !== "acheteur";
    return { statut: "ok", retour: estAdmin ? `${LIEN_CONNEXION}?change=1` : `${LIEN_NOUVEAU}?change=1` };
  } catch (probleme) {
    console.error("Nouveau mot de passe :", probleme);
    return erreur(PANNE);
  }
}
