import type { Metadata } from "next";
import { site } from "@/data/site";
import s from "../compte/compte.module.css";

export const metadata: Metadata = {
  title: "Conditions d’utilisation",
  robots: { index: false },
};

/**
 * VERSION PROVISOIRE, à faire relire par un juriste avant l'ouverture au
 * public : elle reprend les règles décidées pour l'espace acheteur.
 */
export default function PageConditions() {
  return (
    <div className={`container ${s.page}`}>
      <h1 className={s.title}>Conditions d’utilisation</h1>
      <p className={s.muted}>Version provisoire du 19 novembre 2026.</p>

      <div className={s.texte}>
        <h2>Le rôle de TROOVANTE</h2>
        <p>
          TROOVANTE présente des pièces proposées par des vendeurs professionnels (marchands, antiquaires, galeristes,
          créateurs). TROOVANTE est un intermédiaire : la vente est conclue directement entre l’acheteur et le vendeur, qui
          fixe le prix, encaisse le paiement et expédie la pièce. TROOVANTE n’est pas partie à cette vente.
        </p>

        <h2>Votre compte</h2>
        <ul>
          <li>Il faut avoir 18 ans ou plus pour créer un compte.</li>
          <li>Un compte est nécessaire pour acheter une pièce ou écrire à un vendeur.</li>
          <li>Vos informations doivent être exactes. Votre mot de passe est personnel.</li>
          <li>Une demande d’achat ne réserve pas la pièce : la vente se conclut avec le vendeur.</li>
          <li>
            Les demandes fantaisistes, envoyées en masse ou irrespectueuses envers les vendeurs peuvent entraîner la
            désactivation du compte.
          </li>
        </ul>

        <h2>Vos droits face au vendeur professionnel</h2>
        <p>
          Lorsque vous achetez à distance auprès d’un vendeur professionnel, vous disposez en principe d’un délai de 14 jours
          pour changer d’avis (sauf pour une pièce réalisée sur mesure), ainsi que des garanties légales de conformité et
          des vices cachés. Le vendeur vous indique le prix total, frais de livraison compris, avant tout accord.
        </p>

        <h2>Vos données</h2>
        <ul>
          <li>Vos coordonnées servent à gérer votre compte et vos échanges avec les vendeurs.</li>
          <li>Elles ne sont transmises qu’au vendeur d’une pièce, quand vous lui écrivez.</li>
          <li>
            En cas de signalement ou de litige, TROOVANTE peut consulter les échanges entre un acheteur et un vendeur.
          </li>
          <li>Vous pouvez modifier vos informations ou supprimer votre compte à tout moment, depuis « Mon compte ».</li>
        </ul>

        <h2>Nous contacter</h2>
        <p>
          <a href={`mailto:${site.email}`} className={s.lien}>
            {site.email}
          </a>
        </p>
      </div>
    </div>
  );
}
