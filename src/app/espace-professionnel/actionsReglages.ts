"use server";

import { revalidatePath } from "next/cache";
import { vendeurConnecte } from "@/lib/authVendeur";
import { LIEN_REGLAGES_VENDEUR } from "@/lib/liensVendeur";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export type EtatCoordonnees = { statut: "initial" } | { statut: "erreur"; message: string } | { statut: "ok"; message: string };

const champ = (formulaire: FormData, nom: string, longueurMax: number) =>
  String(formulaire.get(nom) ?? "")
    .trim()
    .slice(0, longueurMax);

/**
 * Le vendeur met à jour ses coordonnées de contact. Le nom de la boutique et
 * l'e-mail de connexion ne se changent pas ici : ils passent par TROOVANTE.
 */
export async function modifierCoordonnees(_precedent: EtatCoordonnees, formulaire: FormData): Promise<EtatCoordonnees> {
  const vendeur = await vendeurConnecte();
  if (!vendeur) return { statut: "erreur", message: "Votre session a expiré. Rechargez la page et reconnectez-vous." };

  const nom = champ(formulaire, "nom", 120);
  const telephone = champ(formulaire, "telephone", 40);
  const ville = champ(formulaire, "ville", 120);
  if (!nom) return { statut: "erreur", message: "Indiquez votre nom." };
  if (!/\d{6,}/.test(telephone.replace(/[\s.\-+()]/g, ""))) {
    return { statut: "erreur", message: "Indiquez un numéro de téléphone valide." };
  }

  const { error } = await supabaseAdmin()
    .from("vendeurs")
    .update({ nom, telephone, ville: ville || null })
    .eq("id", vendeur.id);
  if (error) return { statut: "erreur", message: `Enregistrement impossible : ${error.message}` };

  revalidatePath(LIEN_REGLAGES_VENDEUR);
  return { statut: "ok", message: "Vos coordonnées sont enregistrées." };
}
