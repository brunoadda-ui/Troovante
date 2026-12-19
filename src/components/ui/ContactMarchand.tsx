import { Mail, MapPin, Phone } from "lucide-react";
import type { Marchand } from "@/lib/types";
import s from "./ContactMarchand.module.css";

/**
 * Coordonnées publiques d'une boutique, une par ligne : adresse (à défaut la ville),
 * téléphone et e-mail. Seul ce que le vendeur a saisi dans ses réglages apparaît.
 */
export default function ContactMarchand({ marchand }: { marchand: Marchand }) {
  const adresse = marchand.adresse || marchand.ville;
  const { telephone, email } = marchand;
  if (!adresse && !telephone && !email) return null;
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
    </span>
  );
}
