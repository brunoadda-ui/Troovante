import Image from "next/image";
import type { CSSProperties, SyntheticEvent } from "react";
import s from "./ui.module.css";

type Props = {
  /** Sans `src`, l'emplacement reste vide et affiche sa légende. */
  src?: string;
  alt: string;
  legende?: string;
  /** Proportions du cadre, par exemple « 4 / 5 ». Omis si le parent impose la hauteur. */
  ratio?: string;
  /** Largeur occupée à l'écran, pour charger la bonne taille d'image. */
  sizes: string;
  priority?: boolean;
  /** Montre toute la photo, sans la rogner : une photo d'un autre format laisse des bandes claires. */
  entiere?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Appelé quand la photo est chargée (pour lire ses proportions). */
  onLoad?: (e: SyntheticEvent<HTMLImageElement>) => void;
};

export default function Photo({ src, alt, legende, ratio, sizes, priority, entiere, className, style, onLoad }: Props) {
  return (
    <div
      className={[s.photo, entiere && s.photoEntiere, className].filter(Boolean).join(" ")}
      style={{ ...(ratio ? { aspectRatio: ratio } : null), ...style }}
    >
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={s.photoImg} onLoad={onLoad} />
      ) : (
        <div className={s.photoCaption} aria-hidden="true">
          {legende}
        </div>
      )}
    </div>
  );
}
