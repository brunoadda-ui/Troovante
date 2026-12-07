import type { Metadata } from "next";
import Link from "next/link";
import CarteAcces from "@/components/Acces/CarteAcces";
import a from "@/components/Acces/acces.module.css";
import { LIEN_CONNEXION_VENDEUR } from "@/lib/liensVendeur";

export const metadata: Metadata = {
  title: "Demande d’adhésion envoyée",
  robots: { index: false },
};

/** Après l'inscription d'un professionnel : son compte attend la validation de TROOVANTE. */
export default function PageInscriptionEnvoyee() {
  return (
    <CarteAcces
      titre="Merci, votre demande est envoyée"
      sousTitre="Nous vérifions les informations de votre entreprise."
      pied={
        <p className={a.ligne}>
          <Link href="/">Retour à l’accueil</Link>
        </p>
      }
    >
      <p className={a.aide}>
        Votre compte sera ouvert dès la validation. Vous pourrez alors vous{" "}
        <Link href={LIEN_CONNEXION_VENDEUR}>connecter</Link> avec votre e-mail et le mot de passe choisi, et déposer
        votre premier objet : un ticket vous est offert.
      </p>
    </CarteAcces>
  );
}
