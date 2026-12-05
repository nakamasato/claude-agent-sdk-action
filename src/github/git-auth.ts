import { execFileSync } from "child_process";
import type { GitHubContext } from "./context";

function git(...args: string[]): void {
  execFileSync("git", args, { stdio: "inherit" });
}

/** Lets Claude commit and push with the action's token instead of checkout's credential. */
export function configureGitAuth(token: string, context: GitHubContext): void {
  const { botId, botName } = context.inputs;
  const server = new URL(process.env.GITHUB_SERVER_URL || "https://github.com");
  git("config", "user.name", botName);
  git(
    "config",
    "user.email",
    `${botId}+${botName}@users.noreply.${server.host}`,
  );
  try {
    // actions/checkout stores its own credential here and it would win over ours
    git(
      "config",
      "--local",
      "--unset-all",
      `http.${server.origin}/.extraheader`,
    );
  } catch {
    // not set
  }
  git(
    "remote",
    "set-url",
    "origin",
    `https://x-access-token:${token}@${server.host}/${context.repository.fullName}.git`,
  );
}
