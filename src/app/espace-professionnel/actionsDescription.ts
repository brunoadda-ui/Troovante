"use server";

import { vendeurConnecte } from "@/lib/authVendeur";
import { proposerDescription, type InfosObjet, type ResultatDescription } from "@/lib/descriptionIA";

const texte = (valeur: unknown, longueurMax: number) => String(valeur ?? "").trim().slice(0, longueurMax);

/** Propose une description pour l'objet en cours de dépôt. Réservé aux vendeurs connectés. */
export async function proposerDescriptionDepot(infos: InfosObjet): Promise<ResultatDescription> {
  if (!(await vendeurConnecte())) {
    return { ok: false, message: "Votre session a expiré. Rechargez la page et reconnectez-vous." };
  }

  // Une photo réduite pèse moins de 300 Ko ; au-delà, on s'en passe.
  const photo =
    typeof infos.photo === "string" && infos.photo.startsWith("data:image/") && infos.photo.length < 400_000
      ? infos.photo
      : undefined;

  return proposerDescription({
    nom: texte(infos.nom, 160),
    categorie: texte(infos.categorie, 80),
    caracteristiques: (Array.isArray(infos.caracteristiques) ? infos.caracteristiques : [])
      .slice(0, 8)
      .map(([libelle, valeur]) => [texte(libelle, 60), texte(valeur, 120)] as [string, string])
      .filter(([libelle, valeur]) => libelle && valeur),
    origine: texte(infos.origine, 200),
    photo,
  });
}
