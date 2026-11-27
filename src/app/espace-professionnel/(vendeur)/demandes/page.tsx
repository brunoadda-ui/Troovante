import type { Metadata } from "next";
import Link from "next/link";
import { LIEN_ESPACE_VENDEUR, exigerVendeur } from "@/lib/authVendeur";
import { listerDemandesDuVendeur, listerObjetsDuVendeur } from "@/lib/espaceVendeur";
import s from "../../vendeur.module.css";

export const metadata: Metadata = { title: "Demandes d’acheteurs" };

const dateHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });

const TYPES = { achat: "Demande d’achat", question: "Question" } as const;

export default async function PageDemandes() {
  const vendeur = await exigerVendeur();
  const objets = await listerObjetsDuVendeur(vendeur);
  const demandes = await listerDemandesDuVendeur(vendeur, objets);
  const objetParId = new Map(objets.map((objet) => [objet.id, objet]));

  return (
    <div className={`container ${s.page}`}>
      <Link href={LIEN_ESPACE_VENDEUR} className={s.retour}>
        ← Mon espace
      </Link>
      <div>
        <h1 className={s.title}>Demandes d’acheteurs</h1>
        <p className={s.lead}>
          Les visiteurs intéressés par vos objets vous laissent leurs coordonnées : contactez-les directement pour
          conclure la vente et organiser la livraison. Pensez ensuite à marquer l’objet comme vendu.
        </p>
      </div>

      {demandes.length === 0 ? (
        <p className={s.lead}>Aucune demande pour l’instant.</p>
      ) : (
        <ul className={s.demandes}>
          {demandes.map((demande) => {
            const objet = objetParId.get(demande.objetId);
            return (
              <li key={demande.id} className={s.demande}>
                <div className={s.demandeEntete}>
                  <span className={`${s.etiquette} ${demande.type === "achat" ? s.etiquetteActive : ""}`}>
                    {TYPES[demande.type]}
                  </span>
                  <span className={s.ligneMeta}>{dateHeure.format(new Date(demande.creeLe))}</span>
                </div>
                <p className={s.ligneTitre}>
                  {objet ? (
                    <Link href={`/espace-professionnel/objets/${objet.id}`}>{objet.nom}</Link>
                  ) : (
                    (demande.objetNom ?? "Objet")
                  )}
                </p>
                <p className={s.demandeContact}>
                  <strong>{demande.prenom}</strong>
                  {demande.email && (
                    <a href={`mailto:${demande.email}?subject=${encodeURIComponent(`Votre demande sur TROOVANTE : ${objet?.nom ?? demande.objetNom ?? ""}`)}`}>
                      {demande.email}
                    </a>
                  )}
                  {/* Le numéro tel qu'il a été saisi : il peut être étranger. */}
                  {demande.telephone && <a href={`tel:${demande.telephone.replace(/[^\d+]/g, "")}`}>{demande.telephone}</a>}
                </p>
                {demande.message && <p className={s.demandeMessage}>{demande.message}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
