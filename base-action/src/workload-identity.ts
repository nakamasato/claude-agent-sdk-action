import * as core from "@actions/core";

type Env = Record<string, string | undefined>;

const DEFAULT_AUDIENCE = "https://api.anthropic.com";

export function isWorkloadIdentityConfigured(env: Env): boolean {
  return Boolean(
    env.ANTHROPIC_FEDERATION_RULE_ID && env.ANTHROPIC_ORGANIZATION_ID,
  );
}

/** Trades an identity provider's JWT for a short-lived Anthropic access token. */
export async function exchangeIdentityToken(
  env: Env,
  assertion: string,
  fetchFn: typeof fetch = fetch,
): Promise<string> {
  const baseUrl = (
    env.ANTHROPIC_BASE_URL || "https://api.anthropic.com"
  ).replace(/\/+$/, "");
  const response = await fetchFn(`${baseUrl}/v1/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
      federation_rule_id: env.ANTHROPIC_FEDERATION_RULE_ID,
      organization_id: env.ANTHROPIC_ORGANIZATION_ID,
      ...(env.ANTHROPIC_SERVICE_ACCOUNT_ID && {
        service_account_id: env.ANTHROPIC_SERVICE_ACCOUNT_ID,
      }),
      ...(env.ANTHROPIC_WORKSPACE_ID && {
        workspace_id: env.ANTHROPIC_WORKSPACE_ID,
      }),
    }),
  });
  if (!response.ok) {
    throw new Error(
      `Workload identity token exchange failed (${response.status}): ${await response.text()}`,
    );
  }
  const { access_token } = (await response.json()) as { access_token?: string };
  if (!access_token)
    throw new Error(
      "Workload identity token exchange returned no access_token",
    );
  return access_token;
}

/**
 * Authenticates with the job's GitHub OIDC token when a federation rule is configured.
 * A static key or OAuth token takes precedence, so it is left alone. The access token is not
 * refreshed, so a job that outlives the rule's token lifetime (default 1 hour) will fail.
 */
export async function setupWorkloadIdentity(
  env: Env = process.env,
  getIdToken: (audience: string) => Promise<string> = core.getIDToken,
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  if (env.ANTHROPIC_API_KEY || env.CLAUDE_CODE_OAUTH_TOKEN) return false;
  if (!isWorkloadIdentityConfigured(env)) return false;

  const jwt = await getIdToken(env.ANTHROPIC_OIDC_AUDIENCE || DEFAULT_AUDIENCE);
  const token = await exchangeIdentityToken(env, jwt, fetchFn);
  core.setSecret(token);
  env.ANTHROPIC_AUTH_TOKEN = token;
  return true;
}
