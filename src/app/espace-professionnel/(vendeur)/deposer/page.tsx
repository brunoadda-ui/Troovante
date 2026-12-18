import type { Metadata } from "next";
import Link from "next/link";
import Button from "@/components/ui/Button";
import CompteurTickets from "@/components/ui/CompteurTickets";
import { site } from "@/data/site";
import { LIEN_ESPACE_VENDEUR, exigerVendeur } from "@/lib/authVendeur";
import { getUnivers } from "@/lib/catalogue";
import { stylesCreation } from "@/lib/creation";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { soldeTickets } from "@/lib/vendeurs";
import FormulaireDepot from "./FormulaireDepot";
import s from "./deposer.module.css";

// Après l'envoi, la mise en situation demandée se génère en arrière-plan (jusqu'à une minute).
export const maxDuration = 120;

export const metadata: Metadata = {
  title: "Déposer un objet",
  description: "Formulaire de dépôt d’un objet par un marchand ou un créateur partenaire de TROOVANTE.",
};

/** Les spécialités cochées par le créateur dans ses réglages : la première est proposée d'office. */
async function specialitesDuCreateur(marchandId?: string): Promise<string[]> {
  if (!marchandId) return [];
  const { data } = await supabaseAdmin().from("marchands").select("*").eq("id", marchandId).maybeSingle();
  return (data as { talents?: string[] | null } | null)?.talents ?? [];
}

/** Deux formulaires selon le profil choisi à l'inscription : marchand ou créateur. */
export default async function PageDeposer() {
  const vendeur = await exigerVendeur();
  const createur = vendeur.profil === "createur";
  const [solde, tousUnivers, specialites] = await Promise.all([
    soldeTickets(vendeur),
    getUnivers(),
    createur ? specialitesDuCreateur(vendeur.marchandId) : [],
  ]);
  const intitule = createur ? "Déposer une création" : "Déposer un objet";
  const univers = tousUnivers.map((u) => ({ slug: u.slug, nom: u.nom, filtres: u.filtres }));
  const peutDeposer = solde.illimite || solde.disponibles > 0;

  return (
    <div className={`container ${s.page}`}>
      <div className={s.colonne}>
        <div className={s.haut}>
          <nav className={s.breadcrumb} aria-label="Fil d’Ariane">
            <Link href={LIEN_ESPACE_VENDEUR}>Mon espace</Link>
            <span> / </span>
            <span className={s.breadcrumbCurrent}>{intitule}</span>
          </nav>
          <CompteurTickets disponibles={solde.disponibles} illimite={solde.illimite} />
        </div>

        <h1 className={s.titre}>{intitule}</h1>
        <p className={s.chapo}>
          Environ cinq minutes : les photos d’abord, puis {createur ? "votre création" : "l’objet"} et son prix.
        </p>

        {peutDeposer ? (
          <FormulaireDepot
            univers={univers}
            illimite={solde.illimite}
            createur={createur}
            styles={createur ? stylesCreation(univers) : []}
            specialite={specialites[0]}
          />
        ) : (
          <div className={s.done} role="status">
            <h2 className={s.doneTitle}>Vous n’avez plus de ticket disponible.</h2>
            <p>
              Chaque objet déposé utilise un ticket. Pour en obtenir, écrivez-nous à {site.email} ou appelez le{" "}
              {site.telephone}.
            </p>
            <div className={s.doneActions}>
              <Button variant="secondary" href={LIEN_ESPACE_VENDEUR}>
                Retour à mon espace
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
