import "server-only";

/**
 * Envoi d'e-mails par Resend (https://resend.com, 3 000 e-mails par mois
 * gratuits). Sert aujourd'hui à « Mot de passe oublié » ; servira aussi aux
 * prochains e-mails du site (compte validé, demande d'achat reçue…).
 */

const cle = process.env.RESEND_API_KEY?.trim() || undefined;
const expediteur = process.env.EMAIL_EXPEDITEUR?.trim() || undefined;

/** Vrai quand la clé Resend et l'adresse d'expédition sont renseignées. */
export const emailConfigure = Boolean(cle && expediteur);

/**
 * Adresse du site à mettre dans les liens des e-mails. Jamais déduite de la
 * requête (un pirate pourrait faire pointer le lien vers son propre site) :
 * SITE_URL si elle est renseignée, sinon l'adresse Vercel, sinon cet ordinateur.
 */
export function adresseSite(): string {
  const brute =
    process.env.SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    "http://localhost:3000";
  return brute.replace(/\/+$/, "");
}

type Message = { a: string; sujet: string; texte: string; html: string };

export async function envoyerEmail({ a, sujet, texte, html }: Message): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!cle || !expediteur) return { ok: false, message: "L’envoi d’e-mails n’est pas branché (RESEND_API_KEY, EMAIL_EXPEDITEUR)." };
  try {
    const reponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: expediteur, to: [a], subject: sujet, text: texte, html }),
    });
    if (!reponse.ok) {
      const detail = await reponse.text().catch(() => "");
      return { ok: false, message: `Resend a refusé l’envoi (${reponse.status}) : ${detail.slice(0, 300)}` };
    }
    return { ok: true };
  } catch (probleme) {
    return { ok: false, message: `Resend injoignable : ${String(probleme)}` };
  }
}

const echapper = (texte: string) =>
  texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Mise en page sobre, commune aux e-mails du site : paragraphes et un bouton. */
export function gabaritEmail(paragraphes: string[], bouton?: { libelle: string; lien: string }, apres: string[] = []): string {
  const p = (t: string) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#222">${echapper(t)}</p>`;
  const lienBouton = bouton
    ? `<p style="margin:24px 0"><a href="${echapper(bouton.lien)}" style="display:inline-block;background:#1f3d2b;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:4px;font-size:15px">${echapper(bouton.libelle)}</a></p>`
    : "";
  return `<!DOCTYPE html><html lang="fr"><body style="margin:0;padding:24px;background:#f6f4ef;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:520px;margin:0 auto;background:#ffffff;padding:32px;border:1px solid #e4e0d6">
<p style="margin:0 0 24px;font-size:20px;letter-spacing:3px;color:#1f3d2b">TROOVANTE</p>
${paragraphes.map(p).join("\n")}
${lienBouton}
${apres.map(p).join("\n")}
</div></body></html>`;
}
