import { redirect } from "next/navigation";
import { LIEN_ADHESION } from "@/lib/liensVendeur";

/** L'ancienne adresse de la page publique, gardée pour les liens déjà partagés. */
export default function AncienneAdresseAdhesion() {
  redirect(LIEN_ADHESION);
}
