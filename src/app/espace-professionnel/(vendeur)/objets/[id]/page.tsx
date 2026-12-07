import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Button from "@/components/ui/Button";
import { LIEN_ESPACE_VENDEUR, exigerVendeur } from "@/lib/authVendeur";
import { ETIQUETTES_OBJET, PHOTOS_OBJET_MAX, lireObjetDuVendeur } from "@/lib/espaceVendeur";
import { soldeTickets } from "@/lib/vendeurs";
import s from "../../../vendeur.module.css";
import ActionsStatut from "./ActionsStatut";
import FormulaireObjet from "./FormulaireObjet";
import PhotosObjet from "./PhotosObjet";
import SuppressionObjet from "./SuppressionObjet";

export const metadata: Metadata = { title: "Modifier un objet" };

type Props = { params: Promise<{ id: string }> };

export default async function PageObjetVendeur({ params }: Props) {
  const vendeur = await exigerVendeur();
  const objet = await lireObjetDuVendeur(vendeur, (await params).id);
  if (!objet) notFound();
  const solde = await soldeTickets(vendeur);
  const modifiable = objet.statut !== "vendu";

  return (
    <div className={`container ${s.page}`}>
      <Link href={LIEN_ESPACE_VENDEUR} className={s.retour}>
        ← Mon espace
      </Link>

      <div className={s.entete}>
        <div>
          <h1 className={s.title}>{objet.nom}</h1>
          <p className={s.muted}>
            <span className={`${s.etiquette} ${objet.statut === "publie" ? s.etiquetteActive : ""}`}>
              {ETIQUETTES_OBJET[objet.statut]}
            </span>
          </p>
        </div>
        {/* Les objets d'un compte de test restent invisibles : leur fiche publique n'existe pas. */}
        {objet.statut === "publie" && !vendeur.compteTest && (
          <Button href={`/objets/${objet.slug}`} variant="secondary">
            Voir la fiche sur le site
          </Button>
        )}
      </div>

      {objet.statut === "publie" && (
        <p className={s.lead}>
          Vos modifications sont visibles sur le site dès que vous les enregistrez.
          {vendeur.compteTest && " Compte de test : cet objet n’est visible que de vous et de TROOVANTE."}
        </p>
      )}

      <div className={s.detail}>
        <section className={s.section} aria-labelledby="titre-photos">
          <h2 id="titre-photos" className={s.h2}>
            Photos
          </h2>
          <PhotosObjet objetId={objet.id} photos={objet.photos} max={PHOTOS_OBJET_MAX} modifiable={modifiable} />
          <p className={s.muted}>
            {PHOTOS_OBJET_MAX} photos au maximum. La première s’affiche dans les listes du site. Pour une nouvelle
            mise en situation, écrivez-nous.
          </p>
        </section>

        <div className={s.colonne}>
          <section className={s.section} aria-labelledby="titre-fiche">
            <h2 id="titre-fiche" className={s.h2}>
              La fiche
            </h2>
            <FormulaireObjet objet={objet} modifiable={modifiable} />
          </section>

          <section className={s.section} aria-labelledby="titre-vente">
            <h2 id="titre-vente" className={s.h2}>
              La vente
            </h2>
            <ActionsStatut
              objetId={objet.id}
              statut={objet.statut}
              illimite={solde.illimite}
              ticketsDisponibles={solde.disponibles}
            />
          </section>

          <section className={s.section} aria-labelledby="titre-suppression">
            <h2 id="titre-suppression" className={s.h2}>
              Supprimer l’objet
            </h2>
            <SuppressionObjet objetId={objet.id} nom={objet.nom} enLigne={objet.statut === "publie"} />
          </section>
        </div>
      </div>
    </div>
  );
}
