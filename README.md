# claude-agent-sdk-code-action

Claude Code Action with Claude Agent SDK: a GitHub Action that runs Claude on GitHub events through the [Claude Agent SDK](https://docs.claude.com/en/api/agent-sdk/overview).

> Status: work in progress. Nothing is implemented yet.

## Why

Max, Ultra, and Team plans include monthly API credits, but runs started by [claude-code-action](https://github.com/anthropics/claude-code-action) (the Claude Code GitHub Action) don't use them. According to the [official FAQ](https://support.claude.com/en/articles/17154008), they "count as Claude Code usage, so API credits don't cover them". The credits do cover the Claude Agent SDK when it runs with an API key from a linked Claude Console organization.

This action runs Claude through the Agent SDK so that the monthly credits can be used in GitHub Actions.

## Goal

Run Claude in a GitHub Actions workflow for any task, not only code review (for example PR review, issue triage, and implementing changes).

## Planned usage

```yaml
# Interface is not final.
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
      - uses: actions/checkout@v6
      - uses: nakamasato/claude-agent-sdk-code-action@main
```
