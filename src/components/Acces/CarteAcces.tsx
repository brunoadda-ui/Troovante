import type { CSSProperties, ReactNode } from "react";
import s from "./acces.module.css";

/**
 * Carte des pages de connexion et d'inscription, d'après le modèle « Login 01 »
 * de Hirael (MIT, Mohammad Shehadeh), refait dans le style du site : carte au
 * filet fin avec une ombre décalée, apparition en douceur.
 */

/** Décalage d'apparition des éléments, l'un après l'autre. */
export const decale = (rang: number, pas = 60): CSSProperties => ({ animationDelay: `${rang * pas}ms` });

type Props = {
  /** Sans titre (page de connexion), l'en-tête ne montre que le logo. */
  titre?: string;
  sousTitre?: string;
  /** Titre lu par les lecteurs d'écran quand aucun titre n'est affiché. */
  titreCache?: string;
  children: ReactNode;
  /** Sous le formulaire : liens vers l'inscription, l'adhésion… */
  pied?: ReactNode;
  /** Carte plus large (formulaire d'inscription). */
  large?: boolean;
  /** Titre en Inter, comme le reste du formulaire, au lieu de la police à empattements. */
  titreInter?: boolean;
};

export default function CarteAcces({ titre, sousTitre, titreCache, children, pied, large = false, titreInter = false }: Props) {
  return (
    <section className={s.scene}>
      <div className={`${s.cadre} ${large ? s.cadreLarge : ""}`}>
        <div className={`${s.carte} ${s.entree}`}>
          <header className={s.entete}>
            {/* Logo en deux couches, comme dans l'en-tête : lettres à la couleur du texte
                (claires en mode sombre) et anneaux en couleur. */}
            <span aria-hidden="true" className={`${s.marque} ${s.entree}`} />
            {!titre && titreCache && <h1 className={s.masque}>{titreCache}</h1>}
            {titre && (
              <h1 className={`${s.titre} ${titreInter ? s.titreInter : ""} ${s.entree}`} style={decale(1)}>
                {titre}
              </h1>
            )}
            {sousTitre && (
              <p className={`${s.sousTitre} ${s.entree}`} style={decale(2)}>
                {sousTitre}
              </p>
            )}
          </header>
          <div className={`${s.corps} ${s.entree}`} style={decale(3)}>
            {children}
          </div>
          {pied && (
            <footer className={`${s.pied} ${s.entree}`} style={decale(4)}>
              {pied}
            </footer>
          )}
        </div>
      </div>
    </section>
  );
}
