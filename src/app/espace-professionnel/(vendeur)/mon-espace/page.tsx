import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { lienTelephone, site } from "@/data/site";
import { exigerVendeur } from "@/lib/authVendeur";
import { liensPhotosPrivees, listerDepotsDuVendeur } from "@/lib/depots";
import { ETIQUETTES_OBJET, listerDemandesDuVendeur, listerObjetsDuVendeur } from "@/lib/espaceVendeur";
import { formatPrix } from "@/lib/format";
import { soldeTickets } from "@/lib/vendeurs";
import s from "../../vendeur.module.css";

export const metadata: Metadata = { title: "Mon espace vendeur" };

const pluriel = (nombre: number, mot: string) => `${nombre} ${mot}${nombre > 1 ? "s" : ""}`;

const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });

export default async function PageMonEspace() {
  const vendeur = await exigerVendeur();
  const [solde, objets, depots] = await Promise.all([
    soldeTickets(vendeur),
    listerObjetsDuVendeur(vendeur),
    listerDepotsDuVendeur(vendeur.id),
  ]);
  const demandes = await listerDemandesDuVendeur(vendeur, objets);
  const enAttente = depots.filter((depot) => depot.statut === "nouveau");
  const refuses = depots.filter((depot) => depot.statut === "refuse");
  const vignettes = await liensPhotosPrivees([...enAttente, ...refuses].flatMap((depot) => depot.photosOrigine.slice(0, 1)));
  const peutDeposer = solde.illimite || solde.disponibles > 0;

  return (
    <div className={`container ${s.page}`}>
      <h1 className={s.title}>Bonjour {vendeur.nom}</h1>

      <div className={s.resume}>
        <section className={s.tickets} aria-labelledby="titre-tickets">
          <h2 id="titre-tickets" className={s.ticketsLabel}>
            Vos tickets
          </h2>
          <p className={s.ticketsNombre}>
            {solde.illimite
              ? "Illimités"
              : `${pluriel(solde.disponibles, "ticket")} disponible${solde.disponibles > 1 ? "s" : ""}`}
          </p>
          <p className={s.ticketsDetail}>
            Un ticket met un objet en ligne jusqu’à sa vente. Il n’est décompté qu’à la publication : un objet refusé
            ne vous coûte rien.
            {solde.reserves > 0 &&
              ` ${pluriel(solde.reserves, "objet")} en attente de validation ${solde.reserves > 1 ? "réservent" : "réserve"} déjà ${solde.reserves > 1 ? "leur" : "son"} ticket.`}
          </p>
          {peutDeposer ? (
            <Button href="/espace-professionnel/deposer" size="lg">
              Déposer un objet
            </Button>
          ) : (
            <p className={s.ticketsDetail}>
              Vous n’avez plus de ticket disponible. Pour en obtenir, écrivez-nous à{" "}
              <a href={`mailto:${site.email}`}>{site.email}</a> ou appelez le{" "}
              <a href={lienTelephone(site.telephone)}>{site.telephone}</a>.
            </p>
          )}
        </section>

        <section className={s.tickets} aria-labelledby="titre-demandes">
          <h2 id="titre-demandes" className={s.ticketsLabel}>
            Demandes d’acheteurs
          </h2>
          <p className={s.ticketsNombre}>{demandes.length === 0 ? "Aucune" : pluriel(demandes.length, "demande")}</p>
          <p className={s.ticketsDetail}>
            {demandes.length === 0
              ? "Les demandes d’achat et les questions des visiteurs sur vos objets s’afficheront ici, avec leurs coordonnées."
              : `La plus récente : ${demandes[0].prenom}, le ${date.format(new Date(demandes[0].creeLe))}${demandes[0].objetNom ? `, pour « ${demandes[0].objetNom} »` : ""}.`}
          </p>
          {demandes.length > 0 && (
            <Button href="/espace-professionnel/demandes" variant="secondary">
              Voir les demandes
            </Button>
          )}
        </section>
      </div>

      <section className={s.section} aria-labelledby="titre-objets">
        <h2 id="titre-objets" className={s.h2}>
          Vos objets
        </h2>
        {objets.length === 0 && enAttente.length === 0 && refuses.length === 0 ? (
          <p className={s.lead}>Vous n’avez encore déposé aucun objet.</p>
        ) : (
          <ul className={s.liste}>
            {enAttente.map((depot) => (
              <li key={depot.id} className={s.ligne}>
                <span className={s.vignette}>
                  {vignettes[depot.photosOrigine[0]] && (
                    <Image src={vignettes[depot.photosOrigine[0]]} alt="" fill unoptimized sizes="64px" className={s.vignetteImg} />
                  )}
                </span>
                <span>
                  <span className={s.ligneTitre}>{depot.titre}</span>
                  <span className={s.ligneMeta}>Déposé le {date.format(new Date(depot.creeLe))}</span>
                </span>
                <span className={s.etiquette}>En attente de validation</span>
                <span className={s.lignePrix}>{formatPrix(depot.prixSouhaite)}</span>
              </li>
            ))}
            {objets.map((objet) => (
              <li key={objet.id}>
                <Link href={`/espace-professionnel/objets/${objet.id}`} className={`${s.ligne} ${s.ligneLien}`}>
                  <span className={s.vignette}>
                    {objet.photos[0] && (
                      <Image src={objet.photos[0].src} alt="" fill unoptimized sizes="64px" className={s.vignetteImg} />
                    )}
                  </span>
                  <span>
                    <span className={s.ligneTitre}>{objet.nom}</span>
                    <span className={s.ligneMeta}>
                      {objet.publieLe ? `En ligne depuis le ${date.format(new Date(objet.publieLe))} · ` : ""}
                      Modifier
                    </span>
                  </span>
                  <span className={`${s.etiquette} ${objet.statut === "publie" ? s.etiquetteActive : ""}`}>
                    {ETIQUETTES_OBJET[objet.statut]}
                  </span>
                  <span className={s.lignePrix}>{formatPrix(objet.prix)}</span>
                </Link>
              </li>
            ))}
            {refuses.map((depot) => (
              <li key={depot.id} className={s.ligne}>
                <span className={s.vignette}>
                  {vignettes[depot.photosOrigine[0]] && (
                    <Image src={vignettes[depot.photosOrigine[0]]} alt="" fill unoptimized sizes="64px" className={s.vignetteImg} />
                  )}
                </span>
                <span>
                  <span className={s.ligneTitre}>{depot.titre}</span>
                  <span className={s.ligneMeta}>
                    Déposé le {date.format(new Date(depot.creeLe))} · aucun ticket décompté
                  </span>
                </span>
                <span className={s.etiquette}>Non retenu</span>
                <span className={s.lignePrix}>{formatPrix(depot.prixSouhaite)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
