/**
 * Cakto OAuth2 client. Runs only on the server: CLIENT_ID and CLIENT_SECRET
 * never leave this module and are never sent to the browser.
 */

type TokenResponse = {
  access_token?: string;
  token_type?: string;
  expires_in?: number;
};

let cachedToken: { value: string; expiresAt: number } | null = null;

export class CaktoNotConfiguredError extends Error {
  constructor(public missing: string[]) {
    super("Credenciais da Cakto não configuradas.");
    this.name = "CaktoNotConfiguredError";
  }
}

export function caktoMissingCredentials(): string[] {
  return ["CAKTO_CLIENT_ID", "CAKTO_CLIENT_SECRET", "CAKTO_WEBHOOK_SECRET"].filter(
    (name) => !process.env[name],
  );
}

export function caktoBaseUrl(): string {
  return (process.env["CAKTO_API_BASE_URL"] ?? "https://api.cakto.com.br").replace(/\/$/, "");
}

/** Client-credentials grant with in-memory caching until shortly before expiry. */
export async function getCaktoAccessToken(): Promise<string> {
  const clientId = process.env["CAKTO_CLIENT_ID"];
  const clientSecret = process.env["CAKTO_CLIENT_SECRET"];
  if (!clientId || !clientSecret) {
    throw new CaktoNotConfiguredError(
      ["CAKTO_CLIENT_ID", "CAKTO_CLIENT_SECRET"].filter((name) => !process.env[name]),
    );
  }

  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 30_000) return cachedToken.value;

  const tokenUrl =
    process.env["CAKTO_OAUTH_TOKEN_URL"] ?? `${caktoBaseUrl()}/api/v1/oauth/token`;

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
  });
  const scope = process.env["CAKTO_OAUTH_SCOPE"];
  if (scope) body.set("scope", scope);

  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      // Some deployments require Basic auth instead of body credentials; both are sent.
      Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
    },
    body,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error(`[cakto] OAuth falhou: ${response.status} ${detail.slice(0, 500)}`);
    throw new Error(`Cakto OAuth respondeu ${response.status}`);
  }

  const payload = (await response.json()) as TokenResponse;
  if (!payload.access_token) throw new Error("Cakto OAuth não retornou access_token.");

  cachedToken = {
    value: payload.access_token,
    expiresAt: now + (payload.expires_in ?? 3600) * 1000,
  };
  return cachedToken.value;
}

/** Authenticated call to the Cakto API using the OAuth2 access token. */
export async function caktoFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getCaktoAccessToken();
  const url = `${caktoBaseUrl()}/${path.replace(/^\//, "")}`;
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "application/json");
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(url, { ...init, headers });
}

export function resetCaktoTokenCache() {
  cachedToken = null;
}
