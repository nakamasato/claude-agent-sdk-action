import { mkdir, writeFile } from "fs/promises";
import { configureGitAuth } from "../../github/git-auth";
import type { GitHubContext } from "../../github/context";

function checkHumanActor(context: GitHubContext): void {
  const sender = context.payload.sender as
    | { type?: string; login?: string }
    | undefined;
  if (sender?.type !== "Bot") return;
  const allowed = context.inputs.allowedBots.split(",").map((s) => s.trim());
  if (allowed.includes("*") || allowed.includes(sender.login ?? "")) return;
  throw new Error(
    `Workflow initiated by a bot (${sender.login}). Add it to allowed_bots, or use '*' to allow all bots.`,
  );
}

/** Agent mode: runs whenever an explicit prompt is given, with no mention checks or tracking comment. */
export async function prepareAgentMode({
  context,
  githubToken,
}: {
  context: GitHubContext;
  githubToken: string;
}) {
  // Stops bots from triggering each other in a loop
  checkHumanActor(context);

  if (context.inputs.sshSigningKey || context.inputs.useCommitSigning) {
    console.warn(
      "Commit signing is not implemented yet; commits will be unsigned.",
    );
  }
  try {
    configureGitAuth(githubToken, context);
  } catch (error) {
    // Claude can still work read-only without push access
    console.error("Failed to configure git authentication:", error);
  }

  const promptDir = `${process.env.RUNNER_TEMP || "/tmp"}/claude-prompts`;
  await mkdir(promptDir, { recursive: true });
  const promptFile = `${promptDir}/claude-prompt.txt`;
  await writeFile(promptFile, context.inputs.prompt);

  const baseBranch =
    context.inputs.baseBranch || context.repository.defaultBranch || "main";
  return {
    promptFile,
    claudeArgs: process.env.CLAUDE_ARGS ?? "",
    branchInfo: {
      baseBranch,
      claudeBranch: process.env.CLAUDE_BRANCH || undefined,
    },
  };
}
