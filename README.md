# claude-agent-sdk-action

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

## Docs

- [Agent SDK or `claude -p`](docs/agent-sdk-vs-claude-p.md)
- [Tag mode (`@claude` mentions)](docs/tag-mode.md)
- [Not implemented yet](docs/not-implemented.md)
- [Workload identity federation](docs/workload-identity-federation.md)
- [Release](docs/release.md)
