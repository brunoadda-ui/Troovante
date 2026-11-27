/** Les redirections de Next.js voyagent comme des erreurs marquées « NEXT_REDIRECT » : il faut les laisser passer. */
export const estRedirection = (probleme: unknown) =>
  typeof probleme === "object" &&
  probleme !== null &&
  "digest" in probleme &&
  String((probleme as { digest: unknown }).digest).startsWith("NEXT_REDIRECT");
