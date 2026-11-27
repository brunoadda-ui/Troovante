"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import type { EtatAcces } from "./actions";
import s from "./compte.module.css";

type Props = {
  action: (precedent: EtatAcces, formulaire: FormData) => Promise<EtatAcces>;
  retour: string;
  bouton: string;
  boutonEnCours: string;
  children: ReactNode;
};

const INITIAL: EtatAcces = { statut: "initial" };

/**
 * Formulaire de connexion ou d'inscription. Envoi « à la main » : après un
 * refus, la saisie reste en place. Après une réussite, la page est rechargée
 * entièrement, pour que tout le site sache que l'acheteur est connecté.
 */
export default function FormulaireAcces({ action, retour, bouton, boutonEnCours, children }: Props) {
  const [etat, setEtat] = useState<EtatAcces>(INITIAL);
  const [enCours, demarrer] = useTransition();
  const [redirection, setRedirection] = useState(false);

  const envoyer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    demarrer(async () => {
      try {
        const resultat = await action(INITIAL, donnees);
        setEtat(resultat);
        if (resultat.statut === "ok") {
          setRedirection(true);
          window.location.assign(resultat.retour);
        }
      } catch {
        setEtat({ statut: "erreur", message: "Le serveur n’a pas répondu. Réessayez dans un instant." });
      }
    });
  };

  const occupe = enCours || redirection;

  return (
    <form onSubmit={envoyer} className={s.formulaire}>
      <input type="hidden" name="retour" value={retour} />
      {/* Piège à robots : invisible et à laisser vide. */}
      <input type="text" name="site_web" tabIndex={-1} autoComplete="off" className={f.trap} aria-hidden="true" />
      {children}
      {etat.statut === "erreur" && (
        <p className={f.error} role="alert">
          {etat.message}
        </p>
      )}
      <Button type="submit" size="lg" full disabled={occupe}>
        {occupe ? boutonEnCours : bouton}
      </Button>
    </form>
  );
}
