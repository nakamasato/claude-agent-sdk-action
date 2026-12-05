import { expect, test } from "bun:test";

test("run.ts skips with exit 0 when no prompt is given", () => {
  const proc = Bun.spawnSync(["bun", "src/entrypoints/run.ts"], {
    env: {
      PATH: process.env.PATH!,
      GITHUB_REPOSITORY: "example/repo",
      GITHUB_EVENT_NAME: "workflow_dispatch",
      GITHUB_ACTOR: "alice",
      GITHUB_RUN_ID: "1",
      DEFAULT_WORKFLOW_TOKEN: "dummy",
    },
  });
  expect(proc.exitCode).toBe(0);
  expect(proc.stdout.toString()).toContain("No prompt provided");
});
