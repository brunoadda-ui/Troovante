import { Ticket } from "lucide-react";
import s from "./compteur-tickets.module.css";

type Props = {
  /** Nombre de tickets encore disponibles. */
  disponibles: number;
  /** Compte de test : tickets illimités. */
  illimite?: boolean;
};

/** Petit compteur discret du solde de tickets du vendeur. */
export default function CompteurTickets({ disponibles, illimite = false }: Props) {
  const vide = !illimite && disponibles <= 0;
  const libelle = illimite
    ? "Tickets illimités"
    : `${disponibles} ticket${disponibles > 1 ? "s" : ""} disponible${disponibles > 1 ? "s" : ""}`;

  return (
    <div className={`${s.compteur} ${vide ? s.vide : ""}`} role="status" aria-label={libelle} title={libelle}>
      <Ticket size={15} strokeWidth={1.5} aria-hidden="true" className={s.icone} />
      <span className={s.nombre} aria-hidden="true">
        {illimite ? "∞" : disponibles}
      </span>
      <span className={s.unite} aria-hidden="true">
        {illimite ? "tickets" : `ticket${disponibles > 1 ? "s" : ""}`}
      </span>
    </div>
  );
}
