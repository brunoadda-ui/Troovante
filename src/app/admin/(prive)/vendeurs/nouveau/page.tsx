import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import s from "../../../admin.module.css";
import ChampsVendeur from "../ChampsVendeur";
import FormulaireNouveauVendeur from "./FormulaireNouveauVendeur";

export default async function PageNouveauVendeur() {
  await exigerAdmin();

  return (
    <div className={`container ${s.page}`}>
      <Link href="/admin/vendeurs" className={s.back}>
        ← Tous les vendeurs
      </Link>
      <div className={s.block}>
        <h1 className={s.title}>Nouveau vendeur</h1>
        <p className={s.muted}>
          Le vendeur reçoit un code d’accès personnel, affiché une seule fois après la création. Envoyez-le-lui avec
          l’adresse de connexion : un message prêt à copier vous est proposé.
        </p>
      </div>
      <div className={s.formulaireEtroit}>
        <FormulaireNouveauVendeur>
          <ChampsVendeur />
        </FormulaireNouveauVendeur>
      </div>
    </div>
  );
}
