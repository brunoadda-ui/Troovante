"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { envoyerDemande, type EtatDemande } from "@/app/actions";
import Button from "@/components/ui/Button";
import { useCompte } from "@/lib/compteClient";
import { lienConnexion, lienInscription } from "@/lib/liensAcheteur";
import f from "@/components/ui/form.module.css";
import s from "./Demande.module.css";

type Mode = "achat" | "question";

type Props = {
  slug: string;
  nom: string;
  /** Prix déjà mis en forme, par exemple « 4 800 € ». */
  prix: string;
};

const TEXTES: Record<Mode, { titre: string; intro: string; envoyer: string }> = {
  achat: {
    titre: "Acheter cette pièce",
    intro:
      "Le vendeur de la pièce reçoit votre demande et vous recontacte pour organiser le paiement et vous indiquer les frais de livraison, qui s’ajoutent au prix. La pièce n’est réservée qu’après cet échange.",
    envoyer: "Envoyer ma demande d’achat",
  },
  question: {
    titre: "Poser une question au vendeur",
    intro: "Le vendeur reçoit votre question et vous répond directement.",
    envoyer: "Envoyer ma question",
  },
};

const INITIAL: EtatDemande = { statut: "initial" };

/** Pas encore connecté : il faut un compte pour écrire à un vendeur. */
function Invitation({ slug }: { slug: string }) {
  const retour = `/objets/${slug}`;
  return (
    <div className={s.form}>
      <p className={s.intro}>
        Pour acheter une pièce ou écrire à un vendeur, connectez-vous à votre compte TROOVANTE. La création d’un compte
        prend une minute.
      </p>
      <Button href={lienConnexion(retour)} size="lg" full>
        Se connecter
      </Button>
      <Button href={lienInscription(retour)} variant="secondary" size="lg" full>
        Créer mon compte
      </Button>
    </div>
  );
}

/** Le formulaire est un composant à part : il repart de zéro à chaque ouverture de la fenêtre. */
function Formulaire({ mode, slug, fermer }: { mode: Mode; slug: string; fermer: () => void }) {
  const [etat, envoyer, enCours] = useActionState(envoyerDemande, INITIAL);
  const textes = TEXTES[mode];
  const saisie = etat.statut === "erreur" ? etat.saisie : undefined;

  if (etat.statut === "envoyee") {
    return (
      <div className={s.done}>
        <p className={s.doneTitle}>Merci{etat.prenom ? `, ${etat.prenom}` : ""}. Votre demande est bien partie.</p>
        <p>Le vendeur vous recontacte directement. Vous retrouvez votre demande dans « Mon compte ».</p>
        <Button variant="secondary" onClick={fermer}>
          Fermer
        </Button>
      </div>
    );
  }

  return (
    <form action={envoyer} className={s.form}>
      <input type="hidden" name="type" value={mode} />
      <input type="hidden" name="objet" value={slug} />

      <p className={s.intro}>{textes.intro}</p>

      {/* Après un refus, le formulaire se réaffiche avec ce qui avait été saisi. */}
      <label className={f.field}>
        {mode === "question" ? "Votre question" : "Un mot pour le vendeur (facultatif)"}
        <textarea
          name="message"
          rows={5}
          maxLength={2000}
          required={mode === "question"}
          defaultValue={saisie?.message}
        />
      </label>

      {etat.statut === "erreur" && (
        <p className={f.error} role="alert">
          {etat.message}
        </p>
      )}

      <Button type="submit" size="lg" full disabled={enCours}>
        {enCours ? "Envoi…" : textes.envoyer}
      </Button>
      <p className={s.privacy}>
        Votre prénom, votre nom, votre e-mail et votre téléphone (s’il figure dans votre compte) sont transmis au vendeur de
        cette pièce, uniquement pour répondre à votre demande.
      </p>
    </form>
  );
}

/** Les deux boutons de la fiche objet, et la fenêtre de demande qu'ils ouvrent. */
export default function DemandeObjet({ slug, nom, prix }: Props) {
  const [mode, setMode] = useState<Mode | null>(null);
  // Change à chaque ouverture, pour repartir d'un formulaire vierge.
  const [ouverture, setOuverture] = useState(0);
  const fenetre = useRef<HTMLDialogElement>(null);
  const compte = useCompte();

  const ouvrir = (choix: Mode) => {
    setMode(choix);
    setOuverture((n) => n + 1);
  };

  useEffect(() => {
    const dialogue = fenetre.current;
    if (!dialogue) return;
    if (mode && !dialogue.open) dialogue.showModal();
    if (!mode && dialogue.open) dialogue.close();
  }, [mode]);

  return (
    <>
      <Button size="lg" full onClick={() => ouvrir("achat")}>
        Acheter — {prix}
      </Button>
      <Button variant="secondary" size="lg" full onClick={() => ouvrir("question")}>
        Poser une question au vendeur
      </Button>

      <dialog
        ref={fenetre}
        className={s.dialog}
        aria-labelledby="demande-titre"
        onClose={() => setMode(null)}
        onClick={(e) => {
          // Un clic sur le fond assombri (hors de la fenêtre) la referme.
          if (e.target === e.currentTarget) setMode(null);
        }}
      >
        {mode && (
          <div className={s.panel}>
            <div className={s.head}>
              <h2 id="demande-titre" className={s.title}>
                {TEXTES[mode].titre}
              </h2>
              <button type="button" className={s.close} aria-label="Fermer" onClick={() => setMode(null)}>
                <X size={22} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
            <p className={s.recap}>
              {nom} · <strong>{prix}</strong>
            </p>
            {!compte.charge ? (
              <p className={s.intro}>Un instant…</p>
            ) : compte.connecte ? (
              <Formulaire key={ouverture} mode={mode} slug={slug} fermer={() => setMode(null)} />
            ) : (
              <Invitation slug={slug} />
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
