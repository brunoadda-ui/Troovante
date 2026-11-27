"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import { ecrireFavoris } from "@/lib/favoris";
import type { EtatCompte } from "./actions";
import s from "./compte.module.css";

type Props = {
  action: (precedent: EtatCompte, formulaire: FormData) => Promise<EtatCompte>;
  bouton: string;
  boutonEnCours?: string;
  variante?: "primary" | "secondary";
  /** Question posée avant l'envoi ; l'envoi est annulé si on répond non. */
  confirmation?: string;
  /** Vider les champs après une réussite (mots de passe). */
  viderSiOk?: boolean;
  /** Après une réussite, aller sur cette page (rechargement complet). */
  ensuite?: string;
  /** Après une réussite, retirer les favoris de ce navigateur (suppression du compte). */
  oublierFavoris?: boolean;
  children: ReactNode;
};

const INITIAL: EtatCompte = { statut: "initial" };

/** Un formulaire de « Mon compte », avec son message de réussite ou d'erreur. */
export default function FormulaireCompte({
  action,
  bouton,
  boutonEnCours = "Enregistrement…",
  variante = "primary",
  confirmation,
  viderSiOk = false,
  ensuite,
  oublierFavoris = false,
  children,
}: Props) {
  const [etat, setEtat] = useState<EtatCompte>(INITIAL);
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
        if (resultat.statut === "ok") {
          if (viderSiOk) formulaire.reset();
          if (oublierFavoris) ecrireFavoris([]);
          if (ensuite) window.location.assign(ensuite);
        }
      } catch {
        setEtat({ statut: "erreur", message: "Le serveur n’a pas répondu. Rechargez la page et réessayez." });
      }
    });
  };

  return (
    <form onSubmit={envoyer} className={s.formulaire}>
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
