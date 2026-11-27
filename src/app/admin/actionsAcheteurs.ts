"use server";

import { revalidatePath } from "next/cache";
import { exigerAdmin } from "@/lib/auth";
import { lireAcheteur, nomComplet } from "@/lib/acheteurs";
import { genererCode } from "@/lib/codeAcces";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { EtatFormulaire } from "./actionsVendeurs";

/**
 * Gestion des acheteurs depuis l'espace privé. Chaque action vérifie d'abord
 * que la personne connectée est administratrice.
 */

export type ReponseMotDePasse = { ok: true; motDePasse: string; email: string } | { ok: false; message: string };

const erreur = (message: string) => ({ statut: "erreur" as const, message });

/**
 * Mot de passe oublié : TROOVANTE crée un mot de passe provisoire, à
 * transmettre à l'acheteur (en attendant l'envoi automatique d'e-mails).
 * Il n'est affiché qu'une fois.
 */
export async function motDePasseProvisoire(acheteurId: string): Promise<ReponseMotDePasse> {
  await exigerAdmin();
  const acheteur = await lireAcheteur(acheteurId);
  if (!acheteur?.userId) return { ok: false, message: "Ce compte acheteur est introuvable." };

  const motDePasse = genererCode();
  const { error } = await supabaseAdmin().auth.admin.updateUserById(acheteur.userId, { password: motDePasse });
  if (error) return { ok: false, message: `Changement impossible : ${error.message}` };
  return { ok: true, motDePasse, email: acheteur.email };
}

export async function changerActivationAcheteur(_precedent: EtatFormulaire, formulaire: FormData): Promise<EtatFormulaire> {
  await exigerAdmin();
  const acheteur = await lireAcheteur(String(formulaire.get("id") ?? ""));
  if (!acheteur) return erreur("Ce compte acheteur est introuvable.");

  const actif = !acheteur.actif;
  const { error } = await supabaseAdmin().from("acheteurs").update({ actif }).eq("id", acheteur.id);
  if (error) return erreur(`Enregistrement impossible : ${error.message}`);

  revalidatePath(`/admin/acheteurs/${acheteur.id}`);
  revalidatePath("/admin/acheteurs");
  return {
    statut: "ok",
    message: actif
      ? `${nomComplet(acheteur)} peut de nouveau se connecter.`
      : `${nomComplet(acheteur)} ne peut plus se connecter ni écrire aux vendeurs.`,
  };
}
