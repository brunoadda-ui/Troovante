import "server-only";

import { ADMINS } from "@/lib/auth";
import { adresseSite, envoyerEmail, gabaritEmail } from "@/lib/email";
import { formatPrix } from "@/lib/format";

/**
 * E-mails envoyés à l'équipe TROOVANTE (les adresses du réglage ADMIN_EMAILS).
 * Un échec d'envoi ne bloque jamais le dépôt du vendeur : il est seulement noté
 * dans le journal du serveur.
 */

type NouveauDepot = {
  depotId: string;
  titre: string;
  vendeur: string;
  prix: number;
  nombrePhotos: number;
  /** Le vendeur a coché « Mise en situation de l'objet ». */
  situationDemandee: boolean;
};

/** « Nouvel objet déposé », avec le lien vers le dépôt dans l'espace privé. */
export async function alerterNouveauDepot({ depotId, titre, vendeur, prix, nombrePhotos, situationDemandee }: NouveauDepot): Promise<void> {
  if (ADMINS.length === 0) return;
  const lien = `${adresseSite()}/admin/depots/${depotId}`;
  const intro = `${vendeur} vient de déposer « ${titre} » (prix souhaité : ${formatPrix(prix)}, ${nombrePhotos} photo${nombrePhotos > 1 ? "s" : ""}).`;
  const situation = situationDemandee
    ? "Le vendeur demande une mise en situation de l’objet."
    : "Le vendeur n’a pas demandé de mise en situation.";
  const suite = "Le dépôt attend votre vérification dans l’espace privé.";
  for (const a of ADMINS) {
    const envoi = await envoyerEmail({
      a,
      sujet: `Nouveau dépôt : « ${titre} »`,
      texte: `${intro}\n\n${situation}\n\n${suite}\n\nVoir le dépôt : ${lien}\n`,
      html: gabaritEmail([intro, situation, suite], { libelle: "Voir le dépôt", lien }),
    });
    if (!envoi.ok) console.error(`Alerte de nouveau dépôt non envoyée à ${a} :`, envoi.message);
  }
}
