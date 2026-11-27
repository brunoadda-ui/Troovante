import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { lienTelephone, site } from "@/data/site";
import { LIEN_ESPACE_VENDEUR, connexionVendeurConfiguree, vendeurConnecte } from "@/lib/authVendeur";
import ConnexionVendeur from "./ConnexionVendeur";
import s from "../vendeur.module.css";

export const metadata: Metadata = {
  title: "Connexion à l’espace vendeur",
  robots: { index: false },
};

export default async function PageConnexionVendeur() {
  if (await vendeurConnecte()) redirect(LIEN_ESPACE_VENDEUR);

  return (
    <div className={`container ${s.page}`}>
      <div className={s.login}>
        <h1 className={s.title}>Espace vendeur</h1>
        <p className={s.lead}>Entrez votre adresse e-mail et le code d’accès personnel que TROOVANTE vous a remis.</p>
        {connexionVendeurConfiguree ? (
          <ConnexionVendeur />
        ) : (
          <p className={s.lead}>La base de données n’est pas branchée : la connexion est impossible.</p>
        )}
        <p className={s.muted}>
          L’espace vendeur est ouvert sur invitation. Code perdu, ou pas encore de code ? Écrivez-nous à{" "}
          <a href={`mailto:${site.email}`}>{site.email}</a> ou appelez le{" "}
          <a href={lienTelephone(site.telephone)}>{site.telephone}</a>.
        </p>
      </div>
    </div>
  );
}
