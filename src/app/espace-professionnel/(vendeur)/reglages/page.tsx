import type { Metadata } from "next";
import { lienTelephone, site } from "@/data/site";
import { exigerVendeur } from "@/lib/authVendeur";
import { mouvementsTickets, nomPublic, phraseTickets, soldeTickets } from "@/lib/vendeurs";
import FormulaireCoordonnees from "./FormulaireCoordonnees";
import s from "./reglages.module.css";

export const metadata: Metadata = { title: "Administration" };

const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });

const MOTIFS = { offert: "Ajout par TROOVANTE", publication: "Mise en ligne", correction: "Correction" } as const;

/** Réglages du vendeur : son compte, ses coordonnées et ses tickets. */
export default async function PageReglagesVendeur() {
  const vendeur = await exigerVendeur();
  const [solde, mouvements] = await Promise.all([soldeTickets(vendeur), mouvementsTickets(vendeur.id)]);

  return (
    <div className={`container ${s.page}`}>
      <h1 className={s.titre}>Administration</h1>

      <div className={s.grille}>
        <section className={s.carte} aria-labelledby="titre-compte">
          <h2 id="titre-compte" className={s.sousTitre}>
            Votre compte
          </h2>
          <dl className={s.infos}>
            <div>
              <dt>Boutique</dt>
              <dd>{nomPublic(vendeur)}</dd>
            </div>
            <div>
              <dt>E-mail de connexion</dt>
              <dd>{vendeur.email}</dd>
            </div>
          </dl>
          <p className={s.aide}>
            Pour changer le nom de la boutique, l’e-mail ou votre code d’accès, écrivez-nous à{" "}
            <a href={`mailto:${site.email}`}>{site.email}</a> ou appelez le{" "}
            <a href={lienTelephone(site.telephone)}>{site.telephone}</a>.
          </p>
          <hr className={s.separateur} />
          <h3 className={s.petitTitre}>Vos coordonnées</h3>
          <FormulaireCoordonnees nom={vendeur.nom} telephone={vendeur.telephone} ville={vendeur.ville} />
        </section>

        <section className={s.carte} aria-labelledby="titre-tickets">
          <h2 id="titre-tickets" className={s.sousTitre}>
            Vos tickets
          </h2>
          <p className={s.chiffre}>{phraseTickets(solde)}</p>
          <p className={s.aide}>
            Un ticket met un objet en ligne jusqu’à sa vente. Il n’est décompté qu’à la publication : un objet refusé
            ne vous coûte rien.
            {solde.reserves > 0 &&
              ` ${solde.reserves} objet${solde.reserves > 1 ? "s" : ""} en attente de validation ${solde.reserves > 1 ? "réservent" : "réserve"} déjà ${solde.reserves > 1 ? "leur" : "son"} ticket.`}
          </p>
          {!solde.illimite && solde.disponibles === 0 && (
            <p className={s.aide}>
              Pour obtenir des tickets, écrivez-nous à <a href={`mailto:${site.email}`}>{site.email}</a>.
            </p>
          )}
          {mouvements.length > 0 && (
            <>
              <hr className={s.separateur} />
              <h3 className={s.petitTitre}>Historique</h3>
              <ul className={s.historique}>
                {mouvements.slice(0, 20).map((m) => (
                  <li key={m.id}>
                    <span>
                      <span className={s.motif}>{MOTIFS[m.motif]}</span>
                      <span className={s.aide}>
                        {date.format(new Date(m.creeLe))}
                        {m.note ? ` · ${m.note}` : ""}
                      </span>
                    </span>
                    <span className={s.quantite}>{m.quantite > 0 ? `+${m.quantite}` : m.quantite}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
