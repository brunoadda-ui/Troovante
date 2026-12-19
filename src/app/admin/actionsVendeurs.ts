"use server";

import { revalidatePath } from "next/cache";
import { ADMINS, exigerAdmin } from "@/lib/auth";
import { genererCode } from "@/lib/codeAcces";
import { PROFILS } from "@/lib/depot";
import { lireEntier } from "@/lib/filtres";
import { slugifier } from "@/lib/slug";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { bougerTickets, lireVendeur, nomPublic } from "@/lib/vendeurs";

/**
 * Gestion des vendeurs depuis l'espace privé : création, code d'accès,
 * tickets, coordonnées, activation. Chaque action vérifie d'abord que la
 * personne connectée est administratrice.
 */

export type EtatFormulaire =
  | { statut: "initial" }
  | { statut: "erreur"; message: string }
  | { statut: "ok"; message: string };

export type EtatCreation = EtatFormulaire | { statut: "cree"; id: string; email: string; code: string };

export type ReponseCode = { ok: true; code: string; email: string } | { ok: false; message: string };

const erreur = (message: string) => ({ statut: "erreur" as const, message });
const ok = (message: string) => ({ statut: "ok" as const, message });

const champ = (formulaire: FormData, nom: string, longueurMax: number) =>
  String(formulaire.get(nom) ?? "")
    .trim()
    .replace(/\r\n/g, "\n")
    .slice(0, longueurMax);

/** Coordonnées saisies dans le formulaire d'un vendeur, contrôlées. */
function lireCoordonnees(formulaire: FormData) {
  const profil = champ(formulaire, "profil", 20);
  const nom = champ(formulaire, "nom", 120);
  const societe = champ(formulaire, "societe", 160);
  const telephone = champ(formulaire, "telephone", 30);
  const ville = champ(formulaire, "ville", 120);
  const note = champ(formulaire, "note", 2000);
  const compteTest = formulaire.get("compte_test") === "on";

  if (!PROFILS.some((p) => p.valeur === profil)) return { message: "Précisez s’il s’agit d’un marchand ou d’un créateur." };
  if (!nom) return { message: "Indiquez le nom du vendeur." };
  const chiffres = telephone.replace(/\D/g, "").length;
  if (chiffres < 9 || chiffres > 15) return { message: "Ce numéro de téléphone ne semble pas valide." };

  return {
    valeurs: {
      profil,
      nom,
      societe: societe || null,
      telephone,
      ville: ville || null,
      note_interne: note || null,
      compte_test: compteTest,
    },
  };
}

/** Un compte Supabase de l'espace privé ne doit jamais devenir un compte vendeur : son mot de passe changerait. */
const estAdmin = (email: string) => ADMINS.includes(email.toLowerCase());

/** Les objets d'un vendeur désactivé ou de test sont masqués du public. */
async function appliquerMasque(marchandId: string | undefined, actif: boolean, compteTest: boolean) {
  if (!marchandId) return;
  const { error } = await supabaseAdmin()
    .from("marchands")
    .update({ masque: !actif || compteTest })
    .eq("id", marchandId);
  if (error) throw new Error(`Mise à jour du marchand impossible : ${error.message}`);
}

// ---------------------------------------------------------------------------
// Création
// ---------------------------------------------------------------------------

export async function creerVendeur(_precedent: EtatCreation, formulaire: FormData): Promise<EtatCreation> {
  await exigerAdmin();
  try {
    return await creerSansControle(formulaire);
  } catch (probleme) {
    console.error("Création d'un vendeur impossible :", probleme);
    return erreur(`Création impossible : ${probleme instanceof Error ? probleme.message : String(probleme)}`);
  }
}

async function creerSansControle(formulaire: FormData): Promise<EtatCreation> {
  const lecture = lireCoordonnees(formulaire);
  if (!lecture.valeurs) return erreur(lecture.message);
  const v = lecture.valeurs;

  const email = champ(formulaire, "email", 160).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return erreur("Cette adresse e-mail ne semble pas valide.");
  if (estAdmin(email)) {
    return erreur(
      "Cette adresse sert déjà à l’espace privé. Pour un compte de test, ajoutez « +test » avant le @ (par exemple prenom+test@gmail.com) : les e-mails arrivent dans la même boîte.",
    );
  }
  const ticketsSaisis = champ(formulaire, "tickets", 6);
  const tickets = ticketsSaisis ? lireEntier(ticketsSaisis) : 0;
  if (tickets === undefined || tickets < 0 || tickets > 1000) return erreur("Le nombre de tickets doit être compris entre 0 et 1000.");

  const base = supabaseAdmin();

  const deja = await base.from("vendeurs").select("id").eq("email", email).maybeSingle();
  if (deja.error) return erreur(`Lecture des vendeurs impossible : ${deja.error.message}`);
  if (deja.data) return erreur("Un vendeur existe déjà avec cette adresse e-mail.");

  // Nom public : un marchand déjà connu sous ce nom est repris, s'il n'appartient pas à un autre vendeur.
  // Un compte de test a toujours le sien : reprendre un marchand existant masquerait ses objets déjà en ligne.
  const affiche = v.societe ?? v.nom;
  const racine = slugifier(affiche);
  if (!racine) return erreur("Le nom public doit contenir au moins une lettre ou un chiffre.");
  let slug = v.compte_test ? `${racine}-test` : racine;
  if (v.compte_test) {
    const { data: pris, error: erreurSlug } = await base.from("marchands").select("slug").like("slug", `${slug}%`);
    if (erreurSlug) return erreur(`Lecture des marchands impossible : ${erreurSlug.message}`);
    const dejaPris = new Set((pris ?? []).map((ligne) => ligne.slug as string));
    for (let numero = 2; dejaPris.has(slug); numero++) slug = `${racine}-test-${numero}`;
  }
  const existant = v.compte_test
    ? { data: null, error: null }
    : await base.from("marchands").select("id").eq("slug", slug).maybeSingle();
  if (existant.error) return erreur(`Lecture des marchands impossible : ${existant.error.message}`);
  let marchandId = existant.data?.id as string | undefined;
  if (marchandId) {
    const pris = await base.from("vendeurs").select("id").eq("marchand_id", marchandId).maybeSingle();
    if (pris.error) return erreur(`Lecture des vendeurs impossible : ${pris.error.message}`);
    if (pris.data) return erreur(`Le nom public « ${affiche} » est déjà celui d’un autre vendeur.`);
    const maj = await base.from("marchands").update({ masque: v.compte_test }).eq("id", marchandId);
    if (maj.error) return erreur(`Mise à jour du marchand impossible : ${maj.error.message}`);
  } else {
    const cree = await base
      .from("marchands")
      .insert({ slug, nom: affiche, ville: v.ville, masque: v.compte_test })
      .select("id")
      .single();
    if (cree.error) return erreur(`Création du nom public impossible : ${cree.error.message}`);
    marchandId = cree.data.id as string;
  }

  // Le compte de connexion : le code d'accès en est le mot de passe.
  const code = genererCode();
  const compte = await base.auth.admin.createUser({
    email,
    password: code,
    email_confirm: true,
    app_metadata: { role: "vendeur" },
  });
  if (compte.error || !compte.data.user) {
    const motif = compte.error?.message ?? "motif inconnu";
    return erreur(
      /already|registered|exists/i.test(motif)
        ? "Un compte de connexion existe déjà avec cette adresse dans Supabase (Authentication → Users). Utilisez une autre adresse, ou supprimez d’abord ce compte."
        : `Création du compte de connexion impossible : ${motif}`,
    );
  }
  const userId = compte.data.user.id;

  const insertion = await base
    .from("vendeurs")
    .insert({ ...v, email, user_id: userId, marchand_id: marchandId, tickets: 0, code_cree_le: new Date().toISOString() })
    .select("id")
    .single();
  if (insertion.error) {
    // Pas de compte de connexion sans vendeur.
    await base.auth.admin.deleteUser(userId);
    return erreur(`Enregistrement du vendeur impossible : ${insertion.error.message}`);
  }
  const id = insertion.data.id as string;

  if (tickets > 0 && !v.compte_test) {
    const credit = await bougerTickets(id, tickets, "offert", { note: "Tickets offerts à la création du compte" });
    if (!credit.ok) return erreur(`Le vendeur est créé, mais ses tickets n’ont pas pu être ajoutés : ${credit.message}`);
  }

  revalidatePath("/admin/vendeurs");
  return { statut: "cree", id, email, code };
}

// ---------------------------------------------------------------------------
// Code d'accès
// ---------------------------------------------------------------------------

/** Crée un nouveau code d'accès : l'ancien cesse aussitôt de fonctionner. Le code n'est montré qu'une fois. */
export async function nouveauCode(vendeurId: string): Promise<ReponseCode> {
  await exigerAdmin();
  const vendeur = await lireVendeur(vendeurId);
  if (!vendeur) return { ok: false, message: "Ce vendeur est introuvable." };
  if (estAdmin(vendeur.email)) return { ok: false, message: "Cette adresse sert à l’espace privé : son mot de passe n’est pas modifié ici." };

  const base = supabaseAdmin();
  const code = genererCode();
  let userId = vendeur.userId;

  if (userId) {
    const maj = await base.auth.admin.updateUserById(userId, { password: code });
    if (maj.error) return { ok: false, message: `Changement du code impossible : ${maj.error.message}` };
  } else {
    // Le compte de connexion a été supprimé dans Supabase : on le recrée.
    const compte = await base.auth.admin.createUser({
      email: vendeur.email,
      password: code,
      email_confirm: true,
      app_metadata: { role: "vendeur" },
    });
    if (compte.error || !compte.data.user) {
      return { ok: false, message: `Création du compte de connexion impossible : ${compte.error?.message ?? "motif inconnu"}` };
    }
    userId = compte.data.user.id;
  }

  const suivi = await base
    .from("vendeurs")
    .update({ user_id: userId, code_cree_le: new Date().toISOString() })
    .eq("id", vendeur.id);
  if (suivi.error) return { ok: false, message: `Le code est changé, mais pas noté : ${suivi.error.message}` };

  revalidatePath(`/admin/vendeurs/${vendeur.id}`);
  return { ok: true, code, email: vendeur.email };
}

// ---------------------------------------------------------------------------
// E-mail de connexion
// ---------------------------------------------------------------------------

/** Vrai si un compte de connexion (acheteur, vendeur ou espace privé) porte déjà cette adresse. */
async function adressePrise(email: string): Promise<boolean> {
  const parPage = 1000;
  for (let page = 1; ; page++) {
    const { data, error } = await supabaseAdmin().auth.admin.listUsers({ page, perPage: parPage });
    if (error) throw new Error(`Lecture des comptes impossible : ${error.message}`);
    if (data.users.some((compte) => compte.email?.toLowerCase() === email)) return true;
    if (data.users.length < parPage) return false;
  }
}

/**
 * Change l'adresse avec laquelle le vendeur se connecte. Elle est notée à deux endroits, qui doivent
 * rester identiques : le compte de connexion (Supabase Auth) et la fiche du vendeur, où partent les
 * e-mails du site. Son mot de passe, sa boutique, ses objets et ses tickets ne changent pas.
 */
export async function changerEmail(_precedent: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  await exigerAdmin();
  const vendeur = await lireVendeur(champ(formulaire, "id", 40));
  if (!vendeur) return erreur("Ce vendeur est introuvable.");

  const email = champ(formulaire, "email", 160).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return erreur("Cette adresse e-mail ne semble pas valide.");
  if (email === vendeur.email.toLowerCase()) return erreur("C’est déjà l’adresse de connexion de ce vendeur.");
  if (estAdmin(email) || estAdmin(vendeur.email)) {
    return erreur("Une adresse de l’espace privé ne peut pas être modifiée ni attribuée à un vendeur ici.");
  }

  const base = supabaseAdmin();
  const deja = await base.from("vendeurs").select("id").eq("email", email).maybeSingle();
  if (deja.error) return erreur(`Lecture des vendeurs impossible : ${deja.error.message}`);
  if (deja.data) return erreur("Un autre vendeur utilise déjà cette adresse e-mail.");

  // Supabase refuse aussi une adresse déjà prise, mais par une erreur 500 sans motif : on vérifie avant.
  try {
    if (await adressePrise(email)) {
      return erreur("Cette adresse a déjà un compte TROOVANTE (peut-être un compte acheteur). Choisissez-en une autre.");
    }
  } catch (probleme) {
    return erreur(probleme instanceof Error ? probleme.message : String(probleme));
  }

  // Sans compte de connexion (supprimé dans Supabase), seule la fiche change : « Nouveau code » le recréera.
  if (vendeur.userId) {
    const compte = await base.auth.admin.updateUserById(vendeur.userId, { email, email_confirm: true });
    if (compte.error) return erreur(`Changement de l’adresse impossible : ${compte.error.message}`);
  }

  const maj = await base.from("vendeurs").update({ email }).eq("id", vendeur.id);
  if (maj.error) {
    if (vendeur.userId) {
      const retour = await base.auth.admin.updateUserById(vendeur.userId, { email: vendeur.email, email_confirm: true });
      if (retour.error) {
        console.error("Retour à l'ancienne adresse de connexion impossible :", retour.error.message);
        return erreur(`Le vendeur se connecte désormais avec ${email}, mais sa fiche garde l’ancienne adresse : ${maj.error.message}`);
      }
    }
    return erreur(`Enregistrement impossible, l’adresse n’a pas changé : ${maj.error.message}`);
  }

  revalidatePath(`/admin/vendeurs/${vendeur.id}`);
  revalidatePath("/admin/vendeurs");
  return ok(`Adresse changée : le vendeur se connecte maintenant avec ${email}. Son mot de passe reste le même.`);
}

// ---------------------------------------------------------------------------
// Tickets, coordonnées, activation
// ---------------------------------------------------------------------------

export async function changerTickets(_precedent: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  await exigerAdmin();
  const vendeur = await lireVendeur(champ(formulaire, "id", 40));
  if (!vendeur) return erreur("Ce vendeur est introuvable.");

  const saisie = champ(formulaire, "quantite", 8).replace(/\s/g, "");
  const negatif = saisie.startsWith("-") || saisie.startsWith("−");
  const valeur = lireEntier(saisie.replace(/^[-−+]/, ""));
  if (!valeur || valeur > 1000) return erreur("Indiquez un nombre de tickets entre 1 et 1000 (précédé de « - » pour en retirer).");
  const quantite = negatif ? -valeur : valeur;

  const resultat = await bougerTickets(vendeur.id, quantite, quantite > 0 ? "offert" : "correction", {
    note: champ(formulaire, "note", 300) || undefined,
  });
  if (!resultat.ok) return erreur(resultat.message);

  revalidatePath(`/admin/vendeurs/${vendeur.id}`);
  revalidatePath("/admin/vendeurs");
  return ok(
    `${quantite > 0 ? `${quantite} ajouté${quantite > 1 ? "s" : ""}` : `${-quantite} retiré${quantite < -1 ? "s" : ""}`}. Il reste ${resultat.solde} ticket${resultat.solde > 1 ? "s" : ""}.`,
  );
}

export async function modifierVendeur(_precedent: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  await exigerAdmin();
  const vendeur = await lireVendeur(champ(formulaire, "id", 40));
  if (!vendeur) return erreur("Ce vendeur est introuvable.");

  const lecture = lireCoordonnees(formulaire);
  if (!lecture.valeurs) return erreur(lecture.message);
  const v = lecture.valeurs;

  const base = supabaseAdmin();
  const maj = await base.from("vendeurs").update(v).eq("id", vendeur.id);
  if (maj.error) return erreur(`Enregistrement impossible : ${maj.error.message}`);

  // Le nom public suit la boutique (l'adresse de sa future page ne change pas).
  if (vendeur.marchandId) {
    const marchand = await base
      .from("marchands")
      .update({ nom: v.societe ?? v.nom, ville: v.ville, masque: !vendeur.actif || v.compte_test })
      .eq("id", vendeur.marchandId);
    if (marchand.error) return erreur(`Le vendeur est enregistré, mais pas son nom public : ${marchand.error.message}`);
  }

  revalidatePath(`/admin/vendeurs/${vendeur.id}`);
  revalidatePath("/admin/vendeurs");
  return ok("Modifications enregistrées.");
}

export async function changerActivation(_precedent: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  await exigerAdmin();
  const vendeur = await lireVendeur(champ(formulaire, "id", 40));
  if (!vendeur) return erreur("Ce vendeur est introuvable.");

  const actif = !vendeur.actif;
  const maj = await supabaseAdmin().from("vendeurs").update({ actif }).eq("id", vendeur.id);
  if (maj.error) return erreur(`Enregistrement impossible : ${maj.error.message}`);
  await appliquerMasque(vendeur.marchandId, actif && vendeur.validation !== "refusee", vendeur.compteTest);

  revalidatePath(`/admin/vendeurs/${vendeur.id}`);
  revalidatePath("/admin/vendeurs");
  return ok(
    actif
      ? `${nomPublic(vendeur)} a de nouveau accès à son espace, et ses objets sont visibles.`
      : `${nomPublic(vendeur)} n’a plus accès à son espace, et ses objets sont retirés du site.`,
  );
}

// ---------------------------------------------------------------------------
// Validation d'un compte créé depuis le site (SIREN + justificatif facultatif)
// ---------------------------------------------------------------------------

export async function changerValidation(_precedent: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  await exigerAdmin();
  const vendeur = await lireVendeur(champ(formulaire, "id", 40));
  if (!vendeur) return erreur("Ce vendeur est introuvable.");
  const decision = champ(formulaire, "decision", 20);
  if (decision !== "validee" && decision !== "refusee") return erreur("Décision inconnue.");

  const maj = await supabaseAdmin()
    .from("vendeurs")
    .update({ validation: decision, validation_le: new Date().toISOString() })
    .eq("id", vendeur.id);
  if (maj.error) return erreur(`Enregistrement impossible : ${maj.error.message}`);
  // Un compte refusé n'a rien de visible sur le site.
  await appliquerMasque(vendeur.marchandId, vendeur.actif && decision === "validee", vendeur.compteTest);

  revalidatePath(`/admin/vendeurs/${vendeur.id}`);
  revalidatePath("/admin/vendeurs");
  return ok(
    decision === "validee"
      ? `Compte validé : ${nomPublic(vendeur)} peut maintenant se connecter et déposer ses objets.`
      : `Demande refusée : ${nomPublic(vendeur)} ne peut pas se connecter.`,
  );
}
