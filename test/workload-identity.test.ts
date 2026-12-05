import { expect, test } from "bun:test";
import { setupWorkloadIdentity } from "../base-action/src/workload-identity";
import { validateEnvironmentVariables } from "../base-action/src/validate-env";

const federated = () => ({
  ANTHROPIC_FEDERATION_RULE_ID: "fdrl_example",
  ANTHROPIC_ORGANIZATION_ID: "00000000-0000-0000-0000-000000000000",
});

test("exchanges the identity token and exposes the access token", async () => {
  const env: Record<string, string | undefined> = {
    ...federated(),
    ANTHROPIC_WORKSPACE_ID: "wrkspc_example",
  };
  let audience = "";
  let request: { url: string; body: Record<string, string> } | undefined;
  const fetchFn = (async (url: string, init: RequestInit) => {
    request = { url, body: JSON.parse(init.body as string) };
    return Response.json({
      access_token: "sk-ant-oat01-example",
      token_type: "Bearer",
    });
  }) as unknown as typeof fetch;

  const used = await setupWorkloadIdentity(
    env,
    async (a) => ((audience = a), "jwt"),
    fetchFn,
  );

  expect(used).toBe(true);
  expect(audience).toBe("https://api.anthropic.com");
  expect(request?.url).toBe("https://api.anthropic.com/v1/oauth/token");
  expect(request?.body).toMatchObject({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: "jwt",
    federation_rule_id: "fdrl_example",
    workspace_id: "wrkspc_example",
  });
  expect(env.ANTHROPIC_AUTH_TOKEN).toBe("sk-ant-oat01-example");
});

test("an API key takes precedence over federation", async () => {
  const env = { ...federated(), ANTHROPIC_API_KEY: "key" };
  expect(await setupWorkloadIdentity(env)).toBe(false);
});

test("a failed exchange throws with the status", async () => {
  const fetchFn = (async () =>
    new Response("denied", { status: 403 })) as unknown as typeof fetch;
  await expect(
    setupWorkloadIdentity(federated(), async () => "jwt", fetchFn),
  ).rejects.toThrow("403");
});

test("validation accepts the exchanged token and reports partial federation config", () => {
  expect(() =>
    validateEnvironmentVariables({ ANTHROPIC_AUTH_TOKEN: "t" }),
  ).not.toThrow();
  expect(() =>
    validateEnvironmentVariables({
      ANTHROPIC_FEDERATION_RULE_ID: "fdrl_example",
    }),
  ).toThrow("both");
});
