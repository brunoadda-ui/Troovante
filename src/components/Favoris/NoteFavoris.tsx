"use client";

import Link from "next/link";
import { useCompte } from "@/lib/compteClient";
import { lienConnexion } from "@/lib/liensAcheteur";
import s from "./Favoris.module.css";

/** Où sont gardés les favoris : dans le compte, ou seulement dans ce navigateur. */
export default function NoteFavoris() {
  const compte = useCompte();
  if (!compte.charge) return <p className={s.note}>&nbsp;</p>;
  if (compte.connecte) return <p className={s.note}>Vos favoris sont gardés dans votre compte, sur tous vos appareils.</p>;
  return (
    <p className={s.note}>
      Vos favoris sont gardés dans ce navigateur.{" "}
      <Link href={lienConnexion("/favoris")} style={{ textDecoration: "underline", textUnderlineOffset: 4 }}>
        Connectez-vous
      </Link>{" "}
      pour les retrouver sur tous vos appareils.
    </p>
  );
}
