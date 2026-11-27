import f from "@/components/ui/form.module.css";
import { PROFILS } from "@/lib/depot";
import type { Vendeur } from "@/lib/vendeurs";
import s from "../../admin.module.css";

/** Les champs d'un vendeur, communs à la création et à la modification. */
export default function ChampsVendeur({ vendeur }: { vendeur?: Vendeur }) {
  return (
    <>
      <div className={s.options} role="radiogroup" aria-label="Type de vendeur">
        {PROFILS.map((profil, rang) => (
          <label key={profil.valeur} className={s.option}>
            <input
              type="radio"
              name="profil"
              value={profil.valeur}
              required
              defaultChecked={vendeur ? vendeur.profil === profil.valeur : rang === 0}
            />
            {profil.label} <span className={f.optional}>({profil.detail})</span>
          </label>
        ))}
      </div>
      <div className={s.row2}>
        <label className={f.field}>
          Nom et prénom du contact
          <input type="text" name="nom" required maxLength={120} defaultValue={vendeur?.nom} />
        </label>
        <label className={f.field}>
          <span>
            Boutique ou atelier <span className={f.optional}>(facultatif)</span>
          </span>
          <span className={f.hint}>Le nom affiché sur le site. À défaut, celui du contact.</span>
          <input type="text" name="societe" maxLength={160} defaultValue={vendeur?.societe} />
        </label>
      </div>
      <div className={s.row2}>
        <label className={f.field}>
          Téléphone
          <input type="tel" name="telephone" required maxLength={30} defaultValue={vendeur?.telephone} />
        </label>
        <label className={f.field}>
          <span>
            Ville <span className={f.optional}>(facultatif)</span>
          </span>
          <input type="text" name="ville" maxLength={120} defaultValue={vendeur?.ville} />
        </label>
      </div>
      <label className={f.field}>
        <span>
          Note interne <span className={f.optional}>(facultatif, jamais montrée au vendeur)</span>
        </span>
        <textarea name="note" rows={2} maxLength={2000} defaultValue={vendeur?.noteInterne} />
      </label>
      <label className={f.check}>
        <input type="checkbox" name="compte_test" defaultChecked={vendeur?.compteTest} />
        <span>
          Compte de test : tickets illimités, et ses objets publiés restent invisibles du public.
        </span>
      </label>
    </>
  );
}
