import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, ShoppingBag, Store } from "lucide-react";
import CarteAcces from "@/components/Acces/CarteAcces";
import ChampSecret from "@/components/Acces/ChampSecret";
import FormulaireCarte from "@/components/Acces/FormulaireCarte";
import a from "@/components/Acces/acces.module.css";
import { site } from "@/data/site";
import { acheteurConnecte, connexionAcheteurConfiguree } from "@/lib/authAcheteur";
import { LIEN_ESPACE_VENDEUR, connexionVendeurConfiguree, vendeurConnecte } from "@/lib/authVendeur";
import { lienInscription, retourSur } from "@/lib/liensAcheteur";
import { LIEN_INSCRIPTION_VENDEUR } from "@/lib/liensVendeur";
import { seConnecter } from "./actions";

export const metadata: Metadata = {
  title: "Connexion",
  robots: { index: false },
};

type Props = { searchParams: Promise<{ retour?: string }> };

/**
 * Page du petit bonhomme de l'en-tête et seule page de connexion du site.
 * Une personne connectée va droit à son espace (le vendeur d'abord) ; sinon,
 * un seul formulaire, pour les professionnels comme pour les acheteurs.
 */
export default async function PageConnexion({ searchParams }: Props) {
  // Page où revenir après la connexion d'un acheteur (fiche d'un objet, favoris…) ; « Mon compte » par défaut.
  const retour = retourSur((await searchParams).retour);
  if (await vendeurConnecte()) redirect(LIEN_ESPACE_VENDEUR);
  if (await acheteurConnecte()) redirect(retour);

  const oubli = `mailto:${site.email}?subject=${encodeURIComponent("Mot de passe ou code oublié")}`;

  return (
    <CarteAcces
      titreCache="Connexion"
      pied={
        <div className={a.creation}>
          <p className={a.creationTitre}>Pas encore de compte ?</p>
          <Link href={lienInscription(retour)} className={a.boutonCreation}>
            <ShoppingBag size={20} strokeWidth={1.5} aria-hidden="true" className={a.creationIcone} />
            <span className={a.creationTexte}>
              <span className={a.creationLibelle}>Créer un compte acheteur</span>
              <span className={a.creationDetail}>Acheter, écrire aux vendeurs, garder vos favoris</span>
            </span>
            <ChevronRight size={18} aria-hidden="true" className={a.creationIcone} />
          </Link>
          <Link href={LIEN_INSCRIPTION_VENDEUR} className={a.boutonCreation}>
            <Store size={20} strokeWidth={1.5} aria-hidden="true" className={a.creationIcone} />
            <span className={a.creationTexte}>
              <span className={a.creationLibelle}>Créer un compte professionnel</span>
              <span className={a.creationDetail}>Marchands et créateurs : vendre vos pièces</span>
            </span>
            <ChevronRight size={18} aria-hidden="true" className={a.creationIcone} />
          </Link>
        </div>
      }
    >
      {connexionVendeurConfiguree || connexionAcheteurConfiguree ? (
        <FormulaireCarte action={seConnecter} retour={retour} bouton="Se connecter" boutonEnCours="Connexion…">
          <div className={a.champ}>
            <label htmlFor="connexion-email" className={a.libelle}>
              E-mail
            </label>
            <input
              id="connexion-email"
              type="email"
              name="email"
              required
              maxLength={160}
              autoComplete="username"
              placeholder="vous@exemple.fr"
              className={a.saisie}
            />
          </div>
          <ChampSecret
            name="secret"
            libelle="Mot de passe ou code"
            autoComplete="current-password"
            lienAnnexe={
              <a href={oubli} className={a.annexe}>
                Oublié ?
              </a>
            }
          />
        </FormulaireCarte>
      ) : (
        <p className={a.aide}>La base de données n’est pas branchée : la connexion est impossible.</p>
      )}
    </CarteAcces>
  );
}
