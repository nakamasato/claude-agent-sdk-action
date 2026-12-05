# Agent SDK or `claude -p`

This action uses the Claude Agent SDK. Both options run the same Claude Code engine, and the SDK starts the Claude Code binary as a child process. The [monthly API credits FAQ](https://support.claude.com/en/articles/17154008) covers both when they run with an API key from a linked Claude Console organization, so the choice does not decide whether the credits apply.

|                      | Agent SDK                                         | `claude -p`                             |
| -------------------- | ------------------------------------------------- | --------------------------------------- |
| Interface            | Typed options and messages                        | CLI flags and JSON lines to parse       |
| Claude Code binary   | Bundled with the SDK package                      | Needs a separate install step           |
| Programmatic control | Permission callbacks, hooks, in-process MCP tools | Not available                           |
| Amount of code       | A thin wrapper around `query()`                   | A thin wrapper around a subprocess call |

The SDK is used for the typed interface and for programmatic control later, such as review comments through in-process tools. If those turn out to be unnecessary, `claude -p --output-format stream-json` is a simpler replacement.

Whether runs through this action are billed as Agent SDK usage, and not as claude-code-action usage, is not verified yet.
