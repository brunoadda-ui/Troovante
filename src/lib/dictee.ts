"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Dictée vocale par le navigateur (Chrome, Edge, Safari). Rien n'est enregistré par le site.
 * Là où elle n'existe pas (Firefox), « disponible » reste faux et le micro n'est pas affiché.
 */

type Reconnaissance = {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type Constructeur = new () => Reconnaissance;

function constructeur(): Constructeur | undefined {
  const w = window as unknown as { SpeechRecognition?: Constructeur; webkitSpeechRecognition?: Constructeur };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const sansAbonnement = () => () => {};

function messageErreur(erreur: string): string {
  if (erreur === "not-allowed" || erreur === "service-not-allowed") return "Autorisez le micro pour dicter";
  if (erreur === "audio-capture") return "Aucun micro détecté";
  if (erreur === "no-speech") return "Je n’ai rien entendu";
  return "Dictée indisponible";
}

type Options = {
  /** Appelé à chaque mot reconnu, avec tout le texte entendu jusque-là. */
  surTexte: (texte: string) => void;
  /** Appelé quand la personne a fini de parler, si quelque chose a été entendu. */
  surFin: () => void;
};

export function useDictee({ surTexte, surFin }: Options) {
  const disponible = useSyncExternalStore(
    sansAbonnement,
    () => constructeur() !== undefined,
    () => false,
  );
  const [ecoute, setEcoute] = useState(false);
  const [message, setMessage] = useState("");
  const enCours = useRef<Reconnaissance | null>(null);

  /** Abandonne la dictée sans lancer la recherche. */
  const annuler = useCallback(() => {
    const r = enCours.current;
    enCours.current = null;
    setEcoute(false);
    setMessage("");
    r?.abort();
  }, []);

  useEffect(
    () => () => {
      const r = enCours.current;
      enCours.current = null;
      r?.abort();
    },
    [],
  );

  const demarrer = () => {
    const Classe = constructeur();
    if (!Classe || enCours.current) return;
    const r = new Classe();
    let entendu = "";
    let erreur = "";
    r.lang = "fr-FR";
    r.interimResults = true;
    r.onresult = (e) => {
      if (enCours.current !== r) return;
      entendu = Array.from(e.results, (resultat) => resultat[0].transcript)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      surTexte(entendu);
    };
    r.onerror = (e) => {
      erreur = e.error;
    };
    r.onend = () => {
      // Dictée abandonnée entre-temps : on ne lance rien.
      if (enCours.current !== r) return;
      enCours.current = null;
      setEcoute(false);
      if (entendu) {
        setMessage("");
        surFin();
      } else {
        setMessage(messageErreur(erreur || "no-speech"));
      }
    };
    enCours.current = r;
    setMessage("Je vous écoute…");
    setEcoute(true);
    try {
      r.start();
    } catch {
      enCours.current = null;
      setEcoute(false);
      setMessage(messageErreur(""));
    }
  };

  /** Un second clic sur le micro termine la phrase et lance la recherche. */
  const terminer = () => enCours.current?.stop();

  return { disponible, ecoute, message, demarrer, terminer, annuler };
}
