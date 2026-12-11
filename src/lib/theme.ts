/**
 * Mode clair / sombre.
 *
 * Le choix du visiteur est gardé dans son navigateur (localStorage). Tant qu'il n'a
 * rien choisi, le site suit le réglage de son appareil (clair ou sombre).
 * Le thème est posé sur <html data-theme="…"> ; globals.css en tire les couleurs.
 */

export type Theme = "clair" | "sombre";

export const CLE_THEME = "troovante-theme";

/**
 * Petit script exécuté dans le <head>, avant l'affichage de la page : le site
 * apparaît tout de suite dans le bon thème, sans éclair blanc au chargement.
 */
export const SCRIPT_THEME = `(function(){try{var t=localStorage.getItem("${CLE_THEME}");if(t!=="clair"&&t!=="sombre"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"sombre":"clair"}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="clair"}})();`;

/** Thème affiché en ce moment. */
export function themeActuel(): Theme {
  return document.documentElement.dataset.theme === "sombre" ? "sombre" : "clair";
}

const abonnes = new Set<() => void>();

/** Change le thème et retient le choix pour les visites suivantes. */
export function choisirTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(CLE_THEME, theme);
  } catch {
    // Navigation privée stricte : le choix vaut pour la page en cours seulement.
  }
  abonnes.forEach((f) => f());
}

/** Pour useSyncExternalStore : prévient quand le thème change. */
export function suivreTheme(f: () => void) {
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
}
