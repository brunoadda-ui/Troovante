"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { ArrowRight, CircleAlert, Loader2 } from "lucide-react";
import type { EtatAcces } from "@/app/compte/actions";
import s from "./acces.module.css";

type Props = {
  action: (precedent: EtatAcces, formulaire: FormData) => Promise<EtatAcces>;
  retour: string;
  bouton: string;
  boutonEnCours: string;
  children: ReactNode;
};

const INITIAL: EtatAcces = { statut: "initial" };

/**
 * Formulaire de la carte de connexion ou d'inscription. Après un refus, la
 * saisie reste en place et le message réapparaît en douceur ; après une
 * réussite, la page est rechargée entièrement, pour que tout le site (l'en-tête
 * en particulier) sache qui est connecté.
 */
export default function FormulaireCarte({ action, retour, bouton, boutonEnCours, children }: Props) {
  const [etat, setEtat] = useState<EtatAcces>(INITIAL);
  const [essai, setEssai] = useState(0);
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
        } else setEssai((n) => n + 1);
      } catch {
        setEtat({ statut: "erreur", message: "Le serveur n’a pas répondu. Réessayez dans un instant." });
        setEssai((n) => n + 1);
      }
    });
  };

  const occupe = enCours || redirection;

  return (
    <form onSubmit={envoyer} className={s.formulaire}>
      <input type="hidden" name="retour" value={retour} />
      {/* Piège à robots : invisible et à laisser vide. */}
      <input type="text" name="site_web" tabIndex={-1} autoComplete="off" className={s.piege} aria-hidden="true" />

      {etat.statut === "erreur" && (
        <div key={essai} role="alert" className={`${s.alerte} ${s.bascule}`}>
          <CircleAlert size={14} aria-hidden="true" className={s.alerteIcone} />
          {etat.message}
        </div>
      )}

      {children}

      <button type="submit" className={s.envoyer} disabled={occupe}>
        {occupe ? (
          <>
            <Loader2 size={18} aria-hidden="true" className={s.tourne} />
            {boutonEnCours}
          </>
        ) : (
          <>
            {bouton}
            <ArrowRight size={18} aria-hidden="true" className={s.fleche} />
          </>
        )}
      </button>
    </form>
  );
}
