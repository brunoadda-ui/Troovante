"use client";

import { useSyncExternalStore } from "react";
import { enregistrerFavori, enregistrerFavorisVisiteur, reprendreFavoris, seDeconnecterAcheteur } from "@/app/compte/actions";
import { quitterEspaceVendeur } from "@/app/espace-professionnel/actions";
import { brancherSynchro, ecrireFavoris, favorisActuels } from "./favoris";

/**
 * Ce que le navigateur sait du compte acheteur : connecté ou non, et le
 * prénom. Lu une fois par chargement de page, dès qu'un composant le demande
 * (l'en-tête le fait sur toutes les pages). À la connexion, les favoris du
 * navigateur et ceux du compte sont réunis.
 */

/**
 * `vendeur` : quand un vendeur est connecté dans ce navigateur, de quoi remplir son menu.
 * `boutique` : slug de sa page publique, absent si elle n'est pas visible.
 */
export type VendeurClient = { nom: string; email: string; initiales: string; tickets: string; boutique?: string };
export type EtatCompteClient = { charge: boolean; connecte: boolean; prenom?: string; vendeur?: VendeurClient };

const AVANT_CHARGEMENT: EtatCompteClient = { charge: false, connecte: false };

let etat = AVANT_CHARGEMENT;
let demarre = false;
const abonnes = new Set<() => void>();

function publier(suivant: EtatCompteClient) {
  etat = suivant;
  for (const prevenir of abonnes) prevenir();
}

/** Numéro anonyme de ce navigateur, et dernière liste envoyée au compteur des fiches. */
const CLE_VISITEUR = "troovante:visiteur";
const CLE_ENVOYES = "troovante:favoris-envoyes";

// Un envoi à la fois : le dernier clic a toujours le dernier mot.
let envoi: Promise<void> = Promise.resolve();

/**
 * Sans compte acheteur, les favoris du navigateur sont comptés sous un numéro
 * tiré au hasard, créé seulement au premier favori. Rien n'est envoyé si la
 * liste n'a pas changé ; un envoi manqué est retenté à la page suivante.
 */
function compterCommeVisiteur() {
  envoi = envoi.then(async () => {
    try {
      const liste = favorisActuels();
      const brut = JSON.stringify(liste);
      let visiteur = window.localStorage.getItem(CLE_VISITEUR);
      if (!visiteur && liste.length === 0) return;
      if (visiteur && window.localStorage.getItem(CLE_ENVOYES) === brut) return;
      if (!visiteur) {
        visiteur = crypto.randomUUID();
        window.localStorage.setItem(CLE_VISITEUR, visiteur);
      }
      if (await enregistrerFavorisVisiteur(visiteur, liste)) window.localStorage.setItem(CLE_ENVOYES, brut);
    } catch {
      // Stockage ou réseau indisponible : le compteur attendra.
    }
  });
}

/** Acheteur connecté : ses favoris comptent par son compte, plus par ce navigateur. */
async function oublierVisiteur() {
  try {
    const visiteur = window.localStorage.getItem(CLE_VISITEUR);
    if (!visiteur || !(await enregistrerFavorisVisiteur(visiteur, []))) return;
    window.localStorage.removeItem(CLE_VISITEUR);
    window.localStorage.removeItem(CLE_ENVOYES);
  } catch {
    // Retenté à la prochaine page.
  }
}

async function charger() {
  try {
    const reponse = await fetch("/api/compte", { cache: "no-store", credentials: "same-origin" });
    const donnees = (await reponse.json()) as { connecte: boolean; prenom?: string; favoris?: string[]; vendeur?: VendeurClient };
    if (!donnees.connecte) {
      brancherSynchro(compterCommeVisiteur);
      compterCommeVisiteur();
      publier({ charge: true, connecte: false, vendeur: donnees.vendeur });
      return;
    }

    // Réunion : ceux du navigateur d'abord (les plus récents), puis ceux du compte.
    const duCompte = donnees.favoris ?? [];
    const locaux = favorisActuels();
    const manquants = locaux.filter((slug) => !duCompte.includes(slug));
    ecrireFavoris([...locaux, ...duCompte.filter((slug) => !locaux.includes(slug))]);
    if (manquants.length > 0) void reprendreFavoris(manquants).catch(() => {});
    void oublierVisiteur();

    brancherSynchro((slug, actif) => {
      void enregistrerFavori(slug, actif).catch(() => {});
    });
    publier({ charge: true, connecte: true, prenom: donnees.prenom, vendeur: donnees.vendeur });
  } catch {
    publier({ charge: true, connecte: false });
  }
}

function abonner(prevenir: () => void) {
  abonnes.add(prevenir);
  if (!demarre) {
    demarre = true;
    void charger();
  }
  return () => {
    abonnes.delete(prevenir);
  };
}

export function useCompte(): EtatCompteClient {
  return useSyncExternalStore(
    abonner,
    () => etat,
    () => AVANT_CHARGEMENT,
  );
}

/**
 * Déconnexion : les favoris sont retirés de ce navigateur (ils restent dans le
 * compte), puis la page d'accueil est rechargée.
 */
export async function deconnecter() {
  try {
    await seDeconnecterAcheteur();
  } finally {
    brancherSynchro(null);
    ecrireFavoris([]);
    // Rechargement complet voulu : tout le site doit oublier le compte.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }
}

/** Déconnexion de l'espace vendeur depuis le menu de l'en-tête, puis retour à l'accueil. */
export async function deconnecterVendeur() {
  try {
    await quitterEspaceVendeur();
  } finally {
    // Rechargement complet voulu : l'en-tête doit oublier le vendeur.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }
}
