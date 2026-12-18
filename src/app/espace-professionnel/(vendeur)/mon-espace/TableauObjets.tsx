"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import s from "./tableau.module.css";

/** Minuscules sans accents, pour que « lampe » trouve « Lampe » et « epoque » trouve « Époque ». */
const normaliser = (texte: string) =>
  texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .trim();

/** Une ligne du tableau : un objet en ligne, retiré, vendu, ou un dépôt pas encore publié. */
export type LigneObjet = {
  cle: string;
  titre: string;
  photo?: string;
  statut: string;
  /** Pastille foncée (objet en ligne) ; les autres statuts restent discrets. */
  actif?: boolean;
  /** Déjà mis en forme : « 12 nov. 2026 ». */
  date?: string;
  /** Ce que la date désigne : « En ligne depuis le », « Déposé le »… */
  dateLibelle?: string;
  /** Prix déjà mis en forme. */
  prix: string;
  /** Page de gestion de l'objet ; absente pour un dépôt pas encore publié. */
  href?: string;
  note?: string;
};

type Props = { lignes: LigneObjet[]; legende?: string };

/**
 * La liste des objets du vendeur, en tableau : photo et nom, statut, date,
 * prix, puis le lien pour gérer l'objet. Sur téléphone, le tableau défile
 * de côté plutôt que de cacher des colonnes.
 */
export default function TableauObjets({ lignes: toutes, legende = "Vos objets" }: Props) {
  const [recherche, setRecherche] = useState("");
  const cherche = normaliser(recherche);
  const lignes = cherche ? toutes.filter((ligne) => normaliser(ligne.titre).includes(cherche)) : toutes;

  return (
    <>
    <div className={s.recherche} role="search">
      <Search size={18} strokeWidth={1.5} aria-hidden="true" className={s.rechercheIcone} />
      <input
        type="search"
        value={recherche}
        onChange={(e) => setRecherche(e.target.value)}
        placeholder="Rechercher un objet…"
        aria-label="Rechercher un objet par son nom"
        className={s.rechercheChamp}
      />
      {recherche && (
        <button type="button" className={s.rechercheEffacer} onClick={() => setRecherche("")} aria-label="Effacer la recherche">
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    </div>
    <div className={s.cadre}>
      <table className={s.tableau}>
        <caption className={s.legende}>{legende}</caption>
        <thead>
          <tr>
            <th scope="col">Objet</th>
            <th scope="col">Statut</th>
            <th scope="col">Date</th>
            <th scope="col" className={s.droite}>
              Prix
            </th>
            <th scope="col" className={s.droite}>
              <span className={s.legende}>Gérer</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lignes.length === 0 && (
            <tr>
              <td colSpan={5} className={s.vide}>
                {toutes.length === 0
                  ? "Vous n’avez encore déposé aucun objet."
                  : `Aucun objet ne correspond à « ${recherche.trim()} ».`}
              </td>
            </tr>
          )}
          {lignes.map((ligne) => (
            <tr key={ligne.cle} className={ligne.href ? s.ligneLien : undefined}>
              <td>
                <div className={s.objet}>
                  <span className={s.vignette}>
                    {ligne.photo && <Image src={ligne.photo} alt="" fill unoptimized sizes="56px" className={s.vignetteImg} />}
                  </span>
                  <span className={s.texte}>
                    {ligne.href ? (
                      <Link href={ligne.href} className={s.nom}>
                        {ligne.titre}
                      </Link>
                    ) : (
                      <span className={s.nom}>{ligne.titre}</span>
                    )}
                    {ligne.note && <span className={s.note}>{ligne.note}</span>}
                  </span>
                </div>
              </td>
              <td>
                <span className={`${s.pastille} ${ligne.actif ? s.pastilleActive : ""}`}>{ligne.statut}</span>
              </td>
              <td className={s.discret}>
                {ligne.date && (
                  <>
                    {ligne.dateLibelle && <span className={s.dateLibelle}>{ligne.dateLibelle}</span>}
                    {ligne.date}
                  </>
                )}
              </td>
              <td className={`${s.droite} ${s.prix}`}>{ligne.prix}</td>
              <td className={s.droite}>
                {ligne.href && (
                  <Link href={ligne.href} className={s.gerer} aria-label={`Gérer « ${ligne.titre} »`} tabIndex={-1}>
                    Gérer
                    <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
