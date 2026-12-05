# Workload identity federation

Set `anthropic_federation_rule_id` and `anthropic_organization_id` instead of an API key, and give the job `id-token: write`. The action requests the job's GitHub OIDC token, exchanges it for a short-lived Anthropic access token, and passes it to Claude as `ANTHROPIC_AUTH_TOKEN`.

```yaml
permissions:
  id-token: write
  contents: read
steps:
  - uses: nakamasato/claude-agent-sdk-action@main
    with:
      anthropic_federation_rule_id: fdrl_...
      anthropic_organization_id: <organization UUID>
      prompt: ...
```

- `anthropic_service_account_id` and `anthropic_workspace_id` are optional. The workspace is required when the rule covers more than one.
- `anthropic_oidc_audience` defaults to `https://api.anthropic.com`. It must match the rule.
- `anthropic_api_key` and `claude_code_oauth_token` take precedence when set.
- The access token is not refreshed. A job that runs longer than the rule's token lifetime (1 hour by default) fails.
- See the [official guide](https://platform.claude.com/docs/en/manage-claude/workload-identity-federation) for creating the rule.
