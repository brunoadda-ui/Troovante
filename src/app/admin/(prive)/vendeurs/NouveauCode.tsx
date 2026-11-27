"use client";

import { useState, useTransition } from "react";
import Button from "@/components/ui/Button";
import f from "@/components/ui/form.module.css";
import { nouveauCode, type ReponseCode } from "../../actionsVendeurs";
import CodeAffiche from "./CodeAffiche";

/** Bouton « Créer un nouveau code » de la fiche d'un vendeur. */
export default function NouveauCode({ vendeurId, premier }: { vendeurId: string; premier: boolean }) {
  const [reponse, setReponse] = useState<ReponseCode | null>(null);
  const [enCours, demarrer] = useTransition();

  const creer = () => {
    if (!premier && !window.confirm("Créer un nouveau code ? L’ancien cessera aussitôt de fonctionner.")) return;
    demarrer(async () => {
      try {
        setReponse(await nouveauCode(vendeurId));
      } catch {
        setReponse({ ok: false, message: "Le serveur n’a pas répondu. Rechargez la page et réessayez." });
      }
    });
  };

  if (reponse?.ok) return <CodeAffiche email={reponse.email} code={reponse.code} />;

  return (
    <>
      {reponse && !reponse.ok && (
        <p className={f.error} role="alert">
          {reponse.message}
        </p>
      )}
      <div>
        <Button variant="secondary" onClick={creer} disabled={enCours}>
          {enCours ? "Création…" : "Créer un nouveau code"}
        </Button>
      </div>
    </>
  );
}
