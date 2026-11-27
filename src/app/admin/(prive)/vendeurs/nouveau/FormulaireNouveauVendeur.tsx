"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import { creerVendeur, type EtatCreation } from "../../../actionsVendeurs";
import s from "../../../admin.module.css";
import { estRedirection } from "../../depots/[id]/FichePublication";
import CodeAffiche from "../CodeAffiche";

const INITIAL: EtatCreation = { statut: "initial" };

/** Création d'un vendeur ; une fois créé, son code d'accès s'affiche à la place du formulaire. */
export default function FormulaireNouveauVendeur({ children }: { children: ReactNode }) {
  const [etat, setEtat] = useState<EtatCreation>(INITIAL);
  const [enCours, demarrer] = useTransition();

  // Envoi « à la main » : en cas de refus, la saisie reste en place.
  const creer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    demarrer(async () => {
      try {
        setEtat(await creerVendeur(INITIAL, donnees));
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setEtat({ statut: "erreur", message: "Le serveur n’a pas répondu. Rechargez la page et réessayez." });
      }
    });
  };

  if (etat.statut === "cree") {
    return (
      <div className={s.column}>
        <CodeAffiche email={etat.email} code={etat.code} />
        <div className={s.actions}>
          <Button href={`/admin/vendeurs/${etat.id}`}>Voir la fiche du vendeur</Button>
          <Button href="/admin/vendeurs" variant="secondary">
            Tous les vendeurs
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={creer} className={s.form}>
      <label className={f.field}>
        E-mail
        <span className={f.hint}>Celui avec lequel le vendeur se connectera. Il ne pourra plus être changé.</span>
        <input type="email" name="email" required maxLength={160} />
      </label>
      {children}
      <label className={`${f.field} ${s.champCourt}`}>
        Tickets offerts
        <span className={f.hint}>Un ticket par objet publié. Inutile pour un compte de test.</span>
        <input type="text" inputMode="numeric" name="tickets" maxLength={4} defaultValue="0" />
      </label>
      {etat.statut === "erreur" && (
        <p className={f.error} role="alert">
          {etat.message}
        </p>
      )}
      <div className={s.actions}>
        <Button type="submit" size="lg" disabled={enCours}>
          {enCours ? "Création…" : "Créer le vendeur et son code d’accès"}
        </Button>
      </div>
    </form>
  );
}
