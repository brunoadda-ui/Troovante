"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ImagePlus } from "lucide-react";
import AvatarMarchand from "@/components/ui/AvatarMarchand";
import f from "@/components/ui/form.module.css";
import { FORMATS_PHOTO, STOCKAGE_PHOTOS } from "@/lib/depot";
import { alleger } from "@/lib/imagesNavigateur";
import { estRedirection } from "@/lib/redirection";
import { supabase } from "@/lib/supabase";
import { confirmerPhotoProfil, preparerPhotoProfil, supprimerPhotoProfil, type ReponsePhoto } from "../../actionsReglages";
import s from "./reglages.module.css";

type Props = { nom: string; photo?: string };

/** Photo de profil de la boutique : envoi, remplacement, suppression. Chaque changement est aussitôt en ligne. */
export default function PhotoProfil({ nom, photo }: Props) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [avancement, setAvancement] = useState("");
  const [enCours, demarrer] = useTransition();
  const router = useRouter();

  const lancer = (action: () => Promise<ReponsePhoto>) =>
    demarrer(async () => {
      setErreur(null);
      try {
        const reponse = await action();
        if (reponse.ok) router.refresh();
        else setErreur(reponse.message);
      } catch (probleme) {
        if (estRedirection(probleme)) throw probleme;
        setErreur("Le serveur n’a pas répondu. Rechargez la page et réessayez.");
      } finally {
        setAvancement("");
      }
    });

  const envoyer = (original: File) =>
    lancer(async () => {
      setAvancement("Préparation…");
      const fichier = await alleger(original);
      const preparation = await preparerPhotoProfil({ type: fichier.type, taille: fichier.size });
      if (!preparation.ok) return preparation;
      setAvancement("Envoi…");
      const { error } = await supabase()
        .storage.from(STOCKAGE_PHOTOS)
        .uploadToSignedUrl(preparation.chemin, preparation.jeton, fichier, { contentType: fichier.type });
      if (error) return { ok: false, message: "La photo n’a pas pu être envoyée. Vérifiez votre connexion et réessayez." };
      setAvancement("Enregistrement…");
      return confirmerPhotoProfil(preparation.chemin);
    });

  return (
    <div className={s.photoProfil}>
      <AvatarMarchand nom={nom} photo={photo} taille={72} />
      <div className={s.photoProfilActions}>
        <label className={s.lienAction} aria-disabled={enCours}>
          <ImagePlus size={16} strokeWidth={1.5} aria-hidden="true" />
          <span>{enCours && avancement ? avancement : photo ? "Changer la photo" : "Ajouter une photo de profil"}</span>
          <input
            type="file"
            accept={Object.keys(FORMATS_PHOTO).join(",")}
            disabled={enCours}
            hidden
            onChange={(evenement) => {
              const fichier = evenement.target.files?.[0];
              evenement.target.value = "";
              if (fichier) envoyer(fichier);
            }}
          />
        </label>
        {photo && (
          <button
            type="button"
            className={s.lienAction}
            disabled={enCours}
            onClick={() => {
              if (window.confirm("Supprimer la photo de profil ? Vos initiales s’afficheront à la place.")) {
                lancer(supprimerPhotoProfil);
              }
            }}
          >
            Supprimer
          </button>
        )}
        <span className={f.hint}>
          Votre logo ou une photo de la boutique (JPEG, PNG ou WebP). Elle s’affiche en rond sous la fiche de vos objets
          et sur votre page boutique.
        </span>
        {erreur && (
          <p className={f.error} role="alert">
            {erreur}
          </p>
        )}
      </div>
    </div>
  );
}
