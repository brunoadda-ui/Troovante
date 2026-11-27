"use client";

import { useState } from "react";
import f from "@/components/ui/form.module.css";
import s from "./compte.module.css";

type Props = {
  valeurs?: {
    prenom?: string;
    nom?: string;
    telephone?: string;
    professionnel?: boolean;
    societe?: string;
    siret?: string;
  };
};

/** Prénom, nom, téléphone et, pour un professionnel, société et SIRET. */
export default function ChampsIdentite({ valeurs = {} }: Props) {
  const [pro, setPro] = useState(Boolean(valeurs.professionnel));

  return (
    <>
      <div className={s.deuxColonnes}>
        <label className={f.field}>
          Prénom
          <input type="text" name="prenom" required maxLength={80} autoComplete="given-name" defaultValue={valeurs.prenom} />
        </label>
        <label className={f.field}>
          Nom
          <input type="text" name="nom" required maxLength={80} autoComplete="family-name" defaultValue={valeurs.nom} />
        </label>
      </div>
      <label className={f.field}>
        <span>
          Téléphone <span className={f.optional}>(facultatif)</span>
        </span>
        <input type="tel" name="telephone" maxLength={30} autoComplete="tel" defaultValue={valeurs.telephone} />
      </label>

      <label className={f.check}>
        <input type="checkbox" name="professionnel" checked={pro} onChange={(e) => setPro(e.target.checked)} />
        <span>Je suis un professionnel (décorateur, architecte d’intérieur, marchand…)</span>
      </label>
      {pro && (
        <div className={s.pro}>
          <label className={f.field}>
            Nom de la société
            <input type="text" name="societe" required maxLength={160} autoComplete="organization" defaultValue={valeurs.societe} />
          </label>
          <label className={f.field}>
            Numéro SIRET
            <span className={f.hint}>14 chiffres. Le vendeur verra que vous êtes un professionnel.</span>
            <input
              type="text"
              name="siret"
              required
              inputMode="numeric"
              maxLength={20}
              pattern="[0-9 ]{14,20}"
              defaultValue={valeurs.siret}
            />
          </label>
        </div>
      )}
    </>
  );
}
