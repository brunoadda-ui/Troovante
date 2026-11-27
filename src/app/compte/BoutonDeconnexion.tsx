"use client";

import { useState } from "react";
import { deconnecter } from "@/lib/compteClient";
import s from "./compte.module.css";

export default function BoutonDeconnexion() {
  const [enCours, setEnCours] = useState(false);
  return (
    <button
      type="button"
      className={s.boutonTexte}
      disabled={enCours}
      onClick={() => {
        setEnCours(true);
        void deconnecter();
      }}
    >
      {enCours ? "Déconnexion…" : "Se déconnecter"}
    </button>
  );
}
