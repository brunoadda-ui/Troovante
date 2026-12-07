import type { Metadata } from "next";
import { exigerVendeur } from "@/lib/authVendeur";
import { liensPhotosPrivees, listerDepotsDuVendeur } from "@/lib/depots";
import { ETIQUETTES_OBJET, listerObjetsDuVendeur } from "@/lib/espaceVendeur";
import { formatPrix } from "@/lib/format";
import s from "../../vendeur.module.css";
import TableauObjets, { type LigneObjet } from "./TableauObjets";

export const metadata: Metadata = { title: "Mon espace vendeur" };

const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });

export default async function PageMonEspace() {
  const vendeur = await exigerVendeur();
  const [objets, depots] = await Promise.all([listerObjetsDuVendeur(vendeur), listerDepotsDuVendeur(vendeur.id)]);
  const enAttente = depots.filter((depot) => depot.statut === "nouveau");
  const refuses = depots.filter((depot) => depot.statut === "refuse");
  const vignettes = await liensPhotosPrivees([...enAttente, ...refuses].flatMap((depot) => depot.photosOrigine.slice(0, 1)));

  // Dans l’ordre : dépôts en attente, objets publiés (en ligne, retirés, vendus), dépôts non retenus.
  const lignes: LigneObjet[] = [
    ...enAttente.map((depot) => ({
      cle: depot.id,
      titre: depot.titre,
      photo: vignettes[depot.photosOrigine[0]],
      statut: "En attente de validation",
      dateLibelle: "Déposé le",
      date: date.format(new Date(depot.creeLe)),
      prix: formatPrix(depot.prixSouhaite),
    })),
    ...objets.map((objet) => ({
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
      photo: vignettes[depot.photosOrigine[0]],
      statut: "Non retenu",
      dateLibelle: "Déposé le",
      date: date.format(new Date(depot.creeLe)),
      prix: formatPrix(depot.prixSouhaite),
      note: "Aucun ticket décompté",
    })),
  ];

  return (
    <div className={`container ${s.page}`}>
      <section className={s.section} aria-labelledby="titre-objets">
        <h1 id="titre-objets" className={s.title}>
          Vos objets
        </h1>
        {objets.length === 0 && enAttente.length === 0 && refuses.length === 0 ? (
          <p className={s.lead}>
            Vous n’avez encore déposé aucun objet. Pour commencer, choisissez « Déposer un objet » dans le menu à vos
            initiales, en haut à droite.
          </p>
        ) : (
          <TableauObjets lignes={lignes} />
        )}
      </section>
    </div>
  );
}
