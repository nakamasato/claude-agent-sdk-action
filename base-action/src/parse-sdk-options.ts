import { readFileSync } from "fs";
import { parse as parseShell } from "shell-quote";
import type { Options } from "@anthropic-ai/claude-agent-sdk";

export type ParsedClaudeArgs = {
  options: Options;
  hasJsonSchema: boolean;
};

// Commas inside parentheses belong to a tool pattern, e.g. Bash(git log:*)
const splitTools = (v: string) =>
  v
    .split(/,(?![^()]*\))/)
    .map((s) => s.trim())
    .filter(Boolean);

/** Turns the `claude_args` input (CLI-style flags) into Agent SDK options. */
export function parseClaudeArgs(claudeArgs: string): ParsedClaudeArgs {
  const tokens = parseShell(claudeArgs).filter(
    (t): t is string => typeof t === "string",
  );
  const options: Options = {};
  const extraArgs: Record<string, string | null> = {};
  const mcpServers: NonNullable<Options["mcpServers"]> = {};
  let appendSystemPrompt: string | undefined;
  let hasJsonSchema = false;

  for (let i = 0; i < tokens.length; i++) {
    const flag = tokens[i]!;
    if (!flag.startsWith("--")) continue;
    const values: string[] = [];
    while (i + 1 < tokens.length && !tokens[i + 1]!.startsWith("--"))
      values.push(tokens[++i]!);
    const value = values.join(" ");

    switch (flag) {
      case "--allowedTools":
      case "--allowed-tools":
        options.allowedTools = [
          ...(options.allowedTools ?? []),
          ...values.flatMap(splitTools),
        ];
        break;
      case "--disallowedTools":
      case "--disallowed-tools":
        options.disallowedTools = [
          ...(options.disallowedTools ?? []),
          ...values.flatMap(splitTools),
        ];
        break;
      case "--max-turns":
        options.maxTurns = Number(value);
        break;
      case "--model":
        options.model = value;
        break;
      case "--fallback-model":
        options.fallbackModel = value;
        break;
      case "--system-prompt":
        options.systemPrompt = value;
        break;
      case "--append-system-prompt":
        appendSystemPrompt = value;
        break;
      case "--permission-mode":
        options.permissionMode = value as Options["permissionMode"];
        break;
      case "--mcp-config": {
        const json = value.trimStart().startsWith("{")
          ? value
          : readFileSync(value, "utf-8");
        Object.assign(mcpServers, JSON.parse(json).mcpServers);
        break;
      }
      case "--json-schema":
        options.outputFormat = {
          type: "json_schema",
          schema: JSON.parse(value),
        };
        hasJsonSchema = true;
        break;
      default:
        extraArgs[flag.slice(2)] = values.length ? value : null;
    }
  }

  if (Object.keys(mcpServers).length) options.mcpServers = mcpServers;
  if (Object.keys(extraArgs).length) options.extraArgs = extraArgs;
  if (appendSystemPrompt !== undefined) {
    options.systemPrompt =
      typeof options.systemPrompt === "string"
        ? `${options.systemPrompt}\n\n${appendSystemPrompt}`
        : { type: "preset", preset: "claude_code", append: appendSystemPrompt };
  }
  return { options, hasJsonSchema };
}
