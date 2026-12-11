"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { choisirTheme, suivreTheme, themeActuel, type Theme } from "@/lib/theme";

type Props = {
  className?: string;
  onClick?: () => void;
};

/** Bouton lune / soleil de l'en-tête : passe le site en mode sombre ou clair. */
export default function BoutonTheme({ className, onClick }: Props) {
  // Côté serveur, le thème n'est pas connu : on part du clair, corrigé dès l'affichage.
  const theme = useSyncExternalStore<Theme | null>(suivreTheme, themeActuel, () => null);
  const sombre = theme === "sombre";
  const label = sombre ? "Passer en mode clair" : "Passer en mode sombre";

  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      title={label}
      onClick={() => {
        choisirTheme(sombre ? "clair" : "sombre");
        onClick?.();
      }}
    >
      {sombre ? (
        <Sun size={20} strokeWidth={1.5} aria-hidden="true" />
      ) : (
        <Moon size={20} strokeWidth={1.5} aria-hidden="true" />
      )}
    </button>
  );
}
