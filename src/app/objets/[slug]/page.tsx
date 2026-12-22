import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Heart } from "lucide-react";
import DemandeObjet from "@/components/Demande/DemandeObjet";
import ObjetCard from "@/components/ObjetCard/ObjetCard";
import AvatarMarchand from "@/components/ui/AvatarMarchand";
import ContactMarchand from "@/components/ui/ContactMarchand";
import DisclosureRow from "@/components/ui/DisclosureRow";
import { site } from "@/data/site";
import { getDuMemeMarchand, getObjetParSlug, versCarte } from "@/lib/catalogue";
import { UNIVERS_CREATIONS, lireCreation, trouverSpecialite } from "@/lib/creation";
import { cleSous, urlListe, urlOption, valeurSous } from "@/lib/filtres";
import { nombreDeFavoris } from "@/lib/acheteurs";
import { formatPrix } from "@/lib/format";
import { lienBoutique } from "@/lib/liensVendeur";
import { lienTalent } from "@/lib/talents";
import GalerieProduit from "@/components/ui/GalerieProduit";
import s from "./objet.module.css";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const objet = await getObjetParSlug(slug);
  if (!objet) return {};
  const exemplaires = lireCreation(objet.attributs)?.exemplaires || "Pièce unique";
  const description =
    objet.histoire?.split("\n")[0] ?? `${objet.nom} — ${objet.origine}. ${exemplaires}, vérifiée par nos experts.`;
  return { title: objet.nom, description };
}

export default async function PageObjet({ params }: Props) {
  const { slug } = await params;
  const objet = await getObjetParSlug(slug);
  if (!objet) notFound();

  const prix = formatPrix(objet.prix);
  const [duMemeMarchand, favoris] = await Promise.all([getDuMemeMarchand(objet, 500), nombreDeFavoris(objet.slug)]);

  // Fil d'Ariane : univers, puis la première caractéristique de l'objet (sa catégorie).
  const groupe = objet.univers.filtres[0];
  const categorie = groupe ? objet.attributs[groupe.cle]?.[0] : undefined;
  // Sa sous-catégorie, quand la catégorie en a (Galerie d’art / Peinture / Huile).
  const precisionsPossibles = (categorie && groupe?.sousOptions?.[categorie]) || [];
  const precision = groupe
    ? objet.attributs[cleSous(groupe.cle)]?.find((p) => precisionsPossibles.includes(p))
    : undefined;

  // Pièce déposée par un créateur : technique et nombre d'exemplaires.
  const creation = lireCreation(objet.attributs);
  // Hors des menus d'objets, le fil d'Ariane passe par le menu Talents.
  const talent = objet.universSlug === UNIVERS_CREATIONS && creation ? trouverSpecialite(creation.specialite) : undefined;

  const provenance = [
    objet.origine,
    creation?.exemplaires,
    objet.signature,
    objet.marchand && [objet.marchand.nom, objet.marchand.ville].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");

  const rubriques = [
    { titre: "Histoire de l’objet", texte: objet.histoire },
    { titre: "Matières et technique", texte: creation?.technique },
    { titre: "Dimensions et poids", texte: objet.dimensions },
    { titre: "État", texte: objet.etat },
    { titre: "Livraison et retours", texte: objet.livraison ?? site.livraisonParDefaut },
  ].filter((rubrique): rubrique is { titre: string; texte: string } => Boolean(rubrique.texte));

  return (
    <>
      <nav className={`container ${s.breadcrumb}`} aria-label="Fil d’Ariane">
        <Link href="/">Accueil</Link>
        <span> / </span>
        {talent ? (
          <>
            <Link href={lienTalent()} className={s.breadcrumbStep}>
              Talents
            </Link>
            <span> / </span>
            <Link href={lienTalent(talent.categorie.slug)} className={s.breadcrumbStep}>
              {talent.categorie.pluriel}
            </Link>
            <span> / </span>
            <Link href={lienTalent(talent.categorie.slug, talent.sous.slug)} className={s.breadcrumbStep}>
              {talent.sous.nom}
            </Link>
          </>
        ) : (
          <Link href={`/univers/${objet.univers.slug}`} className={s.breadcrumbStep}>
            {objet.univers.nom}
          </Link>
        )}
        <span> / </span>
        {groupe && categorie && (
          <>
            <Link href={urlOption(objet.univers.slug, groupe.cle, categorie)} className={s.breadcrumbStep}>
              {categorie}
            </Link>
            <span> / </span>
          </>
        )}
        {groupe && categorie && precision && (
          <>
            <Link
              href={urlListe(`/univers/${objet.univers.slug}`, {
                selection: { [cleSous(groupe.cle)]: [valeurSous(categorie, precision)] },
              })}
              className={s.breadcrumbStep}
            >
              {precision}
            </Link>
            <span> / </span>
          </>
        )}
        <span className={s.breadcrumbCurrent}>{objet.nomCourt ?? objet.nom}</span>
      </nav>

      <div className={`container ${s.layout}`}>
        <div className={s.gallery}>
          {/* La clé repart de zéro quand on passe d'un objet à un autre. */}
          <GalerieProduit
            key={objet.slug}
            photos={objet.photos}
            nom={objet.nom}
            slug={objet.slug}
            retour={
              talent
                ? objet.marchand
                  ? lienBoutique(objet.marchand.slug)
                  : lienTalent(talent.categorie.slug, talent.sous.slug)
                : `/univers/${objet.univers.slug}`
            }
          />
          {/* Compteur des personnes, avec ou sans compte, qui ont mis l'objet en favori ; caché à 0. */}
          {favoris > 0 && (
            <p className={s.favoris}>
              <Heart size={14} strokeWidth={2} aria-hidden="true" fill="currentColor" />
              {favoris === 1 ? "1 personne a ajouté cet objet à ses favoris" : `${favoris} personnes ont ajouté cet objet à leurs favoris`}
            </p>
          )}
        </div>

        <div className={s.colonne}>
          {/* Colonne d'achat : un cadre compact, aux mêmes contours que la carte des photos. */}
          <div className={s.details}>
            <div className={s.heading}>
              <h1 className={s.title}>{objet.nom}</h1>
              <div className={s.provenance}>{provenance}</div>
            </div>

            <div className={s.priceBlock}>
              <div className={s.price}>{prix}</div>
              <div className={s.priceNote}>
                Hors frais de livraison · Paiement en 3 fois possible
              </div>
            </div>

            {/* Histoire, dimensions, état… juste sous le prix. */}
            <div className={s.rubriques}>
              {rubriques.map((rubrique, i) => (
                <DisclosureRow key={rubrique.titre} label={rubrique.titre} defaultOpen={i === 0}>
                  {rubrique.texte.split(/\n\s*\n/).map((paragraphe) => (
                    <p key={paragraphe}>{paragraphe}</p>
                  ))}
                </DisclosureRow>
              ))}
            </div>

            <div className={s.actions}>
              <DemandeObjet slug={objet.slug} nom={objet.nom} prix={prix} />
            </div>
          </div>

          {/* Le marchand : photo, nom et coordonnées. Le lien du nom couvre toute la carte et mène
              à sa boutique ; le téléphone et l'e-mail gardent leur propre lien. */}
          {objet.marchand && (
            <div className={s.marchand}>
              <AvatarMarchand nom={objet.marchand.nom} photo={objet.marchand.photo} taille={48} />
              <span className={s.marchandTexte}>
                <Link href={lienBoutique(objet.marchand.slug)} className={s.marchandNom}>
                  {objet.marchand.nom}
                </Link>
                <ContactMarchand marchand={objet.marchand} />
              </span>
              <ChevronRight size={20} strokeWidth={1.5} aria-hidden="true" className={s.marchandFleche} />
            </div>
          )}
        </div>
      </div>

      {duMemeMarchand.length > 0 ? (
        <section className={`container ${s.related}`}>
          <h2 className={s.h2}>{talent ? "Du même créateur" : "Du même marchand"}</h2>
          <div className={s.relatedGrid}>
            {duMemeMarchand.slice(0, 4).map((autre) => (
              <ObjetCard
                key={autre.slug}
                objet={versCarte(autre, true)}
                ratio="4 / 5"
                sizes="(min-width: 1024px) 25vw, 50vw"
                favori
                tuile
              />
            ))}
          </div>
        </section>
      ) : (
        <div className={s.related} />
      )}
    </>
  );
}
