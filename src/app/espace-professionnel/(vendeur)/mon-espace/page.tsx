import type { Metadata } from "next";
import { exigerVendeur } from "@/lib/authVendeur";
import { photosDuVendeur } from "@/lib/depot";
import { liensPhotosPrivees, listerDepotsDuVendeur } from "@/lib/depots";
import { ETIQUETTES_OBJET, listerObjetsDuVendeur } from "@/lib/espaceVendeur";
import Button from "@/components/ui/Button";
import { formatPrix } from "@/lib/format";
import { LIEN_DEPOT_VENDEUR } from "@/lib/liensVendeur";
import { parRangBoutique } from "@/lib/ordreBoutique";
import s from "../../vendeur.module.css";
import TableauObjets, { type LigneObjet } from "./TableauObjets";
import t from "./tableau.module.css";

export const metadata: Metadata = { title: "Mon espace vendeur" };

const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });

export default async function PageMonEspace() {
  const vendeur = await exigerVendeur();
  const [objets, depots] = await Promise.all([listerObjetsDuVendeur(vendeur), listerDepotsDuVendeur(vendeur.id)]);
  const enAttente = depots.filter((depot) => depot.statut === "nouveau");
  const refuses = depots.filter((depot) => depot.statut === "refuse");
  const vignettes = await liensPhotosPrivees([...enAttente, ...refuses].flatMap((depot) => photosDuVendeur(depot.photosOrigine).slice(0, 1)));

  // Les objets en ligne suivent l’ordre de la boutique ; les objets vendus ou retirés n’y figurent plus.
  const enLigne = objets.filter((objet) => objet.statut === "publie").sort(parRangBoutique);
  const horsLigne = objets.filter((objet) => objet.statut !== "publie");

  // Dans l’ordre : dépôts en attente, objets en ligne, objets retirés ou vendus, dépôts non retenus.
  const lignes: LigneObjet[] = [
    ...enAttente.map((depot) => ({
      cle: depot.id,
      titre: depot.titre,
      photo: vignettes[photosDuVendeur(depot.photosOrigine)[0]],
      statut: "En attente de validation",
      dateLibelle: "Déposé le",
      date: date.format(new Date(depot.creeLe)),
      prix: formatPrix(depot.prixSouhaite),
    })),
    ...[...enLigne, ...horsLigne].map((objet) => ({
      cle: objet.id,
      titre: objet.nom,
      photo: objet.photos[0]?.src,
      statut: ETIQUETTES_OBJET[objet.statut],
      actif: objet.statut === "publie",
      dateLibelle: objet.publieLe ? "En ligne depuis le" : undefined,
      date: objet.publieLe ? date.format(new Date(objet.publieLe)) : undefined,
      prix: formatPrix(objet.prix),
      href: `/espace-professionnel/objets/${objet.id}`,
    })),
    ...refuses.map((depot) => ({
      cle: depot.id,
      titre: depot.titre,
      photo: vignettes[photosDuVendeur(depot.photosOrigine)[0]],
      statut: "Non retenu",
      dateLibelle: "Déposé le",
      date: date.format(new Date(depot.creeLe)),
      prix: formatPrix(depot.prixSouhaite),
      note: "Aucun ticket décompté",
    })),
  ];

  return (
    <div className={`container ${s.page} ${t.page}`}>
      <section className={s.section} aria-labelledby="titre-objets">
        <div className={t.entete}>
          <h1 id="titre-objets" className={t.titre}>
            Vos objets
          </h1>
          <Button href={LIEN_DEPOT_VENDEUR} size="sm">Déposer un objet</Button>
        </div>
        <TableauObjets lignes={lignes} />
      </section>
    </div>
  );
}
