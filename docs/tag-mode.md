# Tag mode

Mention `@claude` (the `trigger_phrase`) in a new issue, issue or PR comment, or PR review, add the `label_trigger` label (default `claude`) to an issue or PR, or assign the `assignee_trigger` user to it, and the action starts Claude without a `prompt`. A label or assignee run uses the title and body as the request. It posts one comment and rewrites it while Claude works:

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
    types: [opened, labeled, assigned]
  pull_request:
    types: [labeled, assigned]

jobs:
  claude:
    runs-on: ubuntu-latest
    # An issue created with a label or assignee fires several events at once
    concurrency:
      group: claude-${{ github.event.issue.number || github.event.pull_request.number }}
      cancel-in-progress: false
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
- A label or assignee run also needs the issue or PR author to have write access. Otherwise it is skipped, because the title and body become Claude's request. Claude is told not to read the comments of these runs, since they are not checked.
- HTML comments, invisible characters, image alt text, link titles, hidden HTML attributes and GitHub tokens are removed from the text Claude receives. Review other people's text before you label or assign it, since visible text is still passed as is.
- Claude reads the thread and pushes with `gh` and `git`. Without `--allowedTools` in `claude_args`, it may use Read, Edit, Write, Glob, Grep, `Bash(git:*)` and `Bash(gh:*)`.
- Each step shows the tool and its main argument (a file path or the first part of a command), so do not put secrets on command lines.
- Updates are throttled to one write every 3 seconds.
- With a `prompt`, a `labeled` or `assigned` event starts a run only when the label is `label_trigger` or the assignee is `assignee_trigger`, if one is set. Events from other labels and users are skipped.
- `track_progress: true` gives the same live comment to runs that use `prompt`.
