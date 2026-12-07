"use client";

import { useId, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import s from "./acces.module.css";

type Props = {
  name: string;
  libelle: string;
  /** À droite du libellé : « Oublié ? »… */
  lienAnnexe?: ReactNode;
  aide?: string;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  maxLength?: number;
};

/** Mot de passe (ou code d'accès), avec un œil pour l'afficher en clair. */
export default function ChampSecret({ name, libelle, lienAnnexe, aide, autoComplete, minLength, maxLength = 72 }: Props) {
  const [visible, setVisible] = useState(false);
  const id = useId();

  return (
    <div className={s.champ}>
      <div className={s.ligneLibelle}>
        <label htmlFor={id} className={s.libelle}>
          {libelle}
        </label>
        {lienAnnexe}
      </div>
      {aide && (
        <span id={`${id}-aide`} className={s.aide}>
          {aide}
        </span>
      )}
      <div className={s.saisieAvecBouton}>
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          required
          minLength={minLength}
          maxLength={maxLength}
          autoComplete={autoComplete}
          spellCheck={false}
          placeholder="••••••••"
          aria-describedby={aide ? `${id}-aide` : undefined}
          className={s.saisie}
        />
        <button
          type="button"
          className={s.oeil}
          aria-label={visible ? "Masquer" : "Afficher"}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
