import { expect, test } from "bun:test";
import {
  assertWriteAccess,
  buildTagPrompt,
  detectTrigger,
} from "../src/modes/tag";
import { ProgressTracker, renderProgress } from "../src/github/progress";
import type { GitHubContext } from "../src/github/context";

const ctx = (over: Partial<GitHubContext> = {}): GitHubContext => ({
  eventName: "issue_comment",
  eventAction: "created",
  runId: "1",
  actor: "alice",
  repository: { owner: "example", repo: "repo", fullName: "example/repo" },
  payload: { comment: { body: "@claude please fix" }, issue: { title: "Bug" } },
  entityNumber: 7,
  isPR: false,
  inputs: { triggerPhrase: "@claude" } as GitHubContext["inputs"],
  ...over,
});

test("detects the phrase only as a standalone mention", () => {
  expect(detectTrigger(ctx())?.body).toContain("please fix");
  const other = (body: string) => ctx({ payload: { comment: { body } } });
  expect(detectTrigger(other("hey @claude-bot"))).toBeUndefined();
  expect(detectTrigger(other("mail@claude"))).toBeUndefined();
  expect(detectTrigger(other("ok, @claude."))).toBeDefined();
  expect(detectTrigger(ctx({ eventAction: "edited" }))).toBeUndefined();
});

test("reads reviews and new issues", () => {
  expect(
    detectTrigger(
      ctx({
        eventName: "pull_request_review",
        eventAction: "submitted",
        payload: { review: { body: "@claude look" } },
      }),
    ),
  ).toBeDefined();
  expect(
    detectTrigger(
      ctx({
        eventName: "issues",
        eventAction: "opened",
        payload: { issue: { title: "t", body: "@claude do it" } },
      }),
    ),
  ).toBeDefined();
});

test("the prompt names the entity and tells Claude how to reach a PR branch", () => {
  const pr = ctx({ isPR: true });
  expect(buildTagPrompt(pr, { body: "x" })).toContain("gh pr checkout 7");
  expect(buildTagPrompt(ctx(), { body: "x" })).toContain("gh pr create");
});

test("only writers pass the permission check", async () => {
  const api = (permission: string) => ({
    rest: {
      repos: {
        getCollaboratorPermissionLevel: async () => ({ data: { permission } }),
      },
    },
  });
  await assertWriteAccess(api("write"), ctx());
  await expect(assertWriteAccess(api("read"), ctx())).rejects.toThrow(
    "write access",
  );
});

test("the tracker checks off steps and writes the final result", async () => {
  const bodies: string[] = [];
  const tracker = new ProgressTracker(
    async (b) => void bodies.push(b),
    "https://example.com/run",
    0,
  );
  tracker.onMessage({
    type: "assistant",
    message: {
      content: [
        { type: "tool_use", name: "Read", input: { file_path: "src/a.ts" } },
      ],
    },
  } as any);
  await new Promise((r) => setTimeout(r, 10));
  expect(bodies.at(-1)).toContain("- [ ] Read `src/a.ts`");

  tracker.onMessage({ type: "user" } as any);
  await tracker.finish("success", "All done");
  const last = bodies.at(-1)!;
  expect(last).toContain("Claude Code finished");
  expect(last).toContain("All done");
  expect(last).toContain("- [x] Read");
});

test("long step lists are trimmed", () => {
  const steps = Array.from({ length: 25 }, (_, i) => ({
    label: `s${i}`,
    done: true,
  }));
  expect(renderProgress(steps, "u")).toContain("5 earlier steps");
});
