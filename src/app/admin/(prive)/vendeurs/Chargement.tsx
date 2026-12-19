import { LoaderCircle } from "lucide-react";
import s from "../../admin.module.css";

/** Affiché dès le clic, pendant que la page lit la base. */
export default function Chargement({ texte }: { texte: string }) {
  return (
    <div className={`container ${s.page}`}>
      <p className={s.chargement} role="status">
        <LoaderCircle size={20} strokeWidth={1.75} aria-hidden="true" className={s.tourne} />
        {texte}
      </p>
    </div>
  );
}
