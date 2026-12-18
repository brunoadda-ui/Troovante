import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import s from "./tableau.module.css";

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
export default function TableauObjets({ lignes, legende = "Vos objets" }: Props) {
  return (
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
                Vous n’avez encore déposé aucun objet.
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
  );
}
