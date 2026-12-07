import { redirect } from "next/navigation";
import { LIEN_CONNEXION_ACHETEUR, retourSur } from "@/lib/liensAcheteur";

type Props = { searchParams: Promise<{ retour?: string }> };

/** Ancienne adresse de connexion des acheteurs : la connexion est désormais unique, page de retour conservée. */
export default async function AncienneConnexionAcheteur({ searchParams }: Props) {
  const retour = retourSur((await searchParams).retour);
  redirect(`${LIEN_CONNEXION_ACHETEUR}?retour=${encodeURIComponent(retour)}`);
}
