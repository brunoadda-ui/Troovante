"use client";

import { useState } from "react";
import { LIEN_CONNEXION_VENDEUR } from "@/lib/liensVendeur";
import s from "../../admin.module.css";

type Props = { email: string; code: string };

/**
 * Le code d'accès qui vient d'être créé, avec un message prêt à envoyer au
 * vendeur. Il n'est affiché qu'ici : une fois la page quittée, il faudra en
 * créer un nouveau.
 */
export default function CodeAffiche({ email, code }: Props) {
  const [copie, setCopie] = useState<"code" | "message" | null>(null);

  // L'adresse complète du site (sur cet ordinateur ou en ligne) n'est connue que dans le navigateur.
  // Ce bloc n'apparaît qu'après une action faite dans la page : il n'est jamais affiché par le serveur.
  const adresse = `${typeof window === "undefined" ? "" : window.location.origin}${LIEN_CONNEXION_VENDEUR}`;

  const message = [
    "Bonjour,",
    "",
    "Voici votre accès à l’espace vendeur TROOVANTE, où vous pourrez déposer vos objets :",
    "",
    `Adresse : ${adresse}`,
    `E-mail : ${email}`,
    `Code d’accès : ${code}`,
    "",
    "Ce code est personnel : ne le communiquez à personne.",
    "",
    "À très bientôt,",
    "L’équipe TROOVANTE",
  ].join("\n");

  const copier = async (quoi: "code" | "message") => {
    try {
      await navigator.clipboard.writeText(quoi === "code" ? code : message);
      setCopie(quoi);
    } catch {
      setCopie(null);
    }
  };

  return (
    <div className={s.codeBloc} role="status">
      <p className={s.muted}>Nouveau code d’accès de {email}</p>
      <p className={s.codeValeur}>{code}</p>
      <p>
        Notez-le ou envoyez-le maintenant : il ne sera plus affiché. L’ancien code, s’il y en avait un, ne fonctionne
        plus.
      </p>
      <div className={s.photoActions}>
        <button type="button" className={s.photoAction} onClick={() => copier("code")}>
          {copie === "code" ? "Code copié" : "Copier le code"}
        </button>
        <button type="button" className={s.photoAction} onClick={() => copier("message")}>
          {copie === "message" ? "Message copié" : "Copier un message prêt à envoyer"}
        </button>
      </div>
      <pre className={s.codeMessage}>{message}</pre>
    </div>
  );
}
