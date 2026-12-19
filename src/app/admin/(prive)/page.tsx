import Image from "next/image";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { PROFILS } from "@/lib/depot";
import { STATUTS_DEPOT, compterDepots, liensPhotosPrivees, listerDepots, type Depot, type StatutDepot } from "@/lib/depots";
import { formatPrix } from "@/lib/format";
import s from "../admin.module.css";
import ListeAPublier from "./ListeAPublier";
import SupprimerDepot from "./depots/SupprimerDepot";

// Une publication depuis la liste copie les photos de l’objet : elle peut dépasser quelques secondes.
export const maxDuration = 120;

type Props = { searchParams: Promise<{ statut?: string; alerte?: string; situation?: string }> };

/** Filtre sur le choix « Mise en situation » coché (ou non) par le vendeur au dépôt. */
type FiltreSituation = "tous" | "oui" | "non";

const FILTRES_SITUATION: { valeur: FiltreSituation; libelle: string }[] = [
  { valeur: "tous", libelle: "Tous" },
  { valeur: "oui", libelle: "Mise en situation demandée" },
  { valeur: "non", libelle: "Sans mise en situation" },
];

/** Adresse de la liste pour un statut et un filtre, sans paramètre inutile. */
function lienListe(statut: StatutDepot, situation: FiltreSituation): string {
  const params = new URLSearchParams();
  if (statut !== "nouveau") params.set("statut", statut);
  if (situation !== "tous") params.set("situation", situation);
  const requete = params.toString();
  return requete ? `/admin?${requete}` : "/admin";
}

const ONGLETS: Record<StatutDepot, string> = {
  nouveau: "À traiter",
  publie: "Publiés",
  refuse: "Refusés",
};

const dateHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" });

export default async function PageDepots({ searchParams }: Props) {
  await exigerAdmin();

  const { statut: demande, alerte, situation: filtreDemande } = await searchParams;
  const statut = STATUTS_DEPOT.find((valeur) => valeur === demande) ?? "nouveau";
  const situation: FiltreSituation = filtreDemande === "oui" || filtreDemande === "non" ? filtreDemande : "tous";
  const [tousLesDepots, comptes] = await Promise.all([listerDepots(statut), compterDepots()]);
  const nombres: Record<FiltreSituation, number> = {
    tous: tousLesDepots.length,
    oui: tousLesDepots.filter((depot) => depot.situationDemandee).length,
    non: tousLesDepots.filter((depot) => !depot.situationDemandee).length,
  };
  const depots =
    situation === "tous" ? tousLesDepots : tousLesDepots.filter((depot) => depot.situationDemandee === (situation === "oui"));
  const vignettes = await liensPhotosPrivees(depots.flatMap((depot) => depot.photosOrigine.slice(0, 1)));

  const ligne = (depot: Depot) => {
    const vignette = vignettes[depot.photosOrigine[0]];
    const profil = PROFILS.find((p) => p.valeur === depot.profil)?.label ?? depot.profil;
    return (
      <>
        <Link href={`/admin/depots/${depot.id}`} className={s.row}>
          <div className={s.thumb}>
            {vignette && <Image src={vignette} alt="" fill unoptimized sizes="72px" className={s.thumbImg} />}
          </div>
          <div>
            <div className={s.rowTitle}>{depot.titre}</div>
            <div className={s.rowMeta}>Reçu le {dateHeure.format(new Date(depot.creeLe))}</div>
            {depot.situationDemandee && <span className={s.pastilleSituation}>Mise en situation demandée</span>}
          </div>
          <div className={s.rowPro}>
            <div>{depot.societe ?? depot.nom}</div>
            <div className={s.rowMeta}>
              {profil}
              {depot.ville ? ` · ${depot.ville}` : ""}
            </div>
          </div>
          <div className={s.rowPrice}>{formatPrix(depot.prixSouhaite)}</div>
        </Link>
        <SupprimerDepot depotId={depot.id} titre={depot.titre} statut={depot.statut} compact />
      </>
    );
  };

  return (
    <div className={`container ${s.page}`}>
      <h1 className={s.title}>Objets déposés par les professionnels</h1>

      {alerte === "email-refus" && (
        <p className={s.alerte} role="alert">
          Le dépôt est bien refusé, mais l’e-mail au vendeur n’est pas parti. Prévenez-le directement.
        </p>
      )}

      <nav className={s.tabs} aria-label="Statut des dépôts">
        {STATUTS_DEPOT.map((valeur) => (
          <Link
            key={valeur}
            href={lienListe(valeur, situation)}
            className={s.tab}
            aria-current={valeur === statut ? "page" : undefined}
          >
            {ONGLETS[valeur]}
            <span className={s.tabCount}>({comptes[valeur]})</span>
          </Link>
        ))}
      </nav>

      <nav className={s.filtres} aria-label="Mise en situation">
        {FILTRES_SITUATION.map(({ valeur, libelle }) => (
          <Link
            key={valeur}
            href={lienListe(statut, valeur)}
            className={s.filtre}
            aria-current={valeur === situation ? "page" : undefined}
          >
            {libelle}
            <span className={s.tabCount}>({nombres[valeur]})</span>
          </Link>
        ))}
      </nav>

      {statut === "nouveau" ? (
        // Toujours rendue, même vide : elle garde affiché le bilan de la dernière publication.
        <ListeAPublier depots={depots.map((depot) => ({ id: depot.id, titre: depot.titre, ligne: ligne(depot) }))} />
      ) : depots.length === 0 ? (
        <p className={s.empty}>
          {situation !== "tous" ? "Aucun dépôt ne correspond à ce filtre." : "Aucun dépôt dans cette liste."}
        </p>
      ) : (
        <div className={s.list}>
          {depots.map((depot) => (
            <div key={depot.id} className={s.ligne}>
              {ligne(depot)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
