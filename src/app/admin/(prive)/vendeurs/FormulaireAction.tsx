"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import type { EtatFormulaire } from "../../actionsVendeurs";
import s from "../../admin.module.css";
import { estRedirection } from "../depots/[id]/FichePublication";

type Props = {
  action: (precedent: EtatFormulaire, formulaire: FormData) => Promise<EtatFormulaire>;
  /** Champs cachés envoyés avec le formulaire (l'identifiant du vendeur…). */
  caches?: Record<string, string>;
  bouton: string;
  boutonEnCours?: string;
  variante?: "primary" | "secondary" | "inverse";
  /** Question posée avant l'envoi ; l'envoi est annulé si on répond non. */
  confirmation?: string;
  /** Vider les champs après une réussite (ajout de tickets). */
  viderSiOk?: boolean;
  children?: ReactNode;
};

const INITIAL: EtatFormulaire = { statut: "initial" };

/**
 * Un formulaire de la fiche d'un vendeur, avec son message de réussite ou
 * d'erreur. Envoi « à la main » : en cas de refus, la saisie reste en place.
 */
export default function FormulaireAction({
  action,
  caches = {},
  bouton,
  boutonEnCours = "Enregistrement…",
  variante = "primary",
  confirmation,
  viderSiOk = false,
  children,
}: Props) {
  const [etat, setEtat] = useState<EtatFormulaire>(INITIAL);
  const [enCours, demarrer] = useTransition();

  const envoyer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    if (confirmation && !window.confirm(confirmation)) return;
    const formulaire = evenement.currentTarget;
    const donnees = new FormData(formulaire);
    demarrer(async () => {
      try {
        const resultat = await action(INITIAL, donnees);
        setEtat(resultat);
        if (resultat.statut === "ok" && viderSiOk) formulaire.reset();
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setEtat({ statut: "erreur", message: "Le serveur n’a pas répondu. Rechargez la page et réessayez." });
      }
    });
  };

  return (
    <form onSubmit={envoyer} className={s.form}>
      {Object.entries(caches).map(([nom, valeur]) => (
        <input key={nom} type="hidden" name={nom} value={valeur} />
      ))}
      {children}
      {etat.statut === "erreur" && (
        <p className={f.error} role="alert">
          {etat.message}
        </p>
      )}
      {etat.statut === "ok" && (
        <p className={s.succes} role="status">
          {etat.message}
        </p>
      )}
      <div>
        <Button type="submit" variant={variante} disabled={enCours}>
          {enCours ? boutonEnCours : bouton}
        </Button>
      </div>
    </form>
  );
}
