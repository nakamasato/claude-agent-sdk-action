# Tag mode

Mention `@claude` (the `trigger_phrase`) in a new issue, issue or PR comment, or PR review, and the action starts Claude without a `prompt`. It posts one comment and rewrites it while Claude works:

```
### Claude Code is working…

- [x] Read `src/app.ts`
- [ ] Bash `bun test`

[View job](...)
```

When Claude finishes, the comment becomes its final message. A run that fails says so in the same comment.

## Workflow

```yaml
on:
  issue_comment:
    types: [created]
  pull_request_review_comment:
    types: [created]
  pull_request_review:
    types: [submitted]
  issues:
    types: [opened]

jobs:
  claude:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      issues: write
      pull-requests: write
    steps:
      - uses: actions/checkout@v7
      - uses: nakamasato/claude-agent-sdk-action@v0
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
```

## Behavior

- Only users with write access to the repository can start a run.
- Claude reads the thread and pushes with `gh` and `git`. Without `--allowedTools` in `claude_args`, it may use Read, Edit, Write, Glob, Grep, `Bash(git:*)` and `Bash(gh:*)`.
- Each step shows the tool and its main argument (a file path or the first part of a command), so do not put secrets on command lines.
- Updates are throttled to one write every 3 seconds.
- `track_progress: true` gives the same live comment to runs that use `prompt`.
- Not supported yet: `assignee_trigger` and `label_trigger`.
