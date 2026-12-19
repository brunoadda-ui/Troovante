"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LoaderCircle, Trash2 } from "lucide-react";
import { supprimerVendeur } from "../../actionsVendeurs";
import s from "../../admin.module.css";

/** Bouton « Supprimer définitivement » d'un vendeur refusé ou en attente, avec confirmation. */
export default function SupprimerVendeur({ vendeurId, nom, email }: { vendeurId: string; nom: string; email: string }) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const router = useRouter();

  const supprimer = () => {
    const question = `Supprimer définitivement « ${nom} » (${email}) ?\n\nSa fiche, son compte de connexion, sa boutique et ses justificatifs seront effacés.\n\nCette suppression ne peut pas être annulée.`;
    if (!window.confirm(question)) return;
    demarrer(async () => {
      setErreur(null);
      try {
        const resultat = await supprimerVendeur(vendeurId);
        if (resultat.ok) router.push("/admin/vendeurs");
        else setErreur(resultat.message);
      } catch {
        setErreur("Le serveur n’a pas répondu. Rechargez la page et réessayez.");
      }
    });
  };

  return (
    <div className={s.supprimer}>
      <button type="button" className={s.supprimerBouton} onClick={supprimer} disabled={enCours}>
        {enCours ? (
          <LoaderCircle size={16} strokeWidth={1.75} aria-hidden="true" className={s.tourne} />
        ) : (
          <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
        )}
        {enCours ? "Suppression…" : "Supprimer définitivement"}
      </button>
      {erreur && (
        <p className={s.supprimerErreur} role="alert">
          {erreur}
        </p>
      )}
    </div>
  );
}
