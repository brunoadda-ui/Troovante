import "server-only";

/**
 * Proposition de description d'un objet déposé, rédigée par l'IA d'OpenAI
 * à partir de ce que le vendeur a saisi (nom, catégorie, listes, époque) et
 * de la photo principale. Le texte n'est qu'un brouillon : le vendeur le
 * relit et le corrige avant d'envoyer son dépôt.
 */

const cleOpenAI = process.env.OPENAI_API_KEY?.trim() || undefined;
// Modèle qui lit les photos, rapide et peu coûteux. Modifiable sans toucher au code.
const MODELE = process.env.OPENAI_MODELE?.trim() || "gpt-5.4-mini";

export const descriptionIAConfiguree = Boolean(cleOpenAI);

export type InfosObjet = {
  nom: string;
  categorie: string;
  /** Les listes remplies, dans l'ordre du formulaire : [« Sous-catégorie », « Commode »], [« Style », « Louis XV »]… */
  caracteristiques: [string, string][];
  origine: string;
  /** Photo principale réduite, en « data:image/jpeg;base64,… ». */
  photo?: string;
};

export type ResultatDescription = { ok: true; texte: string } | { ok: false; message: string };

const CONSIGNES = `Tu rédiges les descriptions des objets proposés sur TROOVANTE, une galerie en ligne d'objets anciens, de design et de créateurs, choisis par des marchands.

À partir des informations données et de la photo, écris la description de l'objet à vendre :
- en français, 3 ou 4 phrases, en un seul paragraphe, sans titre, sans liste, sans guillemets ;
- sur un ton de galerie : sobre, précis, élégant, sans superlatifs publicitaires ni points d'exclamation ;
- dis ce qu'est l'objet, ce qui caractérise son style et son époque, et ce qui le rend singulier (forme, matière, décor, savoir-faire) ;
- décris uniquement l'objet à vendre : ignore le fond, le décor et les objets voisins de la photo, et ne parle jamais de « la photo » ;
- n'invente rien : pas de provenance, d'atelier, d'auteur, de signature, de date ni de matière qui ne soient donnés ou clairement visibles. En cas de doute, reste général ;
- ne parle ni du prix, ni des dimensions, ni de l'état de conservation (ils ont leurs propres rubriques).

Réponds uniquement par le texte de la description.`;

export async function proposerDescription(infos: InfosObjet): Promise<ResultatDescription> {
  if (!cleOpenAI) {
    return { ok: false, message: "La rédaction automatique n’est pas encore activée sur le site. Écrivez la description vous-même." };
  }

  const lignes = [
    infos.nom && `Nom donné par le vendeur : ${infos.nom}`,
    infos.categorie && `Catégorie : ${infos.categorie}`,
    ...infos.caracteristiques.map(([libelle, valeur]) => `${libelle} : ${valeur}`),
    infos.origine && `Époque et origine : ${infos.origine}`,
  ].filter(Boolean);

  const contenu: unknown[] = [{ type: "text", text: lignes.join("\n") || "Aucune information saisie." }];
  if (infos.photo) contenu.push({ type: "image_url", image_url: { url: infos.photo, detail: "low" } });

  try {
    const reponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${cleOpenAI}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODELE,
        reasoning_effort: "low",
        max_completion_tokens: 1200,
        messages: [
          { role: "system", content: CONSIGNES },
          { role: "user", content: contenu },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });

    const donnees = await reponse.json().catch(() => null);
    if (!reponse.ok) {
      console.error("Description IA refusée :", reponse.status, JSON.stringify(donnees).slice(0, 500));
      return { ok: false, message: "La proposition n’a pas pu être rédigée pour le moment. Réessayez dans un instant." };
    }

    const texte = String(donnees?.choices?.[0]?.message?.content ?? "")
      .trim()
      .replace(/^["«»\s]+|["«»\s]+$/g, "");
    if (!texte) return { ok: false, message: "La proposition est revenue vide. Réessayez." };
    return { ok: true, texte: texte.slice(0, 4000) };
  } catch (probleme) {
    console.error("Description IA impossible :", probleme);
    return { ok: false, message: "La proposition n’a pas pu être rédigée (délai dépassé). Réessayez." };
  }
}
