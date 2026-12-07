import type { Metadata } from "next";
import { exigerVendeur } from "@/lib/authVendeur";

export const metadata: Metadata = { robots: { index: false } };

/**
 * Pages de l'espace vendeur. La navigation (objets, dépôt, demandes, réglages,
 * déconnexion) se fait par le menu aux initiales du vendeur, dans l'en-tête.
 * Le contrôle d'accès est refait dans chaque page et chaque action.
 */
export default async function LayoutVendeur({ children }: Readonly<{ children: React.ReactNode }>) {
  await exigerVendeur();
  return children;
}
