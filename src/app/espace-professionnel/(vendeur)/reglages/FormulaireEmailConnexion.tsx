"use client";

import { useState, useTransition, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import { estRedirection } from "@/lib/redirection";
import { modifierEmailConnexion, type EtatCoordonnees } from "../../actionsReglages";
import s from "./reglages.module.css";

const INITIAL: EtatCoordonnees = { statut: "initial" };

/** Adresse avec laquelle le vendeur se connecte ; son mot de passe actuel est demandé pour la changer. */
export default function FormulaireEmailConnexion({ email }: { email: string }) {
  const [etat, setEtat] = useState<EtatCoordonnees>(INITIAL);
  const [enCours, demarrer] = useTransition();

  const enregistrer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const formulaire = evenement.currentTarget;
    const donnees = new FormData(formulaire);
    demarrer(async () => {
      try {
        const reponse = await modifierEmailConnexion(INITIAL, donnees);
        setEtat(reponse);
        if (reponse.statut === "ok") formulaire.reset();
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setEtat({ statut: "erreur", message: "Le serveur n’a pas répondu. Rechargez la page et réessayez." });
      }
    });
  };

  return (
    <form onSubmit={enregistrer} className={s.formulaire}>
      <h3 className={s.petitTitre}>E-mail de connexion</h3>
      <p className={s.aide}>
        Vous vous connectez avec <strong>{email}</strong> et y recevez les e-mails de TROOVANTE. Cette adresse n’est pas
        affichée sur le site.
      </p>
      <label className={f.field}>
        Nouvelle adresse de connexion
        <input name="email" type="email" required maxLength={160} autoComplete="email" />
      </label>
      <label className={f.field}>
        Mot de passe actuel
        <input name="secret" type="password" required maxLength={72} autoComplete="current-password" />
        <span className={f.hint}>Ou votre code d’accès. Il ne change pas.</span>
      </label>
      {etat.statut === "erreur" && (
        <p className={f.error} role="alert">
          {etat.message}
        </p>
      )}
      {etat.statut === "ok" && (
        <p className={s.confirmation} role="status">
          {etat.message}
        </p>
      )}
      <div>
        <Button type="submit" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Changer l’adresse de connexion"}
        </Button>
      </div>
    </form>
  );
}
