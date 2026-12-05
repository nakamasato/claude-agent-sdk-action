import * as core from "@actions/core";
import { readFile, writeFile } from "fs/promises";
import { query } from "@anthropic-ai/claude-agent-sdk";
import type {
  Options,
  SDKMessage,
  SDKResultMessage,
} from "@anthropic-ai/claude-agent-sdk";

export type ClaudeRunResult = {
  conclusion: "success" | "failure";
  executionFile?: string;
  sessionId?: string;
  structuredOutput?: string;
  resultText?: string;
};

export async function runClaude(
  promptFile: string,
  {
    options,
    hasJsonSchema,
    showFullOutput,
    onMessage,
  }: {
    options: Options;
    hasJsonSchema: boolean;
    showFullOutput: boolean;
    onMessage?: (message: SDKMessage) => void;
  },
): Promise<ClaudeRunResult> {
  const prompt = await readFile(promptFile, "utf-8");
  const messages: SDKMessage[] = [];
  let result: SDKResultMessage | undefined;
  let sessionId: string | undefined;

  const executionFile = `${process.env.RUNNER_TEMP || "/tmp"}/claude-execution-output.json`;
  try {
    for await (const message of query({ prompt, options })) {
      messages.push(message);
      onMessage?.(message);
      if (message.type === "system" && message.subtype === "init")
        sessionId = message.session_id;
      if (showFullOutput) console.log(JSON.stringify(message, null, 2));
      if (message.type === "result") {
        result = message;
        // The iterator can stay open after the result in some workflow contexts
        break;
      }
    }
  } finally {
    await writeFile(executionFile, JSON.stringify(messages, null, 2));
  }

  if (!result) throw new Error("No result message received from Claude");

  const success = result.subtype === "success" && !result.is_error;
  console.log(
    JSON.stringify({
      subtype: result.subtype,
      is_error: result.is_error,
      num_turns: result.num_turns,
      duration_ms: result.duration_ms,
    }),
  );
  if (!success) {
    const errors = "errors" in result ? result.errors.join(", ") : "";
    core.error(`Claude execution failed (${result.subtype}) ${errors}`.trim());
  }

  const out: ClaudeRunResult = {
    conclusion: success ? "success" : "failure",
    executionFile,
    sessionId,
  };
  if (result.subtype === "success") {
    out.resultText = result.result;
    if (hasJsonSchema) {
      if (success && result.structured_output)
        out.structuredOutput = JSON.stringify(result.structured_output);
      else {
        core.error(
          "--json-schema was given but Claude returned no structured_output",
        );
        out.conclusion = "failure";
      }
    }
  }
  return out;
}
