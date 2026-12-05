/** Checks that the credentials for the selected provider are present. */
export function validateEnvironmentVariables(env = process.env): void {
  const providers = [
    env.CLAUDE_CODE_USE_BEDROCK === "1" && "bedrock",
    env.CLAUDE_CODE_USE_VERTEX === "1" && "vertex",
    env.CLAUDE_CODE_USE_FOUNDRY === "1" && "foundry",
  ].filter(Boolean);
  const errors: string[] = [];

  if (providers.length > 1) {
    errors.push("Set only one of use_bedrock, use_vertex and use_foundry.");
  } else if (providers[0] === "bedrock") {
    if (!env.AWS_REGION) errors.push("AWS_REGION is required for Bedrock.");
    if (
      !env.AWS_BEARER_TOKEN_BEDROCK &&
      !(env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY)
    ) {
      errors.push(
        "AWS_BEARER_TOKEN_BEDROCK or AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY is required for Bedrock.",
      );
    }
  } else if (providers[0] === "vertex") {
    if (!env.ANTHROPIC_VERTEX_PROJECT_ID)
      errors.push("ANTHROPIC_VERTEX_PROJECT_ID is required for Vertex AI.");
    if (!env.CLOUD_ML_REGION)
      errors.push("CLOUD_ML_REGION is required for Vertex AI.");
  } else if (providers[0] === "foundry") {
    if (!env.ANTHROPIC_FOUNDRY_RESOURCE && !env.ANTHROPIC_FOUNDRY_BASE_URL) {
      errors.push(
        "ANTHROPIC_FOUNDRY_RESOURCE or ANTHROPIC_FOUNDRY_BASE_URL is required for Foundry.",
      );
    }
  } else if (
    !env.ANTHROPIC_API_KEY &&
    !env.CLAUDE_CODE_OAUTH_TOKEN &&
    !env.ANTHROPIC_AUTH_TOKEN
  ) {
    errors.push(
      env.ANTHROPIC_FEDERATION_RULE_ID || env.ANTHROPIC_ORGANIZATION_ID
        ? "Workload identity federation needs both anthropic_federation_rule_id and anthropic_organization_id."
        : "anthropic_api_key, claude_code_oauth_token or workload identity federation is required.",
    );
  }

  if (errors.length)
    throw new Error(
      `Invalid environment:\n${errors.map((e) => `  - ${e}`).join("\n")}`,
    );
}
