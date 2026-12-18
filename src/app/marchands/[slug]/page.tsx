import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import ObjetCard from "@/components/ObjetCard/ObjetCard";
import AvatarMarchand from "@/components/ui/AvatarMarchand";
import { getBoutique, versCarte } from "@/lib/catalogue";
import { compter } from "@/lib/format";
import { resumeTalents } from "@/lib/talents";
import s from "./boutique.module.css";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const boutique = await getBoutique(slug);
  if (!boutique) return {};
  const { marchand } = boutique;
  return {
    title: marchand.nom,
    description: marchand.presentation ?? `Les objets de ${marchand.nom} sur TROOVANTE.`,
  };
}

/** Page publique d'un marchand : son nom, son adresse, sa présentation et tous ses objets en vente. */
export default async function PageBoutique({ params }: Props) {
  const { slug } = await params;
  const boutique = await getBoutique(slug);
  if (!boutique) notFound();
  const { marchand, objets } = boutique;
  const adresse = marchand.adresse || marchand.ville;
  const talents = resumeTalents(marchand.talents);

  return (
    <div className={`container ${s.page}`}>
      <nav className={s.breadcrumb} aria-label="Fil d’Ariane">
        <Link href="/">Accueil</Link>
        <span> / </span>
        <span className={s.breadcrumbCurrent}>{marchand.nom}</span>
      </nav>

      <header className={s.entete}>
        <div className={s.identite}>
          <AvatarMarchand nom={marchand.nom} photo={marchand.photo} taille={72} />
          <div>
            <h1 className={s.titre}>{marchand.nom}</h1>
            {talents && <p className={s.talents}>{talents}</p>}
          </div>
        </div>
        {adresse && (
          <p className={s.adresse}>
            <MapPin size={16} strokeWidth={1.5} aria-hidden="true" />
            {adresse}
          </p>
        )}
        {marchand.presentation && <p className={s.presentation}>{marchand.presentation}</p>}
      </header>

      <h2 className={s.sousTitre}>{compter(objets.length, "objet en vente", "objets en vente")}</h2>
      {objets.length > 0 ? (
        <div className={s.grille}>
          {objets.map((objet) => (
            <ObjetCard
              key={objet.slug}
              objet={versCarte(objet, true)}
              ratio="4 / 5"
              sizes="(min-width: 1024px) 25vw, 50vw"
              favori
            />
          ))}
        </div>
      ) : (
        <p className={s.vide}>Ce marchand n’a pas d’objet en vente pour le moment.</p>
      )}
    </div>
  );
}
