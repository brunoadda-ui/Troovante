"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import type { StatutObjetVendeur } from "@/lib/espaceVendeur";
import { estRedirection } from "@/lib/redirection";
import { marquerVendu, remettreEnLigne, retirerDeLaVente, type Reponse } from "../../../actionsObjets";
import s from "../../../vendeur.module.css";

type Props = {
  objetId: string;
  statut: StatutObjetVendeur;
  /** Un compte de test remet en ligne sans ticket. */
  illimite: boolean;
  ticketsDisponibles: number;
};

/** Vendu, retirer de la vente, remettre en ligne. */
export default function ActionsStatut({ objetId, statut, illimite, ticketsDisponibles }: Props) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const router = useRouter();

  const lancer = (question: string, action: () => Promise<Reponse>) => {
    if (!window.confirm(question)) return;
    demarrer(async () => {
      setErreur(null);
      try {
        const reponse = await action();
        if (reponse.ok) router.refresh();
        else setErreur(reponse.message);
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setErreur("Le serveur n’a pas répondu. Rechargez la page et réessayez.");
      }
    });
  };

  if (statut === "vendu") {
    return (
      <p className={s.ticketsDetail}>
        Cet objet est vendu : il n’apparaît plus sur le site. Marqué vendu par erreur ? Écrivez-nous, nous le
        remettrons en ligne.
      </p>
    );
  }

  return (
    <div className={s.actionsStatut}>
      {statut === "publie" ? (
        <>
          <Button
            disabled={enCours}
            onClick={() =>
              lancer(
                "Marquer cet objet comme vendu ? Il disparaît du site, et ne pourra plus être modifié.",
                () => marquerVendu(objetId),
              )
            }
          >
            Marquer comme vendu
          </Button>
          <Button
            variant="secondary"
            disabled={enCours}
            onClick={() =>
              lancer(
                illimite
                  ? "Retirer cet objet de la vente ? Il disparaît aussitôt du site."
                  : "Retirer cet objet de la vente ? Il disparaît aussitôt du site, et son ticket est consommé : le remettre en ligne en coûtera un nouveau.",
                () => retirerDeLaVente(objetId),
              )
            }
          >
            Retirer de la vente
          </Button>
        </>
      ) : illimite || ticketsDisponibles > 0 ? (
        <Button
          disabled={enCours}
          onClick={() =>
            lancer(
              illimite ? "Remettre cet objet en ligne ?" : "Remettre cet objet en ligne ? Un ticket sera décompté.",
              () => remettreEnLigne(objetId),
            )
          }
        >
          {illimite ? "Remettre en ligne" : "Remettre en ligne (1 ticket)"}
        </Button>
      ) : (
        <p className={s.ticketsDetail}>
          Pour remettre cet objet en ligne, il vous faut un ticket disponible. Contactez-nous pour en obtenir.
        </p>
      )}
      {erreur && (
        <p className={f.error} role="alert">
          {erreur}
        </p>
      )}
    </div>
  );
}
