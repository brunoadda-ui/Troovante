import "server-only";

import { adresseSite, envoyerEmail, gabaritEmail } from "@/lib/email";

/**
 * E-mails envoyés au vendeur quand TROOVANTE publie ou refuse son dépôt.
 * Un échec d'envoi ne bloque jamais la publication ni le refus : il est
 * seulement signalé dans l'espace privé.
 */

type Resultat = { ok: true } | { ok: false; message: string };

/** « Votre objet est en ligne », avec le lien vers sa fiche. */
export function emailObjetPublie(a: string, nomObjet: string, slug: string): Promise<Resultat> {
  const lien = `${adresseSite()}/objets/${slug}`;
  const intro = `Votre objet « ${nomObjet} » a été vérifié et il est maintenant en ligne.`;
  return envoyerEmail({
    a,
    sujet: `Votre objet « ${nomObjet} » est en ligne sur Troovante`,
    texte: `Bonjour,\n\n${intro}\n\nVoir la fiche : ${lien}\n`,
    html: gabaritEmail(["Bonjour,", intro], { libelle: "Voir la fiche", lien }),
  });
}

/** « Votre objet n'a pas été retenu ». La note interne n'est jamais envoyée. */
export function emailObjetRefuse(a: string, nomObjet: string): Promise<Resultat> {
  const corps = `Après vérification, votre objet « ${nomObjet} » n’a pas été retenu pour une publication sur Troovante. Aucun ticket n’a été décompté.`;
  return envoyerEmail({
    a,
    sujet: `Votre objet « ${nomObjet} » n’a pas été retenu`,
    texte: `Bonjour,\n\n${corps}\n`,
    html: gabaritEmail(["Bonjour,", corps]),
  });
}
