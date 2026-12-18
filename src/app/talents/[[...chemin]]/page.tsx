import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import AvatarMarchand from "@/components/ui/AvatarMarchand";
import { getTalents, type Talent } from "@/lib/catalogue";
import { compter } from "@/lib/format";
import { TALENTS, cleTalent, lienTalent, metiers, type CategorieTalent, type SousCategorieTalent } from "@/lib/talents";
import s from "./talents.module.css";

type Props = { params: Promise<{ chemin?: string[] }> };

type Selection = { categorie?: CategorieTalent; sous?: SousCategorieTalent };

/** /talents, /talents/artiste ou /talents/artiste/peinture ; toute autre adresse n'existe pas. */
function lireChemin(chemin: string[] = []): Selection | undefined {
  if (chemin.length > 2) return undefined;
  const [slugCategorie, slugSous] = chemin;
  if (!slugCategorie) return {};
  const categorie = TALENTS.find((c) => c.slug === slugCategorie);
  if (!categorie) return undefined;
  if (!slugSous) return { categorie };
  const sous = categorie.sous.find((x) => x.slug === slugSous);
  return sous ? { categorie, sous } : undefined;
}

const titre = ({ categorie, sous }: Selection) => sous?.nom ?? categorie?.pluriel ?? "Talents";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const selection = lireChemin((await params).chemin);
  if (!selection) return {};
  return {
    title: selection.categorie && !selection.sous ? `${selection.categorie.pluriel} — Talents` : titre(selection),
    description: "Les artistes, créateurs et artisans d’art présents sur TROOVANTE.",
  };
}

/** Les talents qui correspondent à la page : tous, ceux d'une catégorie, ou ceux d'une spécialité. */
function retenir(talents: Talent[], { categorie, sous }: Selection): Talent[] {
  if (!categorie) return talents;
  return talents.filter(({ marchand }) =>
    (marchand.talents ?? []).some((cle) =>
      sous ? cle === cleTalent(categorie.slug, sous.slug) : cle.startsWith(`${categorie.slug}/`),
    ),
  );
}

/** Message d'une liste encore vide : « Bientôt nos premiers talents en céramique. » */
function messageVide({ categorie, sous }: Selection): string {
  if (sous) return `Bientôt nos premiers talents en ${sous.nom.toLocaleLowerCase("fr-FR")}.`;
  if (categorie) return `Bientôt nos premiers ${categorie.pluriel.toLocaleLowerCase("fr-FR")}.`;
  return "Bientôt nos premiers talents.";
}

/**
 * Annuaire des talents : des boutiques, pas des objets. Chaque carte montre
 * la personne (photo de profil, nom, métier, ville) et deux de ses créations,
 * et mène à sa page boutique.
 */
export default async function PageTalents({ params }: Props) {
  const selection = lireChemin((await params).chemin);
  if (!selection) notFound();
  const { categorie, sous } = selection;
  const talents = retenir(await getTalents(), selection);

  return (
    <div className={`container ${s.page}`}>
      <nav className={s.breadcrumb} aria-label="Fil d’Ariane">
        <Link href="/">Accueil</Link>
        <span> / </span>
        {categorie ? <Link href={lienTalent()}>Talents</Link> : <span className={s.courant}>Talents</span>}
        {categorie && (
          <>
            <span> / </span>
            {sous ? (
              <Link href={lienTalent(categorie.slug)}>{categorie.pluriel}</Link>
            ) : (
              <span className={s.courant}>{categorie.pluriel}</span>
            )}
          </>
        )}
        {sous && (
          <>
            <span> / </span>
            <span className={s.courant}>{sous.nom}</span>
          </>
        )}
      </nav>

      <header className={s.entete}>
        <h1 className={s.titre}>{titre(selection)}</h1>
        <p className={s.intro}>
          {categorie
            ? `${categorie.pluriel}${sous ? ` · ${sous.nom}` : ""} : des femmes et des hommes qui créent eux-mêmes les pièces qu’ils vendent.`
            : "Artistes, créateurs et artisans d’art : des femmes et des hommes qui créent eux-mêmes les pièces qu’ils vendent."}
        </p>
      </header>

      {/* Navigation : les trois catégories, puis les spécialités de la catégorie ouverte. */}
      <div className={s.filtres}>
        <div className={s.pastilles} role="group" aria-label="Catégories de talents">
          <Link href={lienTalent()} className={s.pastille} aria-current={!categorie ? "page" : undefined}>
            Tous
          </Link>
          {TALENTS.map((c) => (
            <Link
              key={c.slug}
              href={lienTalent(c.slug)}
              className={s.pastille}
              aria-current={categorie?.slug === c.slug ? "page" : undefined}
            >
              {c.pluriel}
            </Link>
          ))}
        </div>
        {categorie && (
          <div className={s.pastilles} role="group" aria-label={`Spécialités : ${categorie.pluriel}`}>
            {categorie.sous.map((x) => (
              <Link
                key={x.slug}
                href={lienTalent(categorie.slug, x.slug)}
                className={`${s.pastille} ${s.pastilleFine}`}
                aria-current={sous?.slug === x.slug ? "page" : undefined}
              >
                {x.nom}
              </Link>
            ))}
          </div>
        )}
      </div>

      {talents.length > 0 ? (
        <>
          <h2 className={s.nombre}>{compter(talents.length, "talent", "talents")}</h2>
          <div className={s.grille}>
            {talents.map((talent) => (
              <CarteTalent key={talent.marchand.id} talent={talent} categorie={categorie?.slug} sous={sous?.slug} />
            ))}
          </div>
        </>
      ) : (
        <p className={s.vide}>{messageVide(selection)}</p>
      )}
    </div>
  );
}

function CarteTalent({
  talent: { marchand, creations },
  categorie,
  sous,
}: {
  talent: Talent;
  categorie?: string;
  sous?: string;
}) {
  // Deux photos : d'abord les créations de la catégorie ou de la spécialité affichée, puis les plus récentes.
  const debut = categorie ? `${categorie}/${sous ?? ""}` : "";
  const deLaPage = (c: Talent["creations"][number]) => Boolean(c.specialite?.startsWith(debut));
  const photos = [...creations.filter(deLaPage), ...creations.filter((c) => !deLaPage(c))]
    .slice(0, 2)
    .map((c) => c.photo);
  // Sur une page de catégorie, le métier affiché est celui de cette catégorie.
  const metier = metiers(marchand.talents, categorie).join(" · ");
  return (
    <Link href={`/marchands/${marchand.slug}`} className={s.carte}>
      <div className={s.creations} data-nombre={Math.max(photos.length, 1)}>
        {photos.length > 0 ? (
          photos.map((src) => (
            <div key={src} className={s.creation}>
              <Image src={src} alt="" fill sizes="(min-width: 1024px) 15vw, 40vw" className={s.creationImg} />
            </div>
          ))
        ) : (
          <div className={`${s.creation} ${s.creationVide}`}>Créations à venir</div>
        )}
      </div>
      <div className={s.identite}>
        <AvatarMarchand nom={marchand.nom} photo={marchand.photo} taille={48} />
        <div className={s.textes}>
          <span className={s.nom}>{marchand.nom}</span>
          {metier && <span className={s.metier}>{metier}</span>}
          {marchand.ville && (
            <span className={s.ville}>
              <MapPin size={13} strokeWidth={1.5} aria-hidden="true" />
              {marchand.ville}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
