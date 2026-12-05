import { expect, test } from "bun:test";
import { parseClaudeArgs } from "../base-action/src/parse-sdk-options";

test("maps known flags and keeps the rest as extraArgs", () => {
  const { options, hasJsonSchema } = parseClaudeArgs(
    `--max-turns 5 --model m --allowedTools "Bash(git log:*),Read" Edit --json-schema '{"type":"object"}' --verbose`,
  );
  expect(options.maxTurns).toBe(5);
  expect(options.model).toBe("m");
  expect(options.allowedTools).toEqual(["Bash(git log:*)", "Read", "Edit"]);
  expect(options.outputFormat).toEqual({
    type: "json_schema",
    schema: { type: "object" },
  });
  expect(options.extraArgs).toEqual({ verbose: null });
  expect(hasJsonSchema).toBe(true);
});

test("append-system-prompt becomes a preset append", () => {
  const { options } = parseClaudeArgs("--append-system-prompt 'be brief'");
  expect(options.systemPrompt).toEqual({
    type: "preset",
    preset: "claude_code",
    append: "be brief",
  });
});
