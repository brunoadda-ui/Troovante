"use client";

import type { ReactNode } from "react";
import type { EtatAcces } from "@/app/compte/actions";
import FormulaireCarte from "@/components/Acces/FormulaireCarte";
import { STOCKAGE_JUSTIFICATIFS, estCleJustificatif } from "@/lib/justificatifs";
import { supabase } from "@/lib/supabase";
import { inscrireVendeur, preparerJustificatif } from "../../connexion/actions";

const erreur = (message: string): EtatAcces => ({ statut: "erreur", message });

/**
 * Envoi de la demande d'adhésion : le justificatif (facultatif) part d'abord,
 * du navigateur directement vers le stockage privé, puis le reste du
 * formulaire (sans le fichier) est enregistré par le serveur.
 */
async function envoyer(precedent: EtatAcces, donnees: FormData): Promise<EtatAcces> {
  const champFichier = donnees.get("justificatif");
  const fichier = champFichier instanceof File && champFichier.size > 0 ? champFichier : undefined;
  const type = String(donnees.get("justificatif_type") ?? "");
  donnees.delete("justificatif");
  donnees.delete("dossier");

  if (fichier && !estCleJustificatif(type)) return erreur("Choisissez le type de document du justificatif.");
  if (!fichier && type) return erreur("Joignez le fichier du justificatif, ou laissez le type de document vide.");

  if (fichier && estCleJustificatif(type)) {
    const preparation = await preparerJustificatif({ cle: type, type: fichier.type, taille: fichier.size });
    if (!preparation.ok) return erreur(preparation.message);
    const { error } = await supabase()
      .storage.from(STOCKAGE_JUSTIFICATIFS)
      .uploadToSignedUrl(preparation.chemin, preparation.jeton, fichier, { contentType: fichier.type });
    if (error) return erreur("Le justificatif n’a pas pu être envoyé. Vérifiez votre connexion et réessayez.");
    donnees.set("dossier", preparation.dossier);
  }

  return inscrireVendeur(precedent, donnees);
}

export default function FormulaireInscription({ retour, children }: { retour: string; children: ReactNode }) {
  return (
    <FormulaireCarte action={envoyer} retour={retour} bouton="Envoyer ma demande" boutonEnCours="Envoi en cours…">
      {children}
    </FormulaireCarte>
  );
}
