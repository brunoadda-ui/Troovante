import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { compterFavoris, listerAcheteurs, nomComplet } from "@/lib/acheteurs";
import s from "../../admin.module.css";

const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });

export default async function PageAcheteurs() {
  await exigerAdmin();
  const acheteurs = await listerAcheteurs();
  const favoris = await compterFavoris(acheteurs.map((a) => a.id));

  return (
    <div className={`container ${s.page}`}>
      <div className={s.entete}>
        <h1 className={s.title}>Acheteurs</h1>
        <p className={s.muted}>
          {acheteurs.length} compte{acheteurs.length > 1 ? "s" : ""}
        </p>
      </div>

      {acheteurs.length === 0 ? (
        <p className={s.empty}>
          Aucun acheteur pour l’instant. Les visiteurs créent eux-mêmes leur compte, depuis l’icône « Mon compte » de la
          barre du site ou en cliquant sur « Acheter » sur une fiche.
        </p>
      ) : (
        <div className={s.list}>
          {acheteurs.map((acheteur) => {
            const nombre = favoris[acheteur.id] ?? 0;
            return (
              <Link key={acheteur.id} href={`/admin/acheteurs/${acheteur.id}`} className={s.rowVendeur}>
                <div>
                  <div className={s.rowTitle}>{nomComplet(acheteur)}</div>
                  <div className={s.rowMeta}>{acheteur.email}</div>
                </div>
                <div className={s.rowMeta}>
                  {acheteur.professionnel ? `Professionnel · ${acheteur.societe ?? ""}` : "Particulier"}
                  {acheteur.ville ? ` · ${acheteur.ville}` : ""}
                  {!acheteur.actif && " · Désactivé"}
                </div>
                <div className={s.rowPrice}>
                  {nombre} favori{nombre > 1 ? "s" : ""}
                  <div className={s.rowMeta}>depuis le {date.format(new Date(acheteur.creeLe))}</div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
