#!/usr/bin/env bun

import * as core from "@actions/core";
import { appendFile } from "fs/promises";
import * as github from "@actions/github";
import { parseGitHubContext } from "../github/context";
import { ProgressTracker } from "../github/progress";
import {
  assertWriteAccess,
  buildTagPrompt,
  detectTrigger,
  isOtherLabelOrAssignee,
} from "../modes/tag";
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
  let tracker: ProgressTracker | undefined;
  try {
    for (const name of SECRET_ENV)
      if (process.env[name]) core.setSecret(process.env[name]!);

    let context = parseGitHubContext();
    githubToken =
      process.env.OVERRIDE_GITHUB_TOKEN || process.env.DEFAULT_WORKFLOW_TOKEN;
    if (!githubToken) throw new Error("No GitHub token available");
    process.env.GITHUB_TOKEN = githubToken;
    process.env.GH_TOKEN = githubToken;

    const octokit = github.getOctokit(githubToken);
    // An explicit prompt selects agent mode; otherwise a mention starts tag mode
    if (context.inputs.prompt && isOtherLabelOrAssignee(context)) {
      console.log(
        "The label or assignee is not the configured trigger, so nothing to do.",
      );
      return;
    }
    const trigger = context.inputs.prompt ? undefined : detectTrigger(context);
    if (!context.inputs.prompt && !trigger) {
      console.log(
        "No prompt provided and no trigger phrase found, so nothing to do.",
      );
      return;
    }
    if (trigger) {
      // A label or assignment points Claude at text its author wrote, so both people need write access; either failing is a quiet skip
      if (trigger.author === undefined) {
        await assertWriteAccess(octokit, context);
      } else {
        for (const user of [context.actor, trigger.author]) {
          try {
            await assertWriteAccess(octokit, context, user);
          } catch (error) {
            console.log(
              `Skipping: ${error instanceof Error ? error.message : error}`,
            );
            return;
          }
        }
      }
      context = {
        ...context,
        inputs: {
          ...context.inputs,
          prompt: buildTagPrompt(context, trigger),
        },
      };
    }

    const prepared = await prepareAgentMode({ context, githubToken });
    branchName = prepared.branchInfo.claudeBranch;
    await setupWorkloadIdentity();
    validateEnvironmentVariables();

    const { options, hasJsonSchema } = parseClaudeArgs(prepared.claudeArgs);
    if (trigger) {
      options.allowedTools ??= [
        "Read",
        "Edit",
        "Write",
        "Glob",
        "Grep",
        "Bash(git:*)",
        "Bash(gh:*)",
      ];
    }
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

    if ((trigger || context.inputs.trackProgress) && context.entityNumber) {
      const { owner, repo } = context.repository;
      const issue_number = context.entityNumber;
      const { data } = await octokit.rest.issues.createComment({
        owner,
        repo,
        issue_number,
        body: "### Claude Code is working…",
      });
      const runUrl = `${process.env.GITHUB_SERVER_URL ?? "https://github.com"}/${owner}/${repo}/actions/runs/${context.runId}`;
      tracker = new ProgressTracker(async (body) => {
        await octokit.rest.issues.updateComment({
          owner,
          repo,
          comment_id: data.id,
          body,
        });
      }, runUrl);
    }

    const result = await runClaude(prepared.promptFile, {
      options,
      hasJsonSchema,
      showFullOutput: process.env.INPUT_SHOW_FULL_OUTPUT === "true",
      onMessage: tracker?.onMessage,
    });
    await tracker?.finish(result.conclusion, result.resultText);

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
    await tracker?.finish(
      "failure",
      error instanceof Error ? error.message : String(error),
    );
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
