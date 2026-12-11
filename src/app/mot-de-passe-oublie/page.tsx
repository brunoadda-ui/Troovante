import type { Metadata } from "next";
import Link from "next/link";
import CarteAcces from "@/components/Acces/CarteAcces";
import FormulaireCarte from "@/components/Acces/FormulaireCarte";
import a from "@/components/Acces/acces.module.css";
import { LIEN_CONNEXION_ACHETEUR } from "@/lib/liensAcheteur";
import { demanderLien } from "./actions";

export const metadata: Metadata = {
  title: "Mot de passe oublié",
  robots: { index: false },
};

type Props = { searchParams: Promise<{ envoye?: string }> };

/** Demande d'un lien pour choisir un nouveau mot de passe (tous les comptes du site). */
export default async function PageOubli({ searchParams }: Props) {
  const envoye = (await searchParams).envoye === "1";
  const retourConnexion = (
    <p className={a.aide}>
      <Link href={LIEN_CONNEXION_ACHETEUR} className={a.annexe}>
        Retour à la connexion
      </Link>
    </p>
  );

  if (envoye) {
    return (
      <CarteAcces titre="Vérifiez vos e-mails" sousTitre="Si un compte TROOVANTE existe à cette adresse, un e-mail vient de partir." pied={retourConnexion}>
        <p className={a.aide}>
          Ouvrez-le et cliquez sur « Choisir un nouveau mot de passe ». Le lien est valable une heure. Pensez à regarder
          dans les courriers indésirables.
        </p>
      </CarteAcces>
    );
  }

  return (
    <CarteAcces
      titre="Mot de passe oublié"
      sousTitre="Indiquez l’adresse de votre compte : nous vous envoyons un lien pour choisir un nouveau mot de passe."
      pied={retourConnexion}
    >
      <FormulaireCarte action={demanderLien} retour="" bouton="Recevoir le lien" boutonEnCours="Envoi…">
        <div className={a.champ}>
          <label htmlFor="oubli-email" className={a.libelle}>
            E-mail
          </label>
          <input
            id="oubli-email"
            type="email"
            name="email"
            required
            maxLength={160}
            autoComplete="username"
            placeholder="vous@exemple.fr"
            className={a.saisie}
          />
        </div>
      </FormulaireCarte>
    </CarteAcces>
  );
}
