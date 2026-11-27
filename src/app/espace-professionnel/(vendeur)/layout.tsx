import type { Metadata } from "next";
import Link from "next/link";
import { LIEN_ESPACE_VENDEUR, exigerVendeur } from "@/lib/authVendeur";
import MasqueSurPage from "@/components/ui/MasqueSurPage";
import { nomPublic } from "@/lib/vendeurs";
import { seDeconnecterVendeur } from "../actions";
import s from "../vendeur.module.css";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Bandeau commun aux pages de l'espace vendeur. Le contrôle d'accès est refait
 * dans chaque page et chaque action : ce bandeau seul ne protège rien.
 */
export default async function LayoutVendeur({ children }: Readonly<{ children: React.ReactNode }>) {
  const vendeur = await exigerVendeur();

  return (
    <>
      {/* Le formulaire de dépôt s’affiche sans ce bandeau, pour rester épuré. */}
      <MasqueSurPage prefixes={["/espace-professionnel/deposer"]}>
      <div className={s.bar}>
        <div className={`container ${s.barInner}`}>
          <nav className={s.barNav} aria-label="Espace vendeur">
            <Link href={LIEN_ESPACE_VENDEUR} className={s.barTitle}>
              Espace vendeur
            </Link>
            <Link href="/espace-professionnel/deposer" className={s.barLink}>
              Déposer un objet
            </Link>
            <Link href="/espace-professionnel/demandes" className={s.barLink}>
              Demandes d’acheteurs
            </Link>
          </nav>
          <div className={s.barRight}>
            <span>
              {nomPublic(vendeur)}
              {vendeur.compteTest ? " · compte de test" : ""}
            </span>
            <form action={seDeconnecterVendeur}>
              <button type="submit" className={s.barButton}>
                Se déconnecter
              </button>
            </form>
          </div>
        </div>
      </div>
      </MasqueSurPage>
      {children}
    </>
  );
}
