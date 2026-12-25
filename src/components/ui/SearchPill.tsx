"use client";

import { useRef } from "react";
import { Mic, Search } from "lucide-react";
import { useDictee } from "@/lib/dictee";
import s from "./ui.module.css";

type Props = {
  placeholder: string;
  /** Texte déjà recherché, à réafficher dans le champ. */
  valeur?: string;
  className?: string;
  /** Affiche sous le champ comment débloquer le micro (page de recherche ; la barre n'a pas la place). */
  avecAide?: boolean;
};

/**
 * Champ de recherche : il s'élargit et prend un contour fin quand on clique
 * dedans. La touche Entrée ouvre la page de résultats. Le micro permet de dicter :
 * les mots s'écrivent en direct, puis la recherche part toute seule.
 */
export default function SearchPill({ placeholder, valeur, className, avecAide = false }: Props) {
  const champ = useRef<HTMLInputElement>(null);
  const { disponible, ecoute, message, aide, demarrer, terminer, annuler } = useDictee({
    surTexte: (texte) => {
      if (champ.current) champ.current.value = texte;
    },
    surFin: () => champ.current?.form?.requestSubmit(),
  });

  const surMicro = () => {
    if (ecoute) return terminer();
    if (champ.current) {
      champ.current.value = "";
      champ.current.focus();
    }
    demarrer();
  };

  return (
    <form action="/recherche" role="search" className={s.searchForm}>
      <label className={[s.search, className].filter(Boolean).join(" ")} data-ecoute={ecoute}>
        <Search size={20} strokeWidth={1.5} aria-hidden="true" />
        <span className="visually-hidden">Rechercher</span>
        <input
          ref={champ}
          type="search"
          name="q"
          defaultValue={valeur}
          placeholder={message || placeholder}
          className={s.searchInput}
          autoComplete="off"
          enterKeyHint="search"
          // Taper au clavier, ou Échap, abandonne la dictée en cours.
          onInput={annuler}
          onKeyDown={(e) => {
            if (e.key === "Escape") annuler();
          }}
        />
        {disponible && (
          <button
            type="button"
            className={s.micro}
            aria-label={ecoute ? "Terminer la dictée" : "Dicter la recherche"}
            aria-pressed={ecoute}
            title={ecoute ? "Terminer la dictée" : "Dicter la recherche"}
            // Le champ garde le curseur : sans cela, celui de la barre se replierait au clic.
            onMouseDown={(e) => e.preventDefault()}
            onClick={surMicro}
          >
            <Mic size={18} strokeWidth={1.5} aria-hidden="true" />
          </button>
        )}
      </label>
      <span className="visually-hidden" role="status">
        {message}
      </span>
      {avecAide && aide && (
        <p className={s.aideMicro} role="status">
          {aide}
        </p>
      )}
    </form>
  );
}
