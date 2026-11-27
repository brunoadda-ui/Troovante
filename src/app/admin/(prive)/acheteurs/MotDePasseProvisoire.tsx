"use client";

import { useState, useTransition } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import { LIEN_CONNEXION_ACHETEUR } from "@/lib/liensAcheteur";
import { motDePasseProvisoire, type ReponseMotDePasse } from "../../actionsAcheteurs";
import s from "../../admin.module.css";

/** Bouton « Créer un mot de passe provisoire » de la fiche d'un acheteur. */
export default function MotDePasseProvisoire({ acheteurId }: { acheteurId: string }) {
  const [reponse, setReponse] = useState<ReponseMotDePasse | null>(null);
  const [copie, setCopie] = useState(false);
  const [enCours, demarrer] = useTransition();

  const creer = () => {
    if (!window.confirm("Créer un mot de passe provisoire ? L’ancien mot de passe cessera aussitôt de fonctionner.")) return;
    demarrer(async () => {
      try {
        setReponse(await motDePasseProvisoire(acheteurId));
      } catch {
        setReponse({ ok: false, message: "Le serveur n’a pas répondu. Rechargez la page et réessayez." });
      }
    });
  };

  if (reponse?.ok) {
    const message = [
      "Bonjour,",
      "",
      "Voici un mot de passe provisoire pour votre compte TROOVANTE :",
      "",
      `Adresse : ${window.location.origin}${LIEN_CONNEXION_ACHETEUR}`,
      `E-mail : ${reponse.email}`,
      `Mot de passe provisoire : ${reponse.motDePasse}`,
      "",
      "Une fois connecté, changez-le dans « Mon compte ».",
      "",
      "À très bientôt,",
      "L’équipe TROOVANTE",
    ].join("\n");

    return (
      <div className={s.codeBloc} role="status">
        <p className={s.muted}>Mot de passe provisoire de {reponse.email}</p>
        <p className={s.codeValeur}>{reponse.motDePasse}</p>
        <p>Notez-le ou envoyez-le maintenant : il ne sera plus affiché.</p>
        <div className={s.photoActions}>
          <button
            type="button"
            className={s.photoAction}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(message);
                setCopie(true);
              } catch {
                setCopie(false);
              }
            }}
          >
            {copie ? "Message copié" : "Copier un message prêt à envoyer"}
          </button>
        </div>
        <pre className={s.codeMessage}>{message}</pre>
      </div>
    );
  }

  return (
    <>
      {reponse && !reponse.ok && (
        <p className={f.error} role="alert">
          {reponse.message}
        </p>
      )}
      <div>
        <Button variant="secondary" onClick={creer} disabled={enCours}>
          {enCours ? "Création…" : "Créer un mot de passe provisoire"}
        </Button>
      </div>
    </>
  );
}
