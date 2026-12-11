import type { Metadata } from "next";
import Link from "next/link";
import CarteAcces from "@/components/Acces/CarteAcces";
import ChampSecret from "@/components/Acces/ChampSecret";
import FormulaireCarte from "@/components/Acces/FormulaireCarte";
import a from "@/components/Acces/acces.module.css";
import { LIEN_CONNEXION_ACHETEUR, LIEN_OUBLI } from "@/lib/liensAcheteur";
import { choisirNouveauMotDePasse } from "../mot-de-passe-oublie/actions";

export const metadata: Metadata = {
  title: "Nouveau mot de passe",
  robots: { index: false },
};

type Props = { searchParams: Promise<{ jeton?: string; change?: string }> };

/** Page où mène le lien de l'e-mail « Mot de passe oublié ». */
export default async function PageNouveauMotDePasse({ searchParams }: Props) {
  const { jeton, change } = await searchParams;

  if (change === "1") {
    return (
      <CarteAcces titre="Mot de passe changé" sousTitre="Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.">
        <Link href={LIEN_CONNEXION_ACHETEUR} className={a.envoyer}>
          Se connecter
        </Link>
      </CarteAcces>
    );
  }

  if (!jeton) {
    return (
      <CarteAcces titre="Lien incomplet" sousTitre="Ce lien ne permet pas de changer de mot de passe.">
        <Link href={LIEN_OUBLI} className={a.envoyer}>
          Redemander un e-mail
        </Link>
      </CarteAcces>
    );
  }

  return (
    <CarteAcces titre="Nouveau mot de passe" sousTitre="Choisissez le mot de passe de votre compte TROOVANTE.">
      <FormulaireCarte
        action={choisirNouveauMotDePasse}
        retour=""
        bouton="Enregistrer"
        boutonEnCours="Enregistrement…"
      >
        <input type="hidden" name="jeton" value={jeton} />
        <ChampSecret name="mot_de_passe" libelle="Nouveau mot de passe" aide="Au moins 8 caractères." autoComplete="new-password" minLength={8} />
        <ChampSecret name="confirmation" libelle="Confirmez-le" autoComplete="new-password" minLength={8} />
      </FormulaireCarte>
    </CarteAcces>
  );
}
