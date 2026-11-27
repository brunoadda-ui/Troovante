"use client";

import { usePathname } from "next/navigation";

/** Affiche son contenu partout, sauf sur les pages dont l'adresse commence par l'un des préfixes donnés. */
export default function MasqueSurPage({
  prefixes,
  children,
}: Readonly<{ prefixes: string[]; children: React.ReactNode }>) {
  const chemin = usePathname() ?? "";
  if (prefixes.some((prefixe) => chemin.startsWith(prefixe))) return null;
  return <>{children}</>;
}
