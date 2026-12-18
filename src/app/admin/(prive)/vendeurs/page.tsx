import Link from "next/link";
import Button from "@/components/ui/Button";
import { exigerAdmin } from "@/lib/auth";
import { PROFILS } from "@/lib/depot";
import { listerVendeurs, nomComplet, nomPublic, reservations } from "@/lib/vendeurs";
import s from "../../admin.module.css";

export default async function PageVendeurs() {
  await exigerAdmin();
  const [vendeurs, reserves] = await Promise.all([listerVendeurs(), reservations()]);

  return (
    <div className={`container ${s.page}`}>
      <div className={s.entete}>
        <h1 className={s.title}>Vendeurs</h1>
        <Button href="/admin/vendeurs/nouveau">Nouveau vendeur</Button>
      </div>

      {vendeurs.length === 0 ? (
        <p className={s.empty}>
          Aucun vendeur pour l’instant. Créez le premier : il recevra un code d’accès personnel pour se connecter à son
          espace et déposer ses objets.
        </p>
      ) : (
        <div className={s.list}>
          {vendeurs.map((vendeur) => {
            const profil = PROFILS.find((p) => p.valeur === vendeur.profil)?.label ?? vendeur.profil;
            const enAttente = reserves[vendeur.id] ?? 0;
            return (
              <Link key={vendeur.id} href={`/admin/vendeurs/${vendeur.id}`} className={s.rowVendeur}>
                <div>
                  <div className={s.rowTitle}>{nomPublic(vendeur)}</div>
                  <div className={s.rowMeta}>
                    {nomComplet(vendeur)} · {vendeur.email}
                  </div>
                </div>
                <div className={s.rowMeta}>
                  {profil}
                  {vendeur.ville ? ` · ${vendeur.ville}` : ""}
                  {vendeur.compteTest && " · Compte de test"}
                  {!vendeur.actif && " · Désactivé"}
                  {vendeur.validation === "en_attente" && " · À valider"}
                  {vendeur.validation === "refusee" && " · Demande refusée"}
                </div>
                <div className={s.rowPrice}>
                  {vendeur.compteTest
                    ? "Tickets illimités"
                    : `${vendeur.tickets} ticket${vendeur.tickets > 1 ? "s" : ""}`}
                  {enAttente > 0 && (
                    <div className={s.rowMeta}>
                      dont {enAttente} réservé{enAttente > 1 ? "s" : ""}
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
