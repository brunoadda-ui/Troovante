import "server-only";
import { ADMINS } from "./auth";
import { supabaseAdmin } from "./supabaseAdmin";
import type { Vendeur } from "./vendeurs";

/**
 * Changement de l'adresse avec laquelle un vendeur se connecte, depuis l'espace
 * privé ou depuis son propre espace. L'appelant contrôle d'abord les droits.
 */

type Resultat = { ok: true; email: string } | { ok: false; message: string };

const refus = (message: string): Resultat => ({ ok: false, message });
const estAdmin = (email: string) => ADMINS.includes(email.toLowerCase());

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
 * L'adresse est notée à deux endroits, qui doivent rester identiques : le compte de connexion
 * (Supabase Auth) et la fiche du vendeur, où partent les e-mails du site. Son mot de passe,
 * sa boutique, ses objets et ses tickets ne changent pas.
 */
export async function changerEmailConnexion(vendeur: Vendeur, saisie: string): Promise<Resultat> {
  const email = saisie.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return refus("Cette adresse e-mail ne semble pas valide.");
  if (email === vendeur.email.toLowerCase()) return refus("C’est déjà l’adresse de connexion de ce compte.");
  if (estAdmin(email) || estAdmin(vendeur.email)) {
    return refus("Une adresse de l’espace privé ne peut pas être modifiée ni attribuée à un vendeur ici.");
  }

  const base = supabaseAdmin();
  const deja = await base.from("vendeurs").select("id").eq("email", email).maybeSingle();
  if (deja.error) return refus(`Lecture des vendeurs impossible : ${deja.error.message}`);
  if (deja.data) return refus("Un autre vendeur utilise déjà cette adresse e-mail.");

  // Supabase refuse aussi une adresse déjà prise, mais par une erreur 500 sans motif : on vérifie avant.
  try {
    if (await adressePrise(email)) {
      return refus("Cette adresse a déjà un compte TROOVANTE (peut-être un compte acheteur). Choisissez-en une autre.");
    }
  } catch (probleme) {
    return refus(probleme instanceof Error ? probleme.message : String(probleme));
  }

  // Sans compte de connexion (supprimé dans Supabase), seule la fiche change : « Nouveau code » le recréera.
  if (vendeur.userId) {
    const compte = await base.auth.admin.updateUserById(vendeur.userId, { email, email_confirm: true });
    if (compte.error) return refus(`Changement de l’adresse impossible : ${compte.error.message}`);
  }

  const maj = await base.from("vendeurs").update({ email }).eq("id", vendeur.id);
  if (maj.error) {
    if (vendeur.userId) {
      const retour = await base.auth.admin.updateUserById(vendeur.userId, { email: vendeur.email, email_confirm: true });
      if (retour.error) {
        console.error("Retour à l'ancienne adresse de connexion impossible :", retour.error.message);
        return refus(`La connexion se fait désormais avec ${email}, mais la fiche du vendeur garde l’ancienne adresse : ${maj.error.message}`);
      }
    }
    return refus(`Enregistrement impossible, l’adresse n’a pas changé : ${maj.error.message}`);
  }
  return { ok: true, email };
}
