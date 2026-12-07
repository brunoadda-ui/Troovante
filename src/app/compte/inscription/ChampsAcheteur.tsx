"use client";

import { useState } from "react";
import Champ from "@/components/Acces/Champ";
import a from "@/components/Acces/acces.module.css";

/** Prénom, nom, téléphone et, pour un professionnel, société et SIRET : version carte d'inscription. */
export default function ChampsAcheteur() {
  const [pro, setPro] = useState(false);

  return (
    <>
      <div className={a.deuxColonnes}>
        <Champ prefixe="acheteur" name="prenom" libelle="Prénom" autoComplete="given-name" maxLength={80} />
        <Champ prefixe="acheteur" name="nom" libelle="Nom" autoComplete="family-name" maxLength={80} />
      </div>
      <Champ
        prefixe="acheteur"
        name="telephone"
        libelle="Téléphone"
        type="tel"
        autoComplete="tel"
        maxLength={30}
        requis={false}
      />

      <label className={a.case}>
        <input type="checkbox" name="professionnel" checked={pro} onChange={(e) => setPro(e.target.checked)} />
        <span>J’achète en tant que professionnel (décorateur, architecte d’intérieur, marchand…)</span>
      </label>
      {pro && (
        <div className={a.deuxColonnes}>
          <Champ prefixe="acheteur" name="societe" libelle="Société" autoComplete="organization" maxLength={160} />
          <Champ
            prefixe="acheteur"
            name="siret"
            libelle="SIRET"
            autoComplete="off"
            maxLength={20}
            inputMode="numeric"
            pattern="[0-9 ]{14,20}"
            placeholder="14 chiffres"
          />
        </div>
      )}
    </>
  );
}
