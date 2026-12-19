"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import Button from "@/components/ui/Button";
import { publierDepotDirect } from "../actions";
import s from "../admin.module.css";
import { estRedirection } from "./depots/[id]/FichePublication";

type Props = {
  /** Les dépôts à traiter, avec leur ligne déjà mise en forme. */
  depots: { id: string; titre: string; ligne: ReactNode }[];
};

/** La liste « À traiter » : une case par dépôt, et un bouton qui publie toute la sélection. */
export default function ListeAPublier({ depots }: Props) {
  const [choisis, setChoisis] = useState<ReadonlySet<string>>(new Set());
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [avancement, setAvancement] = useState<{ rang: number; total: number } | null>(null);
  const [bilan, setBilan] = useState<{ publies: number; avertissements: string[] } | null>(null);
  const [enCours, demarrer] = useTransition();
  const router = useRouter();

  // Seuls les dépôts affichés comptent : un filtre peut en avoir masqué depuis.
  const selection = depots.filter((depot) => choisis.has(depot.id));
  const tous = depots.length > 0 && selection.length === depots.length;

  const basculer = (id: string) => {
    const suite = new Set(choisis);
    if (!suite.delete(id)) suite.add(id);
    setChoisis(suite);
  };

  const publier = () => {
    setErreurs({});
    setBilan(null);
    setAvancement({ rang: 1, total: selection.length });
    demarrer(async () => {
      const echecs: Record<string, string> = {};
      const avertissements: string[] = [];
      let publies = 0;
      // L'un après l'autre : un échec n'empêche pas de publier les suivants.
      for (const [rang, depot] of selection.entries()) {
        setAvancement({ rang: rang + 1, total: selection.length });
        try {
          const resultat = await publierDepotDirect(depot.id);
          if (resultat.statut === "publie") {
            publies++;
            if (resultat.avertissement) avertissements.push(`${depot.titre} : ${resultat.avertissement}`);
          } else if (resultat.statut === "erreur") {
            echecs[depot.id] = resultat.message;
          }
        } catch (probleme) {
          // Une session expirée renvoie vers la connexion : on laisse Next.js s'en charger.
          if (estRedirection(probleme)) throw probleme;
          echecs[depot.id] = "Le serveur n’a pas répondu. Rechargez la page avant de réessayer.";
        }
      }
      setErreurs(echecs);
      // Les dépôts en échec restent cochés, pour réessayer.
      setChoisis(new Set(Object.keys(echecs)));
      setBilan({ publies, avertissements });
      setAvancement(null);
      router.refresh();
    });
  };

  const echecs = Object.keys(erreurs).length;

  return (
    <>
      {depots.length > 0 && (
        <div className={s.barreSelection}>
          <label className={s.option}>
            <input
              type="checkbox"
              checked={tous}
              disabled={enCours}
              ref={(element) => {
                if (element) element.indeterminate = selection.length > 0 && !tous;
              }}
              onChange={() => setChoisis(tous ? new Set() : new Set(depots.map((depot) => depot.id)))}
            />
            Tout sélectionner
          </label>
          <Button onClick={publier} disabled={enCours || selection.length === 0}>
            {avancement
              ? `Publication ${avancement.rang} sur ${avancement.total}…`
              : selection.length > 0
                ? `Publier la sélection (${selection.length})`
                : "Publier la sélection"}
          </Button>
          <p className={s.muted}>
            Chaque fiche est publiée telle que le professionnel l’a remplie. Pour la relire ou la corriger, ouvrez-la.
          </p>
        </div>
      )}

      <div role="status">
        {bilan && (
          <p className={s.succes}>
            {bilan.publies === 0
              ? "Aucun objet publié."
              : bilan.publies === 1
                ? "1 objet publié sur le site."
                : `${bilan.publies} objets publiés sur le site.`}{" "}
            {echecs > 0 && `${echecs} non publié${echecs > 1 ? "s" : ""}, motif indiqué dans la liste. `}
            {bilan.publies > 0 && <Link href="/admin?statut=publie">Voir les objets publiés</Link>}
          </p>
        )}
        {bilan?.avertissements.map((texte) => (
          <p key={texte} className={s.supprimerErreur}>
            {texte}
          </p>
        ))}
      </div>

      {depots.length === 0 ? (
        <p className={s.empty}>Aucun dépôt à traiter dans cette liste.</p>
      ) : (
        <div className={s.list}>
          {depots.map((depot) => (
            <div key={depot.id} className={s.ligneSelection}>
              <div className={s.ligne}>
                <label className={s.caseLigne}>
                  <input
                    type="checkbox"
                    aria-label={`Sélectionner « ${depot.titre} »`}
                    checked={choisis.has(depot.id)}
                    disabled={enCours}
                    onChange={() => basculer(depot.id)}
                  />
                </label>
                {depot.ligne}
              </div>
              {erreurs[depot.id] && (
                <p className={s.supprimerErreur} role="alert">
                  {erreurs[depot.id]} <Link href={`/admin/depots/${depot.id}`}>Ouvrir la fiche</Link>
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
