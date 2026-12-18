/*
 * Le menu s'est appelé « Créateurs » (/createurs) quelques heures le 18 décembre 2026,
 * avec une redirection permanente /talents → /createurs que certains navigateurs ont
 * gardée en mémoire. Rediriger /createurs vers /talents ferait tourner ces navigateurs
 * en boucle : la même page est donc servie aux deux adresses.
 */
export { default, generateMetadata } from "../../talents/[[...chemin]]/page";
