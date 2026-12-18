"use client";

import { useState, useTransition, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import { EXEMPLAIRES_MAX, TECHNIQUE_MAX, lireCreation } from "@/lib/creation";
import { estRedirection } from "@/lib/redirection";
import { modifierObjet, type EtatModification } from "../../../actionsObjets";
import s from "../../../vendeur.module.css";

type Props = {
  objet: {
    id: string;
    nom: string;
    prix: number;
    origine: string;
    attributs: Record<string, string[]>;
    signature?: string;
    histoire?: string;
    dimensions?: string;
    etat?: string;
  };
  /** Faux pour un objet vendu : la fiche est alors en lecture seule. */
  modifiable: boolean;
};

const INITIAL: EtatModification = { statut: "initial" };

/** La fiche de l'objet, modifiable par le vendeur. Envoi « à la main » : en cas de refus, la saisie reste en place. */
export default function FormulaireObjet({ objet, modifiable }: Props) {
  const [etat, setEtat] = useState<EtatModification>(INITIAL);
  const [enCours, demarrer] = useTransition();
  const creation = lireCreation(objet.attributs);

  const enregistrer = (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    demarrer(async () => {
      try {
        setEtat(await modifierObjet(INITIAL, donnees));
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setEtat({ statut: "erreur", message: "Le serveur n’a pas répondu. Rechargez la page et réessayez." });
      }
    });
  };

  return (
    <form className={s.formulaire} onSubmit={enregistrer}>
      <input type="hidden" name="id" value={objet.id} />
      <fieldset disabled={!modifiable || enCours} className={s.champs}>
        <label className={f.field}>
          Nom de l’objet
          <input type="text" name="nom" required maxLength={160} defaultValue={objet.nom} />
        </label>
        <div className={s.deuxColonnes}>
          <label className={f.field}>
            Prix affiché (€)
            <input type="text" inputMode="numeric" name="prix" required maxLength={12} defaultValue={objet.prix} />
          </label>
          <label className={f.field}>
            {creation ? "Année de création" : "Époque et origine"}
            <input type="text" name="origine" required maxLength={200} defaultValue={objet.origine} />
          </label>
        </div>
        <label className={f.field}>
          <span>
            Signature ou estampille <span className={f.optional}>(facultatif)</span>
          </span>
          <input type="text" name="signature" maxLength={200} defaultValue={objet.signature} />
        </label>
        {creation && (
          <div className={s.deuxColonnes}>
            <label className={f.field}>
              Matières et technique
              <input type="text" name="technique" required maxLength={TECHNIQUE_MAX} defaultValue={creation.technique} />
            </label>
            <label className={f.field}>
              Pièce unique ou en série
              <input
                type="text"
                name="exemplaires"
                required
                maxLength={EXEMPLAIRES_MAX}
                defaultValue={creation.exemplaires}
              />
            </label>
          </div>
        )}
        <label className={f.field}>
          Description
          <span className={f.hint}>Une ligne vide sépare deux paragraphes.</span>
          <textarea name="histoire" rows={7} maxLength={4000} defaultValue={objet.histoire} />
        </label>
        <label className={f.field}>
          Dimensions et poids
          <input type="text" name="dimensions" maxLength={400} defaultValue={objet.dimensions} />
        </label>
        <label className={f.field}>
          État
          <textarea name="etat" rows={3} maxLength={2000} defaultValue={objet.etat} />
        </label>
      </fieldset>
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
      {modifiable && (
        <div>
          <Button type="submit" size="lg" disabled={enCours}>
            {enCours ? "Enregistrement…" : "Enregistrer les modifications"}
          </Button>
        </div>
      )}
    </form>
  );
}
