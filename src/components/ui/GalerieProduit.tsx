"use client";

import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import FavoriButton from "@/components/Favoris/FavoriButton";
import Photo from "@/components/ui/Photo";
import PromoBadge from "@/components/ui/PromoBadge";
import type { PhotoObjet } from "@/lib/types";
import s from "./galerie-produit.module.css";

type Props = {
  photos: PhotoObjet[];
  /** Nom de l'objet : texte de remplacement des photos qui n'en ont pas. */
  nom: string;
  /** Identifiant de l'objet, pour le bouton favori. */
  slug: string;
  /** Page où ramène la flèche de retour (l'univers de l'objet). */
  retour: string;
  /** Photo affichée au départ (0 = la principale). */
  depart?: number;
  onChangement?: (rang: number) => void;
};

const TAILLE_GRANDE = "(min-width: 800px) 40vw, 100vw";

/**
 * Galerie de la fiche produit, d'après le composant « Product Image Card » :
 * une carte arrondie avec en-tête (retour, favori), vignettes en colonne
 * à gauche (en bande sous la photo sur téléphone), grande photo avec flèches
 * précédente / suivante, et flèches du clavier.
 */
export default function GalerieProduit({ photos, nom, slug, retour, depart = 0, onChangement }: Props) {
  const [rang, setRang] = useState(depart);
  // Proportions (largeur / hauteur) de chaque photo, lues à son chargement : le cadre de la
  // grande photo prend la forme de la photo affichée, sans bandes sur les côtés ni bord coupé.
  const [formes, setFormes] = useState<Record<number, number>>({});
  const noterForme = (i: number) => (e: SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth: l, naturalHeight: h } = e.currentTarget;
    if (l && h) setFormes((f) => (f[i] === l / h ? f : { ...f, [i]: l / h }));
  };
  const vignettes = useRef<(HTMLButtonElement | null)[]>([]);
  const total = photos.length;

  const aller = (cible: number) => {
    const suivant = (cible + total) % total;
    setRang(suivant);
    onChangement?.(suivant);
    // La vignette active reste visible quand la colonne défile.
    vignettes.current[suivant]?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  };

  // Flèches gauche / droite du clavier, sauf pendant la saisie dans un champ (formulaire de demande…).
  useEffect(() => {
    if (total < 2) return;
    const touche = (e: KeyboardEvent) => {
      const cible = e.target as HTMLElement | null;
      if (cible?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (e.key === "ArrowLeft") aller(rang - 1);
      if (e.key === "ArrowRight") aller(rang + 1);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rang, total]);

  const affichee = photos[rang];
  const plusieurs = total > 1;

  return (
    <div className={s.carte}>
      <div className={s.entete}>
        <Link href={retour} className={s.rond} aria-label="Retour">
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
        </Link>
        <FavoriButton slug={slug} nom={nom} className={s.rond} />
      </div>

      <hr className={s.separateur} />

      <div className={s.contenu} data-seule={!plusieurs}>
        {plusieurs && (
          <div className={s.vignettes} role="group" aria-label="Choisir une photo">
            {photos.map((photo, i) => (
              <button
                key={photo.src}
                ref={(el) => {
                  vignettes.current[i] = el;
                }}
                type="button"
                className={s.vignette}
                aria-pressed={i === rang}
                aria-label={`Photo ${i + 1} sur ${total}${photo.miseEnSituation ? " (mise en situation)" : ""}`}
                onClick={() => aller(i)}
              >
                {/* La vignette prend la forme de sa photo : ni bande autour, ni bord coupé. */}
                <Image src={photo.src} alt="" width={200} height={200} sizes="200px" className={s.vignettePhoto} />
              </button>
            ))}
          </div>
        )}

        <div className={s.principale}>
          <div className={s.cadre} style={formes[rang] ? { aspectRatio: String(formes[rang]) } : undefined}>
            {total === 0 ? (
              <Photo alt={nom} legende="Photo à venir" sizes={TAILLE_GRANDE} className={s.grande} />
            ) : (
              /* Toutes les grandes photos sont chargées d'avance : le passage de l'une à l'autre est immédiat. */
              photos.map((photo, i) => (
                <div key={photo.src} className={s.calque} data-visible={i === rang} aria-hidden={i !== rang}>
                  <Photo src={photo.src} alt={photo.alt ?? nom} sizes={TAILLE_GRANDE} priority={i === 0} entiere className={s.grande} onLoad={noterForme(i)} />
                </div>
              ))
            )}

            {affichee?.miseEnSituation && (
              <span className={s.etiquette}>
                <PromoBadge>Mise en situation</PromoBadge>
              </span>
            )}

            {plusieurs && (
              <div className={s.fleches}>
                <button type="button" className={s.fleche} onClick={() => aller(rang - 1)} aria-label="Photo précédente">
                  <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
                </button>
                <button type="button" className={s.fleche} onClick={() => aller(rang + 1)} aria-label="Photo suivante">
                  <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Mention sous la grande photo quand elle est générée par l'IA. Sa place reste réservée
              pour les autres photos : rien ne saute en changeant de photo. */}
          {photos.some((photo) => photo.miseEnSituation) && (
            <p className={s.note} data-visible={Boolean(affichee?.miseEnSituation)} aria-hidden={!affichee?.miseEnSituation}>
              Vous consultez une mise en situation générée par l’IA, seules les photos originales font foi.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
