import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import f from "@/components/ui/form.module.css";
import { site } from "@/data/site";
import { acheteurConnecte, connexionAcheteurConfiguree } from "@/lib/authAcheteur";
import { lienInscription, retourSur } from "@/lib/liensAcheteur";
import { seConnecterAcheteur } from "../actions";
import FormulaireAcces from "../FormulaireAcces";
import s from "../compte.module.css";

export const metadata: Metadata = {
  title: "Connexion à votre compte",
  robots: { index: false },
};

type Props = { searchParams: Promise<{ retour?: string }> };

export default async function PageConnexion({ searchParams }: Props) {
  const retour = retourSur((await searchParams).retour);
  if (await acheteurConnecte()) redirect(retour);

  return (
    <div className={`container ${s.page}`}>
      <div className={s.acces}>
        <h1 className={s.title}>Connexion</h1>
        <p className={s.lead}>Connectez-vous pour acheter une pièce, écrire à un vendeur et retrouver vos favoris.</p>
        {connexionAcheteurConfiguree ? (
          <FormulaireAcces action={seConnecterAcheteur} retour={retour} bouton="Se connecter" boutonEnCours="Connexion…">
            <label className={f.field}>
              E-mail
              <input type="email" name="email" required maxLength={160} autoComplete="username" />
            </label>
            <label className={f.field}>
              Mot de passe
              <input type="password" name="mot_de_passe" required maxLength={72} autoComplete="current-password" />
            </label>
          </FormulaireAcces>
        ) : (
          <p className={s.lead}>La base de données n’est pas branchée : la connexion est impossible.</p>
        )}
        <p className={s.muted}>
          Mot de passe oublié ? Écrivez-nous à <a href={`mailto:${site.email}`}>{site.email}</a> : nous vous en donnerons
          un nouveau.
        </p>
        <hr className={s.separateur} />
        <p className={s.lead}>
          Pas encore de compte ?{" "}
          <Link href={lienInscription(retour)} className={s.lien}>
            Créer mon compte
          </Link>
        </p>
      </div>
    </div>
  );
}
