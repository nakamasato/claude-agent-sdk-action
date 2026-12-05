#!/usr/bin/env bun

import * as core from "@actions/core";
import { appendFile } from "fs/promises";
import { parseGitHubContext } from "../github/context";
import { prepareAgentMode } from "../modes/agent";
import { parseClaudeArgs } from "../../base-action/src/parse-sdk-options";
import { validateEnvironmentVariables } from "../../base-action/src/validate-env";
import { escapeConsoleOutput } from "../../base-action/src/log";
import { runClaude } from "../../base-action/src/run-claude";
import { setupWorkloadIdentity } from "../../base-action/src/workload-identity";

const SECRET_ENV = [
  "ANTHROPIC_API_KEY",
  "CLAUDE_CODE_OAUTH_TOKEN",
  "OVERRIDE_GITHUB_TOKEN",
];

async function run() {
  let githubToken: string | undefined;
  let branchName: string | undefined;
  try {
    for (const name of SECRET_ENV)
      if (process.env[name]) core.setSecret(process.env[name]!);

    const context = parseGitHubContext();
    githubToken =
      process.env.OVERRIDE_GITHUB_TOKEN || process.env.DEFAULT_WORKFLOW_TOKEN;
    if (!githubToken) throw new Error("No GitHub token available");
    process.env.GITHUB_TOKEN = githubToken;
    process.env.GH_TOKEN = githubToken;

    if (!context.inputs.prompt) {
      console.log(
        "No prompt provided. Only agent mode (explicit prompt) is supported, so nothing to do.",
      );
      return;
    }

    const prepared = await prepareAgentMode({ context, githubToken });
    branchName = prepared.branchInfo.claudeBranch;
    await setupWorkloadIdentity();
    validateEnvironmentVariables();

    const { options, hasJsonSchema } = parseClaudeArgs(prepared.claudeArgs);
    options.permissionMode ??= "acceptEdits";
    options.settingSources ??= ["user", "project", "local"];
    if (process.env.INPUT_SETTINGS)
      options.settings = process.env.INPUT_SETTINGS;
    if (process.env.ANTHROPIC_MODEL)
      options.model ??= process.env.ANTHROPIC_MODEL;
    if (process.env.PATH_TO_CLAUDE_CODE_EXECUTABLE) {
      options.pathToClaudeCodeExecutable =
        process.env.PATH_TO_CLAUDE_CODE_EXECUTABLE;
    }

    const result = await runClaude(prepared.promptFile, {
      options,
      hasJsonSchema,
      showFullOutput: process.env.INPUT_SHOW_FULL_OUTPUT === "true",
    });

    if (result.executionFile)
      core.setOutput("execution_file", result.executionFile);
    if (result.sessionId) core.setOutput("session_id", result.sessionId);
    if (result.structuredOutput)
      core.setOutput("structured_output", result.structuredOutput);
    core.setOutput("conclusion", result.conclusion);

    if (
      process.env.DISPLAY_REPORT === "true" &&
      result.resultText &&
      process.env.GITHUB_STEP_SUMMARY
    ) {
      await appendFile(
        process.env.GITHUB_STEP_SUMMARY,
        `## Claude Code Report\n\n${result.resultText}\n`,
      );
    }
    if (result.conclusion === "failure")
      core.setFailed("Claude execution failed");
  } catch (error) {
    core.setOutput("conclusion", "failure");
    core.setFailed(
      `Action failed with error: ${error instanceof Error ? error.message : error}`,
    );
  } finally {
    core.setOutput("branch_name", branchName);
    core.setOutput("github_token", githubToken);
  }
}

if (import.meta.main) {
  escapeConsoleOutput();
  run();
}
