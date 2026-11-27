import type { Metadata } from "next";
import Link from "next/link";
import f from "@/components/ui/form.module.css";
import { site } from "@/data/site";
import { demandesDe, favorisDe, siretLisible } from "@/lib/acheteurs";
import { exigerAcheteur } from "@/lib/authAcheteur";
import { changerMotDePasse, modifierAdresse, modifierInformations, supprimerCompte } from "./actions";
import BoutonDeconnexion from "./BoutonDeconnexion";
import ChampsIdentite from "./ChampsIdentite";
import FormulaireCompte from "./FormulaireCompte";
import s from "./compte.module.css";

export const metadata: Metadata = {
  title: "Mon compte",
  robots: { index: false },
};

const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" });

export default async function PageCompte() {
  const acheteur = await exigerAcheteur();
  const [favoris, demandes] = await Promise.all([favorisDe(acheteur.id), demandesDe(acheteur.id)]);

  return (
    <div className={`container ${s.page}`}>
      <div className={s.entete}>
        <div>
          <h1 className={s.title}>Bonjour {acheteur.prenom}</h1>
          <p className={s.muted}>
            Compte créé le {date.format(new Date(acheteur.creeLe))}
            {acheteur.professionnel && " · Acheteur professionnel"}
          </p>
        </div>
        <BoutonDeconnexion />
      </div>

      <div className={s.grille}>
        <section className={s.section} aria-labelledby="titre-demandes">
          <h2 id="titre-demandes" className={s.h2}>
            Mes demandes
          </h2>
          {demandes.length === 0 ? (
            <p className={s.muted}>
              Vous n’avez encore écrit à aucun vendeur. Sur la fiche d’une pièce, « Acheter » ou « Poser une question »
              envoient votre demande au vendeur.
            </p>
          ) : (
            <ul className={s.liste}>
              {demandes.map((demande) => (
                <li key={demande.id} className={s.ligne}>
                  <span className={s.ligneTitre}>
                    {demande.objetSlug ? (
                      <Link href={`/objets/${demande.objetSlug}`}>{demande.objetNom ?? "Objet"}</Link>
                    ) : (
                      (demande.objetNom ?? "Objet retiré du catalogue")
                    )}
                  </span>
                  <span className={s.muted}>
                    {demande.type === "achat" ? "Demande d’achat" : "Question"} envoyée le{" "}
                    {date.format(new Date(demande.creeLe))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={s.section} aria-labelledby="titre-favoris">
          <h2 id="titre-favoris" className={s.h2}>
            Mes favoris
          </h2>
          <div className={s.encart}>
            <p className={s.lead}>
              {favoris.length === 0
                ? "Aucun favori pour l’instant. Touchez le cœur d’une pièce pour la garder ici."
                : `${favoris.length} pièce${favoris.length > 1 ? "s" : ""} gardée${favoris.length > 1 ? "s" : ""} dans votre compte, sur tous vos appareils.`}
            </p>
            {favoris.length > 0 && (
              <Link href="/favoris" className={s.lien}>
                Voir mes favoris
              </Link>
            )}
          </div>
        </section>

        <section className={s.section} aria-labelledby="titre-infos">
          <h2 id="titre-infos" className={s.h2}>
            Mes informations
          </h2>
          <FormulaireCompte action={modifierInformations} bouton="Enregistrer">
            <ChampsIdentite
              valeurs={{
                prenom: acheteur.prenom,
                nom: acheteur.nom,
                telephone: acheteur.telephone,
                professionnel: acheteur.professionnel,
                societe: acheteur.societe,
                siret: acheteur.siret,
              }}
            />
            <label className={f.field}>
              E-mail
              <span className={f.hint}>
                Pour changer d’adresse, écrivez-nous à <a href={`mailto:${site.email}`}>{site.email}</a>.
              </span>
              <input type="email" value={acheteur.email} readOnly disabled />
            </label>
          </FormulaireCompte>
          {acheteur.professionnel && acheteur.siret && (
            <p className={s.muted}>
              Les vendeurs voient votre badge « Professionnel », {acheteur.societe} · SIRET {siretLisible(acheteur.siret)}.
            </p>
          )}
        </section>

        <section className={s.section} aria-labelledby="titre-adresse">
          <h2 id="titre-adresse" className={s.h2}>
            Adresse de livraison
          </h2>
          <p className={s.muted}>
            Livraison en France uniquement. Votre adresse reste dans votre compte : elle n’est transmise à un vendeur que
            lorsque vous le décidez.
          </p>
          <FormulaireCompte action={modifierAdresse} bouton="Enregistrer l’adresse">
            <label className={f.field}>
              Numéro et rue
              <input type="text" name="adresse" maxLength={200} autoComplete="address-line1" defaultValue={acheteur.adresse} />
            </label>
            <label className={f.field}>
              <span>
                Complément <span className={f.optional}>(bâtiment, étage, code…)</span>
              </span>
              <input
                type="text"
                name="complement"
                maxLength={200}
                autoComplete="address-line2"
                defaultValue={acheteur.complement}
              />
            </label>
            <div className={s.deuxColonnes}>
              <label className={f.field}>
                Code postal
                <input
                  type="text"
                  name="code_postal"
                  inputMode="numeric"
                  maxLength={10}
                  autoComplete="postal-code"
                  defaultValue={acheteur.codePostal}
                />
              </label>
              <label className={f.field}>
                Ville
                <input type="text" name="ville" maxLength={120} autoComplete="address-level2" defaultValue={acheteur.ville} />
              </label>
            </div>
            <p className={s.muted}>Pays : France</p>
          </FormulaireCompte>
        </section>

        <section className={s.section} aria-labelledby="titre-mdp">
          <h2 id="titre-mdp" className={s.h2}>
            Mot de passe
          </h2>
          <FormulaireCompte action={changerMotDePasse} bouton="Changer le mot de passe" variante="secondary" viderSiOk>
            <input type="text" name="email" value={acheteur.email} autoComplete="username" readOnly hidden />
            <label className={f.field}>
              Mot de passe actuel
              <input type="password" name="actuel" required maxLength={72} autoComplete="current-password" />
            </label>
            <label className={f.field}>
              Nouveau mot de passe
              <span className={f.hint}>8 caractères au moins.</span>
              <input type="password" name="nouveau" required minLength={8} maxLength={72} autoComplete="new-password" />
            </label>
            <label className={f.field}>
              Nouveau mot de passe, une seconde fois
              <input
                type="password"
                name="nouveau_confirmation"
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
          </FormulaireCompte>
        </section>
      </div>

      <section className={s.danger} aria-labelledby="titre-suppression">
        <h2 id="titre-suppression" className={s.h2}>
          Supprimer mon compte
        </h2>
        <p className={s.lead}>
          Votre compte, vos coordonnées, votre adresse et vos favoris seront effacés définitivement. Les vendeurs à qui vous
          avez écrit garderont votre message, sans vos coordonnées.
        </p>
        <FormulaireCompte
          action={supprimerCompte}
          bouton="Supprimer définitivement mon compte"
          boutonEnCours="Suppression…"
          variante="secondary"
          confirmation="Supprimer définitivement votre compte ? Cette opération ne peut pas être annulée."
          ensuite="/"
          oublierFavoris
        >
          <label className={f.field}>
            Pour confirmer, saisissez votre mot de passe
            <input type="password" name="mot_de_passe" required maxLength={72} autoComplete="current-password" />
          </label>
        </FormulaireCompte>
      </section>
    </div>
  );
}
