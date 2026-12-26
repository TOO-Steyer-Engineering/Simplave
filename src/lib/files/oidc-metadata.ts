/**
 * Discovery-Dokument des EasyERP-Anbieters fuer oCIS.
 *
 * Bewusst ohne authorization_endpoint und token_endpoint: in dieser Stufe gibt
 * es keinen Browser-Client, der einen Anmeldefluss durchlaufen wuerde. oCIS
 * selbst ist reiner Resource Server und braucht nur issuer, jwks_uri und
 * userinfo_endpoint -- am laufenden Dienst gemessen, ein Dokument mit genau
 * diesen Angaben genuegt. Kommen spaeter Desktop-Clients dazu, wachsen die
 * beiden Endpunkte hier nach.
 *
 * Ausser dem abschliessenden Schraegstrich wird am uebergebenen Wert nichts
 * angetastet: oCIS vergleicht den Issuer byte-exakt, jede weitere
 * Normalisierung waere eine zweite Wahrheit neben dem iss-Claim des Tokens.
 */
export function buildOpenIdConfiguration(issuerUrl: string): Record<string, unknown> {
  const issuer = issuerUrl.replace(/\/+$/u, "");
  return {
    issuer,
    jwks_uri: `${issuer}/api/files/oidc/jwks.json`,
    userinfo_endpoint: `${issuer}/api/files/oidc/userinfo`,
    id_token_signing_alg_values_supported: ["RS256"],
    response_types_supported: ["code"],
    subject_types_supported: ["public"],
    scopes_supported: ["openid", "profile", "email"],
    claims_supported: ["sub", "iss", "aud", "exp", "iat", "email", "name", "preferred_username"],
  };
}
