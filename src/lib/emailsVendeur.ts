import "server-only";

import { adresseSite, envoyerEmail, gabaritEmail } from "@/lib/email";
import { LIEN_CONNEXION_VENDEUR } from "@/lib/liensVendeur";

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

/** « Votre espace professionnel est ouvert », quand TROOVANTE valide l'inscription. */
export function emailCompteValide(a: string, boutique: string): Promise<Resultat> {
  const lien = `${adresseSite()}${LIEN_CONNEXION_VENDEUR}`;
  const intro = `Bonne nouvelle : votre inscription est validée. L’espace professionnel de « ${boutique} » est ouvert et vous pouvez y déposer vos objets.`;
  const acces = `Connectez-vous avec l’adresse ${a} et le mot de passe choisi à l’inscription.`;
  const oubli = "Mot de passe oublié ? Un lien sur la page de connexion permet d’en choisir un nouveau.";
  const signature = "L’équipe TROOVANTE";
  return envoyerEmail({
    a,
    sujet: "Votre espace professionnel TROOVANTE est ouvert",
    texte: `Bonjour,\n\n${intro}\n\n${acces}\n\nSe connecter : ${lien}\n\n${oubli}\n\n${signature}\n`,
    html: gabaritEmail(["Bonjour,", intro, acces], { libelle: "Se connecter", lien }, [oubli, signature]),
  });
}

/** Prévient l'ancienne adresse que la connexion se fait désormais avec une autre. */
export function emailAdresseChangee(ancienne: string, nouvelle: string): Promise<Resultat> {
  const corps = `L’adresse de connexion de votre espace professionnel TROOVANTE a été remplacée par ${nouvelle}. Votre mot de passe n’a pas changé.`;
  const alerte = "Si vous n’êtes pas à l’origine de ce changement, écrivez-nous sans attendre.";
  return envoyerEmail({
    a: ancienne,
    sujet: "Votre adresse de connexion TROOVANTE a changé",
    texte: `Bonjour,\n\n${corps}\n\n${alerte}\n`,
    html: gabaritEmail(["Bonjour,", corps, alerte]),
  });
}
