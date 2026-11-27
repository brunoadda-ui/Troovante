import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import f from "@/components/ui/form.module.css";
import { acheteurConnecte, connexionAcheteurConfiguree } from "@/lib/authAcheteur";
import { LIEN_CONDITIONS, lienConnexion, retourSur } from "@/lib/liensAcheteur";
import { sInscrire } from "../actions";
import ChampsIdentite from "../ChampsIdentite";
import FormulaireAcces from "../FormulaireAcces";
import s from "../compte.module.css";

export const metadata: Metadata = {
  title: "Créer votre compte",
  robots: { index: false },
};

type Props = { searchParams: Promise<{ retour?: string }> };

export default async function PageInscription({ searchParams }: Props) {
  const retour = retourSur((await searchParams).retour);
  if (await acheteurConnecte()) redirect(retour);

  return (
    <div className={`container ${s.page}`}>
      <div className={s.acces}>
        <h1 className={s.title}>Créer mon compte</h1>
        <p className={s.lead}>
          Un compte est nécessaire pour acheter une pièce ou poser une question à un vendeur. Il garde aussi vos favoris
          sur tous vos appareils.
        </p>
        {connexionAcheteurConfiguree ? (
          <FormulaireAcces action={sInscrire} retour={retour} bouton="Créer mon compte" boutonEnCours="Création…">
            <ChampsIdentite />
            <label className={f.field}>
              E-mail
              <input type="email" name="email" required maxLength={160} autoComplete="email" />
            </label>
            <label className={f.field}>
              Mot de passe
              <span className={f.hint}>8 caractères au moins.</span>
              <input type="password" name="mot_de_passe" required minLength={8} maxLength={72} autoComplete="new-password" />
            </label>
            <label className={f.field}>
              Mot de passe, une seconde fois
              <input
                type="password"
                name="mot_de_passe_confirmation"
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
            <label className={f.check}>
              <input type="checkbox" name="cgu" required />
              <span>
                J’ai 18 ans ou plus et j’accepte les{" "}
                <Link href={LIEN_CONDITIONS} target="_blank" className={s.lien}>
                  conditions d’utilisation
                </Link>
                .
              </span>
            </label>
          </FormulaireAcces>
        ) : (
          <p className={s.lead}>La base de données n’est pas branchée : la création de compte est impossible.</p>
        )}
        <p className={s.muted}>
          Vos coordonnées servent à gérer votre compte. Elles ne sont transmises qu’au vendeur d’une pièce, et seulement
          quand vous lui écrivez.
        </p>
        <hr className={s.separateur} />
        <p className={s.lead}>
          Déjà un compte ?{" "}
          <Link href={lienConnexion(retour)} className={s.lien}>
            Se connecter
          </Link>
        </p>
      </div>
    </div>
  );
}
