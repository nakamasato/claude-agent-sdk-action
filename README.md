# claude-agent-sdk-code-action

Claude Code Action with Claude Agent SDK: a GitHub Action that runs Claude on GitHub events through the [Claude Agent SDK](https://docs.claude.com/en/api/agent-sdk/overview).

> Status: early development. Only agent mode (an explicit `prompt`) is implemented.

## Why

Max, Ultra, and Team plans include monthly API credits, but [claude-code-action](https://github.com/anthropics/claude-code-action) can't use them. The [official FAQ](https://support.claude.com/en/articles/17154008) says:

> Runs started by the Claude Code GitHub Action, an IDE extension or the Claude desktop app count as Claude Code usage, so API credits don't cover them, even with `-p`.

The credits do cover the Claude Agent SDK when it runs with an API key from a linked Claude Console organization.

This action runs Claude through the Agent SDK so that the monthly credits can be used in GitHub Actions.

## Usage

```yaml
on:
  pull_request:
    types: [opened, synchronize]

jobs:
  claude:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      pull-requests: write
    steps:
      - uses: actions/checkout@v7
      - uses: nakamasato/claude-agent-sdk-action@main
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }} # key from your linked Claude Console organization
          prompt: |
            Review this pull request.
          claude_args: --max-turns 10
```

Input and output names follow [claude-code-action](https://github.com/anthropics/claude-code-action) so workflows can move over with few changes. The code is written from scratch on top of the Claude Agent SDK and shares no source with it.

See [Agent SDK or `claude -p`](docs/agent-sdk-vs-claude-p.md) for why this action uses the Agent SDK.

## Not implemented yet

These inputs are accepted for compatibility but have no effect yet:

- Tag mode: `trigger_phrase`, `assignee_trigger`, `label_trigger`, `track_progress`, `use_sticky_comment`, `classify_inline_comments`, `include_fix_links`, `branch_prefix`, `branch_name_template`
- Trust checks: `allowed_non_write_users`, `allow_fork_prs`, `restrict_untrusted_prs`
- `plugins`, `plugin_marketplaces`, `additional_permissions`, workload identity federation (`anthropic_federation_rule_id` and related inputs)
- Built-in GitHub MCP servers (bring your own with `--mcp-config` in `claude_args`)

## Release

Merging to `main` lets [release-please](https://github.com/googleapis/release-please) open a release PR from Conventional Commits. Merging that PR creates the tag and GitHub release, and moves the major tag (for example `v0`).
