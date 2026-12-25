import s from "./EtiquetteRubrique.module.css";

/** Titre d'une liste de choix (menu, filtres) : ses lettres colorées le distinguent des choix, qui restent neutres. */
export default function EtiquetteRubrique({ label }: { label: string }) {
  return <span className={s.etiquette}>{label}</span>;
}
