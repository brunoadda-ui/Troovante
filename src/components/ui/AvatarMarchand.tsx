import Image from "next/image";
import s from "./avatar-marchand.module.css";

type Props = {
  nom: string;
  photo?: string;
  /** Diamètre en pixels. */
  taille?: number;
  className?: string;
};

/** Deux initiales au plus : « Galerie Sainte-Anne » → « GS », « Pastourelle » → « P ». */
function initiales(nom: string): string {
  return nom
    .split(/[\s\-–']+/)
    .filter((mot) => /^\p{L}/u.test(mot))
    .slice(0, 2)
    .map((mot) => mot.charAt(0).toLocaleUpperCase("fr-FR"))
    .join("");
}

/** Rond de profil d'une boutique : sa photo, ou ses initiales tant qu'elle n'en a pas. */
export default function AvatarMarchand({ nom, photo, taille = 48, className }: Props) {
  return (
    <span
      className={[s.avatar, className].filter(Boolean).join(" ")}
      style={{ width: taille, height: taille, fontSize: Math.round(taille * 0.36) }}
      aria-hidden="true"
    >
      {photo ? <Image src={photo} alt="" fill sizes={`${taille * 2}px`} className={s.image} /> : initiales(nom)}
    </span>
  );
}
