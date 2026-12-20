import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import { exigerAdmin } from "@/lib/auth";
import { getUnivers } from "@/lib/catalogue";
import { PHOTOS_MAX_ADMIN, PROFILS, estDetouree, estMarqueeIA } from "@/lib/depot";
import { liensPhotosPrivees, lireDepot } from "@/lib/depots";
import { formatPrix } from "@/lib/format";
import { lienTelephone } from "@/data/site";
import { detourageConfigure } from "@/lib/detourage";
import { DECORS, decorParDefaut, photoroomConfigure } from "@/lib/miseEnSituation";
import { dimensionsEnTexte } from "@/lib/publicationDirecte";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { lireVendeur, nomPublic, TICKETS_ILLIMITES } from "@/lib/vendeurs";
import { changerStatutDepot } from "../../../actions";
import s from "../../../admin.module.css";
import ActionsPhoto from "./ActionsPhoto";
import AjoutPhotos from "./AjoutPhotos";
import BoutonDetourage from "./BoutonDetourage";
import FichePublication from "./FichePublication";
import RelanceSituation from "./RelanceSituation";
import SupprimerDepot from "../SupprimerDepot";

// La génération d'une mise en situation peut durer une minute.
export const maxDuration = 120;

type Props = { params: Promise<{ id: string }> };

const dateHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });

export default async function PageDepot({ params }: Props) {
  await exigerAdmin();

  const depot = await lireDepot((await params).id);
  if (!depot) notFound();

  const [liens, univers, vendeur] = await Promise.all([
    liensPhotosPrivees([...depot.photosOrigine, ...depot.photosSituation]),
    getUnivers(),
    depot.vendeurId ? lireVendeur(depot.vendeurId) : undefined,
  ]);

  // Pour un dépôt publié : l'adresse de sa fiche sur le site.
  const fiche = depot.objetId
    ? (await supabaseAdmin().from("objets").select("slug, statut").eq("id", depot.objetId).maybeSingle()).data
    : null;

  const profil = PROFILS.find((p) => p.valeur === depot.profil)?.label ?? depot.profil;
  const [principale, ...autres] = depot.photosOrigine;
  // Une fois publié, l'objet a ses propres copies : les photos du dépôt ne se modifient plus.
  const modifiable = depot.statut === "nouveau";

  return (
    <div className={`container ${s.page}`}>
      <Link href="/admin" className={s.back}>
        ← Tous les dépôts
      </Link>
      <div>
        <h1 className={s.title}>{depot.titre}</h1>
        <p className={s.muted}>Reçu le {dateHeure.format(new Date(depot.creeLe))}</p>
      </div>

      <div className={s.detail}>
        <div className={s.column}>
          <div className={s.block}>
            <h2 className={s.subtitle}>Photos reçues</h2>
            {principale && liens[principale] && (
              <div className={s.photoBloc}>
                <a href={liens[principale]} target="_blank" rel="noreferrer" className={s.photoLarge}>
                  <Image
                    src={liens[principale]}
                    alt={estDetouree(principale) ? "Photo 1 détourée sur fond blanc" : "Photo principale envoyée par le professionnel"}
                    fill
                    unoptimized
                    sizes="(min-width: 900px) 45vw, 100vw"
                    className={s.photoImg}
                  />
                  {estMarqueeIA(principale) && <span className={s.badgeIA}>IA</span>}
                  {estDetouree(principale) && <span className={s.badgeIA}>Détourée</span>}
                </a>
                {modifiable && (
                  <ActionsPhoto
                    depotId={depot.id}
                    chemin={principale}
                    supprimable={autres.length > 0}
                    ia={estMarqueeIA(principale)}
                  />
                )}
              </div>
            )}
            {autres.length > 0 && (
              <div className={s.photos}>
                {autres.map(
                  (chemin, rang) =>
                    liens[chemin] && (
                      <div key={chemin} className={s.photoBloc}>
                        <a href={liens[chemin]} target="_blank" rel="noreferrer" className={s.photo}>
                          <Image
                            src={liens[chemin]}
                            alt={`Photo ${rang + 2} envoyée par le professionnel`}
                            fill
                            unoptimized
                            sizes="160px"
                            className={s.photoImg}
                          />
                          {estMarqueeIA(chemin) && <span className={s.badgeIA}>IA</span>}
                          {estDetouree(chemin) && <span className={s.badgeIA}>Détourée</span>}
                        </a>
                        {modifiable && (
                          <ActionsPhoto depotId={depot.id} chemin={chemin} promouvable ia={estMarqueeIA(chemin)} />
                        )}
                      </div>
                    ),
                )}
              </div>
            )}
            {modifiable && detourageConfigure && (
              <BoutonDetourage depotId={depot.id} dejaFait={depot.photosOrigine.some(estDetouree)} />
            )}
            {modifiable && depot.photosOrigine.length < PHOTOS_MAX_ADMIN && (
              <AjoutPhotos depotId={depot.id} places={PHOTOS_MAX_ADMIN - depot.photosOrigine.length} />
            )}
            <p className={s.muted}>
              Cliquer sur une photo l’ouvre en grand.
              {modifiable &&
                " La photo 1 est détourée sur fond blanc par le site dès la réception du dépôt (le vendeur ne la voit pas) : elle ouvrira la fiche. « Marquer IA » signale une image générée ailleurs (Lovable, Gemini…) : elle garde sa place et la fiche affichera la mention IA."}
            </p>
          </div>

          <div className={s.block}>
            <h2 className={s.subtitle}>Mise en situation</h2>
            <p className={depot.situationDemandee ? s.demandeSituation : s.muted}>
              {depot.situationDemandee
                ? "Le vendeur a demandé une mise en situation de l’objet."
                : "Le vendeur n’a pas demandé de mise en situation."}
            </p>
            <p className={s.muted}>
              {!photoroomConfigure
                ? "La génération n’est pas activée : la clé Photoroom (PHOTOROOM_API_KEY) n’est pas renseignée dans .env.local."
                : depot.iaStatut === "en_cours"
                  ? "Génération en cours. Rechargez la page dans un instant."
                  : depot.iaStatut === "echec"
                    ? `La dernière génération a échoué : ${depot.iaErreur ?? "motif inconnu"}`
                    : depot.photosSituation.length > 0
                      ? "Le décor est généré autour de l’objet de la photo principale. Vérifiez l’objet et la pièce avant de publier : comparez avec l’original et écartez tout meuble ou objet inventé."
                      : "Aucune image générée pour l’instant : elle n’est créée d’office que si le professionnel l’a demandée."}
            </p>
            {depot.photosSituation.length > 0 && (
              <div className={s.photos}>
                {depot.photosSituation.map(
                  (chemin, rang) =>
                    liens[chemin] && (
                      <div key={chemin} className={s.photoBloc}>
                        <a href={liens[chemin]} target="_blank" rel="noreferrer" className={s.photoTall}>
                          <Image
                            src={liens[chemin]}
                            alt={`Mise en situation ${rang + 1}`}
                            fill
                            unoptimized
                            sizes="200px"
                            className={s.photoImg}
                          />
                        </a>
                        {modifiable && <ActionsPhoto depotId={depot.id} chemin={chemin} />}
                      </div>
                    ),
                )}
              </div>
            )}
            {photoroomConfigure && depot.statut === "nouveau" && depot.iaStatut !== "en_cours" && (
              <RelanceSituation
                depotId={depot.id}
                decors={DECORS.map((decor) => ({ cle: decor.cle, label: decor.label }))}
                decorParDefaut={decorParDefaut(depot).cle}
                dejaFaite={depot.photosSituation.length > 0}
              />
            )}
          </div>

          <div className={s.block}>
            <h2 className={s.subtitle}>Le professionnel</h2>
            <div className={s.card}>
              <div className={s.cardTitle}>
                {depot.nom}
                {depot.societe ? ` — ${depot.societe}` : ""}
              </div>
              <div>
                {profil}
                {depot.ville ? ` · ${depot.ville}` : ""}
              </div>
              <a href={`mailto:${depot.email}`}>{depot.email}</a>
              <a href={lienTelephone(depot.telephone)}>{depot.telephone}</a>
              <div className={s.muted}>Prix souhaité : {formatPrix(depot.prixSouhaite)}</div>
              {vendeur ? (
                <div className={s.muted}>
                  Vendeur <Link href={`/admin/vendeurs/${vendeur.id}`}>{nomPublic(vendeur)}</Link> ·{" "}
                  {vendeur.compteTest
                    ? "compte de test, tickets illimités"
                    : TICKETS_ILLIMITES
                    ? "tickets illimités pour l’instant (aucun décompté)"
                    : `${vendeur.tickets} ticket${vendeur.tickets > 1 ? "s" : ""} (un sera décompté à la publication)`}
                </div>
              ) : (
                <div className={s.muted}>Dépôt reçu avant l’espace vendeur : aucun ticket décompté.</div>
              )}
            </div>
          </div>
        </div>

        <div className={s.column}>
          {depot.statut === "publie" && (
            <div className={s.status}>
              <h2 className={s.subtitle}>Publié sur le site</h2>
              {fiche ? (
                <>
                  <p>
                    {fiche.statut === "publie"
                      ? "La fiche est en ligne."
                      : `La fiche existe mais n’est plus visible (statut « ${fiche.statut} »).`}
                  </p>
                  <Button href={`/objets/${fiche.slug}`}>Voir la fiche</Button>
                  <p className={s.muted}>
                    Pour la corriger, modifier la ligne dans la table « objets » de Supabase. Pour la retirer du site,
                    utiliser « Supprimer l’objet du site » plus bas.
                  </p>
                </>
              ) : (
                <p>La fiche correspondante n’existe plus dans le catalogue.</p>
              )}
            </div>
          )}

          {depot.statut === "refuse" && (
            <div className={s.status}>
              <h2 className={s.subtitle}>Dépôt refusé</h2>
              {depot.noteInterne && <p>Note interne : {depot.noteInterne}</p>}
              <form action={changerStatutDepot}>
                <input type="hidden" name="id" value={depot.id} />
                <input type="hidden" name="statut" value="nouveau" />
                <Button type="submit" variant="inverse">
                  Remettre à traiter
                </Button>
              </form>
            </div>
          )}

          {depot.statut === "nouveau" && (
            <>
              <div className={s.block}>
                <h2 className={s.subtitle}>La fiche à publier</h2>
                <p className={s.muted}>
                  Préremplie avec la saisie du professionnel. Corrigez ce qu’il faut : rien n’est en ligne tant que
                  vous n’avez pas publié.
                </p>
              </div>
              <FichePublication
                depotId={depot.id}
                initiale={{
                  nom: depot.titre,
                  universSlug: depot.universSlug ?? "",
                  attributs: depot.attributs,
                  origine: depot.origine,
                  signature: depot.signature ?? "",
                  prix: depot.prixSouhaite,
                  histoire: depot.description,
                  dimensions: dimensionsEnTexte(depot),
                  etat: depot.etat,
                  marchandNom: depot.societe ?? depot.nom,
                  marchandVille: depot.ville ?? "",
                }}
                univers={univers.map((u) => ({ slug: u.slug, nom: u.nom, filtres: u.filtres }))}
                vendeur={vendeur ? nomPublic(vendeur) : undefined}
                photos={[
                  ...depot.photosOrigine.map((chemin) => ({
                    chemin,
                    lien: liens[chemin],
                    situation: estMarqueeIA(chemin),
                    cochee: true,
                  })),
                  // Mises en situation Photoroom, en secours : la plus récente n'est cochée d'office
                  // que si aucune image marquée IA (Lovable, Gemini…) n'a été ajoutée.
                  ...depot.photosSituation.map((chemin, rang) => ({
                    chemin,
                    lien: liens[chemin],
                    situation: true,
                    cochee: rang === 0 && !depot.photosOrigine.some(estMarqueeIA),
                  })),
                ]}
              />

              <form action={changerStatutDepot} className={s.refuse}>
                <input type="hidden" name="id" value={depot.id} />
                <input type="hidden" name="statut" value="refuse" />
                <label className={f.field}>
                  <span>
                    Refuser ce dépôt <span className={f.optional}>(note interne facultative)</span>
                  </span>
                  <textarea name="note" rows={2} maxLength={2000} />
                </label>
                <Button type="submit" variant="secondary">
                  Refuser ce dépôt
                </Button>
              </form>
            </>
          )}

          <div className={s.zoneSuppression}>
            <h2 className={s.subtitle}>{depot.statut === "publie" ? "Supprimer l’objet" : "Supprimer le dépôt"}</h2>
            <p className={s.muted}>
              {depot.statut === "publie"
                ? "L’objet disparaît du site, des favoris des acheteurs et de cette liste, avec ses photos. Le ticket déjà décompté n’est pas rendu au vendeur."
                : "Le dépôt et ses photos sont effacés. S’il venait de l’espace vendeur, le ticket réservé redevient disponible."}{" "}
              Suppression définitive.
            </p>
            <SupprimerDepot
              depotId={depot.id}
              titre={depot.titre}
              statut={depot.statut}
              ensuite={depot.statut === "nouveau" ? "/admin" : `/admin?statut=${depot.statut}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
