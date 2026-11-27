"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LoaderCircle, Trash2 } from "lucide-react";
import type { StatutDepot } from "@/lib/depots";
import { supprimerDepot } from "../../actions";
import s from "../../admin.module.css";

type Props = {
  depotId: string;
  titre: string;
  statut: StatutDepot;
  /** Petit bouton-icône, pour les lignes de la liste. */
  compact?: boolean;
  /** Page affichée après la suppression ; sans elle, la page actuelle se recharge. */
  ensuite?: string;
};

/** Bouton « Supprimer » d'un dépôt ou d'un objet publié, avec confirmation. */
export default function SupprimerDepot({ depotId, titre, statut, compact = false, ensuite }: Props) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const router = useRouter();

  const publie = statut === "publie";
  const libelle = publie ? "Supprimer l’objet du site" : "Supprimer ce dépôt";

  const supprimer = () => {
    const question = publie
      ? `Supprimer définitivement « ${titre} » ?\n\nL’objet disparaîtra du site et des favoris des acheteurs, avec ses photos. Le ticket déjà décompté au vendeur ne lui est pas rendu.\n\nCette suppression ne peut pas être annulée.`
      : `Supprimer définitivement le dépôt « ${titre} » ?\n\nLe dépôt et ses photos seront effacés, et le ticket réservé redeviendra disponible pour le vendeur.\n\nCette suppression ne peut pas être annulée.`;
    if (!window.confirm(question)) return;

    demarrer(async () => {
      setErreur(null);
      const resultat = await supprimerDepot(depotId);
      if (!resultat.ok) {
        // Dans une ligne de liste, pas la place d'afficher le message : il s'ouvre en fenêtre.
        if (compact) window.alert(resultat.message);
        else setErreur(resultat.message);
        return;
      }
      if (ensuite) router.push(ensuite);
      else router.refresh();
    });
  };

  const icone = enCours ? (
    <LoaderCircle size={16} strokeWidth={1.75} aria-hidden="true" className={s.tourne} />
  ) : (
    <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
  );

  return (
    <div className={compact ? s.supprimerCompact : s.supprimer}>
      <button
        type="button"
        className={compact ? s.supprimerIcone : s.supprimerBouton}
        onClick={supprimer}
        disabled={enCours}
        aria-label={compact ? `${libelle} : ${titre}` : undefined}
        title={compact ? libelle : undefined}
      >
        {icone}
        {!compact && (enCours ? "Suppression…" : libelle)}
      </button>
      {erreur && (
        <p className={s.supprimerErreur} role="alert">
          {erreur}
        </p>
      )}
    </div>
  );
}
