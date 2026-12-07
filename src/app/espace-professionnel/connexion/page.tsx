import { redirect } from "next/navigation";
import { LIEN_MON_ESPACE } from "@/lib/liensVendeur";

/** Ancienne adresse de connexion des vendeurs (liens déjà envoyés) : la connexion est désormais unique. */
export default function AncienneConnexionVendeur() {
  redirect(LIEN_MON_ESPACE);
}
