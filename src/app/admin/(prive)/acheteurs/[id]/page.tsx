import Link from "next/link";
import { notFound } from "next/navigation";
import { lienTelephone } from "@/data/site";
import { exigerAdmin } from "@/lib/auth";
import { demandesDe, favorisDe, lireAcheteur, nomComplet, siretLisible } from "@/lib/acheteurs";
import { changerActivationAcheteur } from "../../../actionsAcheteurs";
import s from "../../../admin.module.css";
import FormulaireAction from "../../vendeurs/FormulaireAction";
import MotDePasseProvisoire from "../MotDePasseProvisoire";

type Props = { params: Promise<{ id: string }> };

const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Europe/Paris" });
const dateHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" });

export default async function PageAcheteur({ params }: Props) {
  await exigerAdmin();

  const acheteur = await lireAcheteur((await params).id);
  if (!acheteur) notFound();

  const [favoris, demandes] = await Promise.all([favorisDe(acheteur.id), demandesDe(acheteur.id)]);

  return (
    <div className={`container ${s.page}`}>
      <Link href="/admin/acheteurs" className={s.back}>
        ← Tous les acheteurs
      </Link>
      <div>
        <h1 className={s.title}>{nomComplet(acheteur)}</h1>
        <p className={s.muted}>
          Compte créé le {date.format(new Date(acheteur.creeLe))}
          {acheteur.professionnel ? " · Professionnel" : " · Particulier"}
          {!acheteur.actif && " · Désactivé"}
          {!acheteur.emailVerifie && " · Adresse e-mail non vérifiée"}
        </p>
      </div>

      <div className={s.detail}>
        <div className={s.column}>
          <div className={s.block}>
            <h2 className={s.subtitle}>Coordonnées</h2>
            <div className={s.card}>
              <a href={`mailto:${acheteur.email}`}>{acheteur.email}</a>
              {acheteur.telephone && <a href={lienTelephone(acheteur.telephone)}>{acheteur.telephone}</a>}
              {acheteur.professionnel && (
                <div>
                  {acheteur.societe}
                  {acheteur.siret && ` · SIRET ${siretLisible(acheteur.siret)}`}
                </div>
              )}
              {acheteur.cguAccepteesLe && (
                <div className={s.muted}>
                  Conditions d’utilisation acceptées le {dateHeure.format(new Date(acheteur.cguAccepteesLe))}
                </div>
              )}
            </div>
          </div>

          <div className={s.block}>
            <h2 className={s.subtitle}>Adresse de livraison</h2>
            <div className={s.card}>
              {acheteur.adresse ? (
                <>
                  <div>{acheteur.adresse}</div>
                  {acheteur.complement && <div>{acheteur.complement}</div>}
                  <div>
                    {acheteur.codePostal} {acheteur.ville}
                  </div>
                  <div>France</div>
                </>
              ) : (
                <div className={s.muted}>Pas encore renseignée.</div>
              )}
            </div>
          </div>

          <div className={s.block}>
            <h2 className={s.subtitle}>Mot de passe oublié</h2>
            <p className={s.muted}>
              En attendant l’envoi automatique d’e-mails, créez un mot de passe provisoire et transmettez-le à l’acheteur.
            </p>
            <MotDePasseProvisoire acheteurId={acheteur.id} />
          </div>

          <div className={s.block}>
            <h2 className={s.subtitle}>Accès</h2>
            <FormulaireAction
              action={changerActivationAcheteur}
              caches={{ id: acheteur.id }}
              bouton={acheteur.actif ? "Désactiver ce compte" : "Réactiver ce compte"}
              variante="secondary"
              confirmation={
                acheteur.actif
                  ? "Désactiver ce compte ? L’acheteur ne pourra plus se connecter ni écrire aux vendeurs."
                  : undefined
              }
            />
          </div>
        </div>

        <div className={s.column}>
          <div className={s.block}>
            <h2 className={s.subtitle}>Demandes envoyées ({demandes.length})</h2>
            {demandes.length === 0 ? (
              <p className={s.muted}>Aucune demande pour l’instant.</p>
            ) : (
              demandes.map((demande) => (
                <div key={demande.id} className={s.card}>
                  <div className={s.cardTitle}>
                    {demande.objetSlug ? (
                      <Link href={`/objets/${demande.objetSlug}`}>{demande.objetNom ?? "Objet"}</Link>
                    ) : (
                      (demande.objetNom ?? "Objet retiré")
                    )}
                  </div>
                  <div className={s.muted}>
                    {demande.type === "achat" ? "Demande d’achat" : "Question"} · {dateHeure.format(new Date(demande.creeLe))}
                  </div>
                  {demande.message && <div style={{ whiteSpace: "pre-wrap" }}>{demande.message}</div>}
                </div>
              ))
            )}
          </div>

          <div className={s.block}>
            <h2 className={s.subtitle}>Favoris ({favoris.length})</h2>
            {favoris.length === 0 ? (
              <p className={s.muted}>Aucun favori.</p>
            ) : (
              <div className={s.card}>
                {favoris.map((slug) => (
                  <Link key={slug} href={`/objets/${slug}`}>
                    {slug}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
