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

/** Message court, affiché dans le champ. */
function messageErreur(erreur: string): string {
  if (erreur === "not-allowed") return "Micro refusé";
  if (erreur === "network") return "Connexion internet nécessaire";
  if (erreur === "audio-capture") return "Aucun micro détecté";
  if (erreur === "no-speech") return "Je n’ai rien entendu";
  return "Dictée indisponible";
}

/**
 * Sur iPhone et iPad, le réglage à changer pour que la dictée marche ; vide ailleurs.
 * « not-allowed » : le micro est refusé au navigateur. « service-not-allowed » : la
 * reconnaissance vocale d'Apple est coupée, ou inaccessible hors de Safari.
 */
function aideErreur(erreur: string): string {
  const { userAgent, maxTouchPoints } = navigator;
  // L'iPad se présente comme un Mac, mais lui a un écran tactile.
  const apple = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  if (!apple) return "";

  const depuisIcone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const horsSafari = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|FBAN|FBAV|Instagram/.test(userAgent);

  if (erreur === "service-not-allowed") {
    if (depuisIcone) return "Ouvrez le site dans Safari plutôt que depuis l’icône de l’écran d’accueil.";
    if (horsSafari) return "Ouvrez le site dans Safari : la dictée peut être bloquée dans cette application.";
    return "Dans Réglages, activez Siri, puis Général → Clavier → Dictée. Rechargez ensuite la page.";
  }
  if (erreur === "not-allowed") {
    if (horsSafari) return "Dans les Réglages de l’iPhone, autorisez le micro pour cette application, ou ouvrez le site dans Safari.";
    return "Dans Réglages → Apps → Safari → Micro, choisissez « Autoriser ». Rechargez ensuite la page.";
  }
  return "";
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
  const [aide, setAide] = useState("");
  const enCours = useRef<Reconnaissance | null>(null);

  /** Abandonne la dictée sans lancer la recherche. */
  const annuler = useCallback(() => {
    const r = enCours.current;
    enCours.current = null;
    setEcoute(false);
    setMessage("");
    setAide("");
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
    const finir = () => {
      // Dictée abandonnée entre-temps : on ne lance rien.
      if (enCours.current !== r) return;
      enCours.current = null;
      setEcoute(false);
      if (entendu) {
        setMessage("");
        surFin();
      } else {
        setMessage(messageErreur(erreur || "no-speech"));
        setAide(aideErreur(erreur));
      }
    };
    // Une erreur met fin à la dictée : on n'attend pas « end », pour ne jamais rester sur « Je vous écoute… ».
    r.onerror = (e) => {
      erreur = e.error;
      finir();
    };
    r.onend = finir;
    enCours.current = r;
    setMessage("Je vous écoute…");
    setAide("");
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

  return { disponible, ecoute, message, aide, demarrer, terminer, annuler };
}
