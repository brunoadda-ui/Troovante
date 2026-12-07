"use client";

import { useSyncExternalStore } from "react";
import { enregistrerFavori, reprendreFavoris, seDeconnecterAcheteur } from "@/app/compte/actions";
import { quitterEspaceVendeur } from "@/app/espace-professionnel/actions";
import { brancherSynchro, ecrireFavoris, favorisActuels } from "./favoris";

/**
 * Ce que le navigateur sait du compte acheteur : connecté ou non, et le
 * prénom. Lu une fois par chargement de page, dès qu'un composant le demande
 * (l'en-tête le fait sur toutes les pages). À la connexion, les favoris du
 * navigateur et ceux du compte sont réunis.
 */

/** `vendeur` : quand un vendeur est connecté dans ce navigateur, de quoi remplir son menu. */
export type VendeurClient = { nom: string; email: string; initiales: string; tickets: string };
export type EtatCompteClient = { charge: boolean; connecte: boolean; prenom?: string; vendeur?: VendeurClient };

const AVANT_CHARGEMENT: EtatCompteClient = { charge: false, connecte: false };

let etat = AVANT_CHARGEMENT;
let demarre = false;
const abonnes = new Set<() => void>();

function publier(suivant: EtatCompteClient) {
  etat = suivant;
  for (const prevenir of abonnes) prevenir();
}

async function charger() {
  try {
    const reponse = await fetch("/api/compte", { cache: "no-store", credentials: "same-origin" });
    const donnees = (await reponse.json()) as { connecte: boolean; prenom?: string; favoris?: string[]; vendeur?: VendeurClient };
    if (!donnees.connecte) {
      brancherSynchro(null);
      publier({ charge: true, connecte: false, vendeur: donnees.vendeur });
      return;
    }

    // Réunion : ceux du navigateur d'abord (les plus récents), puis ceux du compte.
    const duCompte = donnees.favoris ?? [];
    const locaux = favorisActuels();
    const manquants = locaux.filter((slug) => !duCompte.includes(slug));
    ecrireFavoris([...locaux, ...duCompte.filter((slug) => !locaux.includes(slug))]);
    if (manquants.length > 0) void reprendreFavoris(manquants).catch(() => {});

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
