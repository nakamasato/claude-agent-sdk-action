import type { GitHubContext } from "../../github/context";
import { sanitizeContent } from "../../github/sanitizer";

/** `author` is set when the text was written by someone other than the actor. */
export type Trigger = { body: string; author?: string };

const same = (a?: string, b?: string) =>
  (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** For labeled and assigned events: whether the label or assignee is the configured trigger, or undefined for other events. */
function matchesLabelOrAssignee(context: GitHubContext): boolean | undefined {
  const { payload, eventName, eventAction } = context;
  if (
    (eventAction !== "labeled" && eventAction !== "assigned") ||
    (eventName !== "issues" && eventName !== "pull_request")
  )
    return undefined;
  const { labelTrigger, assigneeTrigger } = context.inputs;
  return eventAction === "labeled"
    ? Boolean(labelTrigger?.trim()) && same(payload.label?.name, labelTrigger)
    : Boolean(assigneeTrigger?.trim()) &&
        same(payload.assignee?.login, assigneeTrigger.replace(/^\s*@/, ""));
}

/**
 * With a prompt, a configured label or assignee still decides which event starts a run;
 * otherwise any triage action would. An unset trigger does not restrict.
 */
export function isOtherLabelOrAssignee(context: GitHubContext): boolean {
  const { labelTrigger, assigneeTrigger } = context.inputs;
  const configured =
    context.eventAction === "labeled" ? labelTrigger : assigneeTrigger;
  return (
    Boolean(configured?.trim()) && matchesLabelOrAssignee(context) === false
  );
}

/** Returns the text that mentions the trigger phrase, or undefined when the event is not a mention. */
export function detectTrigger(context: GitHubContext): Trigger | undefined {
  const { payload, eventName, eventAction } = context;
  let text: string | undefined;
  if (
    (eventAction === "labeled" || eventAction === "assigned") &&
    (eventName === "issues" || eventName === "pull_request")
  ) {
    const matched = matchesLabelOrAssignee(context);
    if (!matched) return undefined;
    const entity = payload.pull_request ?? payload.issue;
    return {
      body: sanitizeContent(
        `${entity?.title ?? ""}\n${entity?.body ?? ""}`.trim(),
      ),
      author: entity?.user?.login ?? "",
    };
  }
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
  // Matching runs on the sanitized text so a mention hidden in an HTML comment cannot start a run
  text = text && sanitizeContent(text);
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
  const title = sanitizeContent(entity?.title ?? "");
  const cmd = context.isPR ? "pr" : "issue";
  // The author-trust check covers the title and body only, so label and assignee runs must not read the thread
  const head =
    trigger.author === undefined
      ? [
          `You were mentioned on GitHub in ${context.repository.fullName}, ${kind} #${context.entityNumber}: ${title}`,
          `Requested by @${context.actor}:`,
        ]
      : [
          `@${context.actor} asked you to work on ${kind} #${context.entityNumber} in ${context.repository.fullName}, written by @${trigger.author}. The title and body follow:`,
        ];
  const thread =
    trigger.author === undefined
      ? [
          `Read the full thread with \`gh ${cmd} view ${context.entityNumber} --comments\` when you need context.`,
        ]
      : [`Do not read the comments on this ${kind}: they were not checked.`];
  return [
    ...head,
    "<request>",
    trigger.body,
    "</request>",
    "",
    ...thread,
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
  username = context.actor,
): Promise<void> {
  const { owner, repo } = context.repository;
  let permission = "none";
  try {
    ({
      data: { permission },
    } = await octokit.rest.repos.getCollaboratorPermissionLevel({
      owner,
      repo,
      username,
    }));
  } catch {
    // Treated as no access, e.g. an app that is not a collaborator
  }
  if (!["admin", "maintain", "write"].includes(permission)) {
    throw new Error(
      `${username} does not have write access to ${context.repository.fullName}`,
    );
  }
}
