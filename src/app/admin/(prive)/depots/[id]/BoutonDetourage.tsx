"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Button from "@/components/ui/Button";
import { relancerDetourage } from "../../../actions";
import s from "../../../admin.module.css";

type Props = {
  depotId: string;
  /** Vrai si la photo détourée existe déjà : le bouton propose alors de la refaire. */
  dejaFait: boolean;
};

/** Lance le détourage de la photo 1 sur fond blanc (une dizaine de secondes). */
export default function BoutonDetourage({ depotId, dejaFait }: Props) {
  const [enCours, demarrer] = useTransition();
  const [echec, setEchec] = useState<string>();
  const router = useRouter();

  return (
    <div className={s.relance}>
      <Button
        type="button"
        variant="secondary"
        disabled={enCours}
        onClick={() =>
          demarrer(async () => {
            setEchec(await relancerDetourage(depotId));
            router.refresh();
          })
        }
      >
        {enCours ? "Détourage en cours…" : dejaFait ? "Refaire le détourage" : "Détourer la photo 1"}
      </Button>
      {!dejaFait && !enCours && !echec && (
        <p className={s.muted}>Pas encore de photo détourée : elle se fait d’office à la réception du dépôt.</p>
      )}
      {echec && <p className={s.muted}>{echec}</p>}
    </div>
  );
}
