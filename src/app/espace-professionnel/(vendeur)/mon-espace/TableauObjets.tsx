"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, ChevronRight, Search, Trash2, X } from "lucide-react";
import { compter } from "@/lib/format";
import { deplacerDansOrdre, type Deplacement } from "@/lib/ordreBoutique";
import { estRedirection } from "@/lib/redirection";
import { ordonnerObjets, supprimerDefinitivement, supprimerDepotEnAttente } from "../../actionsObjets";
import s from "./tableau.module.css";

/** Minuscules sans accents, pour que « lampe » trouve « Lampe » et « epoque » trouve « Époque ». */
const normaliser = (texte: string) =>
  texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .trim();

const DEPLACEMENTS = [
  { sens: "debut", label: "En premier", Icone: ArrowUpToLine },
  { sens: "monter", label: "Monter", Icone: ArrowUp },
  { sens: "descendre", label: "Descendre", Icone: ArrowDown },
  { sens: "fin", label: "En dernier", Icone: ArrowDownToLine },
] as const;

const PANNE = "Le serveur n’a pas répondu. Rechargez la page et réessayez.";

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
  /** Dépôt en attente de validation : le vendeur peut encore le supprimer. */
  enAttente?: boolean;
  note?: string;
};

type Props = { lignes: LigneObjet[]; legende?: string };

/**
 * La liste des objets du vendeur, en tableau : photo et nom, statut, date,
 * prix, puis le lien pour gérer l'objet. Les objets cochés se suppriment
 * ensemble ou changent de place dans la boutique (objets en ligne seulement). Sur téléphone et tablette,
 * chaque ligne devient une carte entièrement cliquable (voir tableau.module.css).
 */
export default function TableauObjets({ lignes: toutes, legende = "Vos objets" }: Props) {
  const [recherche, setRecherche] = useState("");
  const [coches, setCoches] = useState<ReadonlySet<string>>(new Set());
  // Ordre choisi à l'instant, affiché sans attendre la réponse du serveur.
  const [ordre, setOrdre] = useState<string[] | null>(null);
  const [progression, setProgression] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [suppression, demarrerSuppression] = useTransition();
  const [rangement, demarrerRangement] = useTransition();
  const router = useRouter();

  // Les objets en ligne se suivent dans le tableau : on les remplace par les mêmes, dans l'ordre choisi.
  const rang = new Map(ordre?.map((cle, i) => [cle, i + 1]));
  const enLigne = toutes.filter((ligne) => ligne.actif).sort((a, b) => (rang.get(a.cle) ?? 0) - (rang.get(b.cle) ?? 0));
  let suivant = 0;
  const rangees = toutes.map((ligne) => (ligne.actif ? enLigne[suivant++] : ligne));

  const cherche = normaliser(recherche);
  const lignes = cherche ? rangees.filter((ligne) => normaliser(ligne.titre).includes(cherche)) : rangees;

  // Se cochent : les objets publiés (avec leur page de gestion) et les dépôts en attente, qui peuvent être supprimés.
  // Un dépôt refusé reste tel quel.
  const cochable = (ligne: LigneObjet) => Boolean(ligne.href || ligne.enAttente);
  const cochables = lignes.filter(cochable);
  const choisies = rangees.filter((ligne) => cochable(ligne) && coches.has(ligne.cle));
  const toutCoche = cochables.length > 0 && cochables.every((ligne) => coches.has(ligne.cle));
  const cocher = (cles: string[], oui: boolean) =>
    setCoches((avant) => {
      const apres = new Set(avant);
      for (const cle of cles) {
        if (oui) apres.add(cle);
        else apres.delete(cle);
      }
      return apres;
    });

  const cles = enLigne.map((ligne) => ligne.cle);
  const deplacer = (sens: Deplacement) => deplacerDansOrdre(cles, coches, sens);
  const sansEffet = (sens: Deplacement) => deplacer(sens).every((cle, i) => cle === cles[i]);

  const ranger = (sens: Deplacement) => {
    const nouveau = deplacer(sens);
    setOrdre(nouveau);
    setErreur(null);
    demarrerRangement(async () => {
      try {
        const reponse = await ordonnerObjets(nouveau);
        if (reponse.ok) return;
        setOrdre(null);
        setErreur(reponse.message);
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setOrdre(null);
        setErreur(PANNE);
      }
    });
  };

  const supprimer = () => {
    const noms = choisies.slice(0, 10).map((ligne) => `• ${ligne.titre}`);
    if (choisies.length > 10) noms.push(`… et ${choisies.length - 10} de plus`);
    const depots = choisies.filter((ligne) => ligne.enAttente).length;
    const consequence =
      depots === choisies.length
        ? "Le dépôt et ses photos seront effacés avant leur validation par TROOVANTE."
        : depots > 0
          ? "Les fiches, les dépôts en attente et toutes leurs photos seront effacés."
          : "Les fiches et toutes leurs photos seront effacées du site.";
    const question =
      `Supprimer définitivement ${compter(choisies.length, "objet", "objets")} ?\n\n${noms.join("\n")}\n\n` +
      `${consequence} Il ne sera pas possible de revenir en arrière.`;
    if (!window.confirm(question)) return;
    demarrerSuppression(async () => {
      setErreur(null);
      try {
        for (const [i, ligne] of choisies.entries()) {
          setProgression(`Suppression ${i + 1} sur ${choisies.length}…`);
          const reponse = ligne.enAttente
            ? await supprimerDepotEnAttente(ligne.cle)
            : await supprimerDefinitivement(ligne.cle);
          if (!reponse.ok) {
            setErreur(`« ${ligne.titre} » n’a pas été supprimé. ${reponse.message}`);
            break;
          }
          cocher([ligne.cle], false);
        }
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setErreur(PANNE);
      } finally {
        setProgression(null);
      }
      router.refresh();
    });
  };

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
    {toutes.some(cochable) && (
      <div className={s.barre} role="group" aria-label="Actions sur les objets cochés">
        <p className={s.barreTexte} aria-live="polite">
          {progression ??
            (choisies.length > 0
              ? compter(choisies.length, "objet coché", "objets cochés")
              : toutes.some((ligne) => ligne.href)
                ? "Cochez un ou plusieurs objets pour les supprimer ou changer leur place dans votre boutique."
                : "Cochez un dépôt en attente pour le supprimer avant sa validation.")}
          {rangement && !progression && " · Enregistrement…"}
        </p>
        {choisies.length > 0 && (
          <div className={s.barreActions}>
            {/* Seuls les objets en ligne changent de place : rien à ranger pour un dépôt en attente. */}
            {choisies.some((ligne) => ligne.actif) &&
              DEPLACEMENTS.map(({ sens, label, Icone }) => (
              <button
                key={sens}
                type="button"
                className={s.action}
                disabled={suppression || sansEffet(sens)}
                onClick={() => ranger(sens)}
              >
                <Icone size={16} strokeWidth={1.5} aria-hidden="true" />
                {label}
              </button>
            ))}
            <button type="button" className={`${s.action} ${s.actionSupprimer}`} disabled={suppression || rangement} onClick={supprimer}>
              <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
              Supprimer
            </button>
          </div>
        )}
      </div>
    )}
    {erreur && (
      <p className={s.erreur} role="alert">
        {erreur}
      </p>
    )}
    <div className={s.cadre}>
      <table className={s.tableau}>
        <caption className={s.legende}>{legende}</caption>
        <thead>
          <tr>
            <th scope="col" className={s.colonneCase}>
              <label className={s.zoneCase}>
                <input
                  type="checkbox"
                  className={s.case}
                  checked={toutCoche}
                  disabled={cochables.length === 0 || suppression}
                  onChange={(e) => cocher(cochables.map((ligne) => ligne.cle), e.target.checked)}
                  aria-label="Tout cocher"
                />
                <span className={s.toutCocher} aria-hidden="true">
                  Tout cocher
                </span>
              </label>
            </th>
            <th scope="col">Objet</th>
            <th scope="col">Statut</th>
            <th scope="col">Date</th>
            <th scope="col" className={s.droite}>
              Prix
            </th>
            <th scope="col" className={`${s.droite} ${s.colonneGerer}`}>
              <span className={s.legende}>Gérer</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lignes.length === 0 && (
            <tr>
              <td colSpan={6} className={s.vide}>
                {toutes.length === 0
                  ? "Vous n’avez encore déposé aucun objet."
                  : `Aucun objet ne correspond à « ${recherche.trim()} ».`}
              </td>
            </tr>
          )}
          {lignes.map((ligne) => (
            <tr key={ligne.cle} className={ligne.href ? s.ligneLien : undefined}>
              <td className={s.colonneCase}>
                {cochable(ligne) && (
                  <label className={s.zoneCase}>
                    <input
                      type="checkbox"
                      className={s.case}
                      checked={coches.has(ligne.cle)}
                      disabled={suppression}
                      onChange={(e) => cocher([ligne.cle], e.target.checked)}
                      aria-label={`Cocher « ${ligne.titre} »`}
                    />
                  </label>
                )}
              </td>
              <td className={s.colonneObjet}>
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
              <td className={s.colonneStatut}>
                <span className={`${s.pastille} ${ligne.actif ? s.pastilleActive : ""}`}>{ligne.statut}</span>
              </td>
              <td className={`${s.discret} ${s.colonneDate}`}>
                {ligne.date && (
                  <>
                    {ligne.dateLibelle && <span className={s.dateLibelle}>{ligne.dateLibelle}</span>}
                    {ligne.date}
                  </>
                )}
              </td>
              <td className={`${s.droite} ${s.prix} ${s.colonnePrix}`}>{ligne.prix}</td>
              <td className={`${s.droite} ${s.colonneGerer}`}>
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
