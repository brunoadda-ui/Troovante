"use client";

import { useState, useTransition, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import { seConnecterVendeur, type EtatConnexion } from "../actions";
import s from "../vendeur.module.css";

const INITIAL: EtatConnexion = { statut: "initial" };

/** Les redirections de Next.js voyagent comme des erreurs marquées « NEXT_REDIRECT ». */
const estRedirection = (probleme: unknown) =>
  typeof probleme === "object" &&
  probleme !== null &&
  "digest" in probleme &&
  String((probleme as { digest: unknown }).digest).startsWith("NEXT_REDIRECT");

export default function ConnexionVendeur() {
  const [etat, setEtat] = useState<EtatConnexion>(INITIAL);
  const [enCours, demarrer] = useTransition();

  // Envoi « à la main » : après un code erroné, l'e-mail saisi reste en place.
  const connecter = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    demarrer(async () => {
      try {
        // En cas de réussite, l'action renvoie vers l'espace vendeur.
        setEtat(await seConnecterVendeur(INITIAL, donnees));
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setEtat({ statut: "erreur", message: "Le serveur n’a pas répondu. Réessayez dans un instant." });
      }
    });
  };

  return (
    <form onSubmit={connecter} className={s.loginForm}>
      <label className={f.field}>
        E-mail
        <input type="email" name="email" required maxLength={160} autoComplete="username" />
      </label>
      <label className={f.field}>
        Code d’accès
        <span className={f.hint}>Le code reçu de TROOVANTE, de la forme TRV-XXXX-XXXX.</span>
        <input
          type="password"
          name="code"
          required
          maxLength={40}
          autoComplete="current-password"
          spellCheck={false}
          className={s.code}
        />
      </label>
      {etat.statut === "erreur" && (
        <p className={f.error} role="alert">
          {etat.message}
        </p>
      )}
      <Button type="submit" size="lg" full disabled={enCours}>
        {enCours ? "Connexion…" : "Entrer dans mon espace"}
      </Button>
    </form>
  );
}
