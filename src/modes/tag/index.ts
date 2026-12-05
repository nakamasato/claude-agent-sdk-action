import type { GitHubContext } from "../../github/context";

export type Trigger = { body: string };

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Returns the text that mentions the trigger phrase, or undefined when the event is not a mention. */
export function detectTrigger(context: GitHubContext): Trigger | undefined {
  const { payload, eventName, eventAction } = context;
  let text: string | undefined;
  if (
    eventName === "issue_comment" ||
    eventName === "pull_request_review_comment"
  ) {
    if (eventAction === "created") text = payload.comment?.body;
  } else if (eventName === "pull_request_review") {
    if (eventAction === "submitted") text = payload.review?.body;
  } else if (eventName === "issues") {
    if (eventAction === "opened") {
      text = `${payload.issue?.title ?? ""}\n${payload.issue?.body ?? ""}`;
    }
  }
  const phrase = context.inputs.triggerPhrase;
  if (!text || !phrase) return undefined;
  // The phrase must stand alone so "@claude-bot" or "foo@claude" do not match
  const pattern = new RegExp(`(^|\\s)${escapeRegExp(phrase)}(?![\\w-])`);
  return pattern.test(text) ? { body: text } : undefined;
}

export function buildTagPrompt(
  context: GitHubContext,
  trigger: Trigger,
): string {
  const entity = context.payload.pull_request ?? context.payload.issue;
  const kind = context.isPR ? "pull request" : "issue";
  const next = context.isPR
    ? `Run \`gh pr checkout ${context.entityNumber}\` before changing code, and push commits to that pull request's branch.`
    : "Push changes to a new branch and open a pull request with `gh pr create`.";
  return [
    `You were mentioned on GitHub in ${context.repository.fullName}, ${kind} #${context.entityNumber}: ${entity?.title ?? ""}`,
    `Requested by @${context.actor}:`,
    "<request>",
    trigger.body,
    "</request>",
    "",
    `Read the full thread with \`gh ${context.isPR ? "pr" : "issue"} view ${context.entityNumber} --comments\` when you need context.`,
    next,
    "Your final message is posted as a comment automatically, so put your answer there instead of commenting with gh.",
  ].join("\n");
}

type PermissionApi = {
  rest: {
    repos: {
      getCollaboratorPermissionLevel(args: {
        owner: string;
        repo: string;
        username: string;
      }): Promise<{ data: { permission: string } }>;
    };
  };
};

/** Anyone can comment on a public repository, so only users who can write may start a run. */
export async function assertWriteAccess(
  octokit: PermissionApi,
  context: GitHubContext,
): Promise<void> {
  const { owner, repo } = context.repository;
  let permission = "none";
  try {
    ({
      data: { permission },
    } = await octokit.rest.repos.getCollaboratorPermissionLevel({
      owner,
      repo,
      username: context.actor,
    }));
  } catch {
    // Treated as no access, e.g. an app that is not a collaborator
  }
  if (!["admin", "maintain", "write"].includes(permission)) {
    throw new Error(
      `${context.actor} does not have write access to ${context.repository.fullName}`,
    );
  }
}
