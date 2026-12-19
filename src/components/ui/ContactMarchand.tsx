import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { lienInstagram, texteSite } from "@/lib/liensPublics";
import type { Marchand } from "@/lib/types";
import s from "./ContactMarchand.module.css";

/** Logo d'Instagram, au trait comme les autres pictogrammes (lucide ne le fournit plus). */
function LogoInstagram() {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </svg>
  );
}

/**
 * Coordonnées publiques d'une boutique, une par ligne : adresse (à défaut la ville),
 * téléphone, e-mail, site internet et Instagram. Seul ce que le vendeur a saisi
 * (à l'inscription ou dans ses réglages) apparaît.
 */
export default function ContactMarchand({ marchand }: { marchand: Marchand }) {
  const adresse = marchand.adresse || marchand.ville;
  const { telephone, email, siteInternet, instagram } = marchand;
  if (!adresse && !telephone && !email && !siteInternet && !instagram) return null;
  return (
    <span className={s.contact}>
      {adresse && (
        <span className={s.ligne}>
          <MapPin size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>{adresse}</span>
        </span>
      )}
      {telephone && (
        <a href={`tel:${telephone.replace(/[^\d+]/g, "")}`} className={s.ligne}>
          <Phone size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>{telephone}</span>
        </a>
      )}
      {email && (
        <a href={`mailto:${email}`} className={s.ligne}>
          <Mail size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>{email}</span>
        </a>
      )}
      {siteInternet && (
        <a href={siteInternet} target="_blank" rel="noopener nofollow" className={s.ligne}>
          <Globe size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>{texteSite(siteInternet)}</span>
        </a>
      )}
      {instagram && (
        <a href={lienInstagram(instagram)} target="_blank" rel="noopener nofollow" aria-label={`Instagram : @${instagram}`} className={s.ligne}>
          <LogoInstagram />
          <span>@{instagram}</span>
        </a>
      )}
    </span>
  );
}
