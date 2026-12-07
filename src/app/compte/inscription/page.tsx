import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import CarteAcces from "@/components/Acces/CarteAcces";
import Champ from "@/components/Acces/Champ";
import ChampSecret from "@/components/Acces/ChampSecret";
import FormulaireCarte from "@/components/Acces/FormulaireCarte";
import a from "@/components/Acces/acces.module.css";
import { acheteurConnecte, connexionAcheteurConfiguree } from "@/lib/authAcheteur";
import { LIEN_CONDITIONS, lienConnexion, retourSur } from "@/lib/liensAcheteur";
import { sInscrire } from "../actions";
import ChampsAcheteur from "./ChampsAcheteur";

export const metadata: Metadata = {
  title: "Créer votre compte",
  robots: { index: false },
};

type Props = { searchParams: Promise<{ retour?: string }> };

/** Création d'un compte acheteur, dans la même carte que la connexion. */
export default async function PageInscription({ searchParams }: Props) {
  const retour = retourSur((await searchParams).retour);
  if (await acheteurConnecte()) redirect(retour);

  return (
    <CarteAcces
      large
      titre="Créer mon compte"
      sousTitre="Pour acheter une pièce, écrire à un vendeur et retrouver vos favoris sur tous vos appareils."
      pied={
        <p className={a.ligne}>
          Déjà un compte ? <Link href={lienConnexion(retour)}>Se connecter</Link>
        </p>
      }
    >
      {connexionAcheteurConfiguree ? (
        <FormulaireCarte action={sInscrire} retour={retour} bouton="Créer mon compte" boutonEnCours="Création…">
          <ChampsAcheteur />
          <Champ
            prefixe="acheteur"
            name="email"
            libelle="E-mail"
            type="email"
            autoComplete="email"
            maxLength={160}
            placeholder="vous@exemple.fr"
          />
          <div className={a.deuxColonnes}>
            <ChampSecret
              name="mot_de_passe"
              libelle="Mot de passe"
              aide="8 caractères au moins."
              autoComplete="new-password"
              minLength={8}
            />
            <ChampSecret
              name="mot_de_passe_confirmation"
              libelle="Une seconde fois"
              aide="Pour éviter une faute de frappe."
              autoComplete="new-password"
              minLength={8}
            />
          </div>
          <label className={a.case}>
            <input type="checkbox" name="cgu" required />
            <span>
              J’ai 18 ans ou plus et j’accepte les{" "}
              <Link href={LIEN_CONDITIONS} target="_blank" className={a.lienDiscret}>
                conditions d’utilisation
              </Link>
              .
            </span>
          </label>
          <p className={a.aide}>
            Vos coordonnées servent à gérer votre compte. Elles ne sont transmises qu’au vendeur d’une pièce, et
            seulement quand vous lui écrivez.
          </p>
        </FormulaireCarte>
      ) : (
        <p className={a.aide}>La base de données n’est pas branchée : la création de compte est impossible.</p>
      )}
    </CarteAcces>
  );
}
