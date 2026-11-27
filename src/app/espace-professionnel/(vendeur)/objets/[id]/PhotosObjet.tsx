"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ImagePlus } from "lucide-react";
import f from "@/components/ui/form.module.css";
import { FORMATS_PHOTO, STOCKAGE_PHOTOS } from "@/lib/depot";
import { alleger } from "@/lib/imagesNavigateur";
import { estRedirection } from "@/lib/redirection";
import { supabase } from "@/lib/supabase";
import type { PhotoObjet } from "@/lib/types";
import {
  confirmerAjoutPhotosObjet,
  mettrePhotoEnPremier,
  preparerAjoutPhotosObjet,
  supprimerPhotoObjet,
  type Reponse,
} from "../../../actionsObjets";
import s from "../../../vendeur.module.css";

type Props = {
  objetId: string;
  photos: PhotoObjet[];
  max: number;
  /** Faux pour un objet vendu. */
  modifiable: boolean;
};

/** Les photos de l'objet : ajout, suppression, choix de la première. Chaque changement est aussitôt en ligne. */
export default function PhotosObjet({ objetId, photos, max, modifiable }: Props) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [avancement, setAvancement] = useState("");
  const [enCours, demarrer] = useTransition();
  const router = useRouter();
  const places = max - photos.length;

  const lancer = (action: () => Promise<Reponse>) =>
    demarrer(async () => {
      setErreur(null);
      try {
        const reponse = await action();
        if (reponse.ok) router.refresh();
        else setErreur(reponse.message);
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setErreur("Le serveur n’a pas répondu. Rechargez la page et réessayez.");
      }
    });

  const ajouter = (liste: File[]) =>
    lancer(async () => {
      if (liste.length > places) {
        return { ok: false, message: `Vous pouvez encore ajouter ${places} photo${places > 1 ? "s" : ""}.` };
      }
      setAvancement("Préparation…");
      const fichiers = await Promise.all(liste.map(alleger));
      const preparation = await preparerAjoutPhotosObjet(
        objetId,
        fichiers.map((fichier) => ({ type: fichier.type, taille: fichier.size })),
      );
      if (!preparation.ok) return preparation;

      const stockage = supabase().storage.from(STOCKAGE_PHOTOS);
      for (const [rang, envoi] of preparation.envois.entries()) {
        setAvancement(`Envoi de la photo ${rang + 1} sur ${fichiers.length}…`);
        const { error } = await stockage.uploadToSignedUrl(envoi.chemin, envoi.jeton, fichiers[rang], {
          contentType: fichiers[rang].type,
        });
        if (error) return { ok: false, message: "Une photo n’a pas pu être envoyée. Vérifiez votre connexion et réessayez." };
      }
      setAvancement("Enregistrement…");
      const reponse = await confirmerAjoutPhotosObjet(
        objetId,
        preparation.envois.map((envoi) => envoi.chemin),
      );
      setAvancement("");
      return reponse;
    });

  return (
    <div className={s.photosBloc}>
      <div className={s.photos}>
        {photos.map((photo, rang) => (
          <div key={photo.src} className={s.photoCase}>
            <a href={photo.src} target="_blank" rel="noreferrer" className={s.photo}>
              <Image src={photo.src} alt={photo.alt ?? `Photo ${rang + 1}`} fill unoptimized sizes="180px" className={s.photoImg} />
              {photo.miseEnSituation && <span className={s.photoBadge}>Mise en situation</span>}
            </a>
            {modifiable && (
              <div className={s.photoActions}>
                {rang === 0 ? (
                  <span className={s.ligneMeta}>Photo principale</span>
                ) : (
                  <button
                    type="button"
                    className={s.lienBouton}
                    disabled={enCours}
                    onClick={() => lancer(() => mettrePhotoEnPremier(objetId, photo.src))}
                  >
                    Mettre en premier
                  </button>
                )}
                {photos.length > 1 && (
                  <button
                    type="button"
                    className={s.lienBouton}
                    disabled={enCours}
                    onClick={() => {
                      if (window.confirm("Supprimer cette photo ? Elle disparaît aussitôt de la fiche.")) {
                        lancer(() => supprimerPhotoObjet(objetId, photo.src));
                      }
                    }}
                  >
                    Supprimer
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {modifiable && places > 0 && (
        <label className={s.ajout} aria-disabled={enCours}>
          <ImagePlus size={18} strokeWidth={1.5} aria-hidden="true" />
          <span>{enCours && avancement ? avancement : "Ajouter des photos"}</span>
          <input
            type="file"
            accept={Object.keys(FORMATS_PHOTO).join(",")}
            multiple
            disabled={enCours}
            className="visually-hidden"
            onChange={(evenement) => {
              const liste = Array.from(evenement.target.files ?? []);
              evenement.target.value = "";
              if (liste.length > 0) ajouter(liste);
            }}
          />
        </label>
      )}
      {erreur && (
        <p className={f.error} role="alert">
          {erreur}
        </p>
      )}
    </div>
  );
}
