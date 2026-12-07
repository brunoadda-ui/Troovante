"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import { LIEN_ESPACE_VENDEUR } from "@/lib/liensVendeur";
import { estRedirection } from "@/lib/redirection";
import { supprimerDefinitivement } from "../../../actionsObjets";
import s from "../../../vendeur.module.css";

type Props = { objetId: string; nom: string; enLigne: boolean };

/** Suppression définitive : l'objet, ses photos et son dépôt sont effacés, sans retour possible. */
export default function SuppressionObjet({ objetId, nom, enLigne }: Props) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const router = useRouter();

  const supprimer = () => {
    const question =
      `Supprimer définitivement « ${nom} » ?\n\n` +
      "L’objet et toutes ses photos seront effacés. Il ne sera pas possible de revenir en arrière." +
      (enLigne ? "\nIl disparaît aussitôt du site et son ticket n’est pas rendu." : "");
    if (!window.confirm(question)) return;
    demarrer(async () => {
      setErreur(null);
      try {
        const reponse = await supprimerDefinitivement(objetId);
        if (reponse.ok) {
          router.push(LIEN_ESPACE_VENDEUR);
          router.refresh();
        } else setErreur(reponse.message);
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setErreur("Le serveur n’a pas répondu. Rechargez la page et réessayez.");
      }
    });
  };

  return (
    <div className={s.actionsStatut}>
      <p className={s.ticketsDetail}>
        Pour le cacher seulement, préférez « Retirer de la vente » : vous pourrez le remettre en ligne. La suppression
        efface l’objet et ses photos pour de bon.
      </p>
      <Button variant="secondary" disabled={enCours} onClick={supprimer}>
        {enCours ? "Suppression…" : "Supprimer définitivement"}
      </Button>
      {erreur && (
        <p className={f.error} role="alert">
          {erreur}
        </p>
      )}
    </div>
  );
}
