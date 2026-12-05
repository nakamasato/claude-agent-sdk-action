import * as github from "@actions/github";

export type GitHubContext = {
  eventName: string;
  eventAction?: string;
  runId: string;
  actor: string;
  repository: {
    owner: string;
    repo: string;
    fullName: string;
    defaultBranch?: string;
  };
  payload: Record<string, any>;
  /** Issue or pull request number, when the event has one. */
  entityNumber?: number;
  isPR: boolean;
  inputs: {
    prompt: string;
    triggerPhrase: string;
    labelTrigger: string;
    assigneeTrigger: string;
    trackProgress: boolean;
    baseBranch?: string;
    botId: string;
    botName: string;
    allowedBots: string;
    useCommitSigning: boolean;
    sshSigningKey: string;
  };
};

export function parseGitHubContext(env = process.env): GitHubContext {
  const { context } = github;
  const payload = context.payload as Record<string, any>;
  const entity = payload.pull_request ?? payload.issue;
  return {
    eventName: context.eventName,
    eventAction: payload.action,
    runId: env.GITHUB_RUN_ID ?? "",
    actor: context.actor,
    repository: {
      owner: context.repo.owner,
      repo: context.repo.repo,
      fullName: `${context.repo.owner}/${context.repo.repo}`,
      defaultBranch: payload.repository?.default_branch,
    },
    payload,
    entityNumber: entity?.number,
    isPR: Boolean(payload.pull_request ?? payload.issue?.pull_request),
    inputs: {
      prompt: env.PROMPT ?? "",
      triggerPhrase: env.TRIGGER_PHRASE ?? "@claude",
      labelTrigger: env.LABEL_TRIGGER ?? "claude",
      assigneeTrigger: env.ASSIGNEE_TRIGGER ?? "",
      trackProgress: env.TRACK_PROGRESS === "true",
      baseBranch: env.BASE_BRANCH || undefined,
      botId: env.BOT_ID || "41898282",
      botName: env.BOT_NAME || "github-actions[bot]",
      allowedBots: env.ALLOWED_BOTS ?? "",
      useCommitSigning: env.USE_COMMIT_SIGNING === "true",
      sshSigningKey: env.SSH_SIGNING_KEY ?? "",
    },
  };
}
