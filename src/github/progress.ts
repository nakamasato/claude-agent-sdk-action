import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";

type Step = { label: string; done: boolean };

const MAX_STEPS = 20;
const MAX_LABEL = 80;
const MAX_BODY = 60000;

const clean = (s: string) =>
  s.replace(/\s+/g, " ").replace(/`/g, "'").trim().slice(0, MAX_LABEL);

/** One line per tool call. Only the main argument is shown, since the comment is public. */
export function describeTool(
  name: string,
  input: Record<string, any> = {},
): string {
  const arg =
    input.file_path ??
    input.path ??
    input.pattern ??
    input.command ??
    input.url ??
    input.query;
  return arg ? `${name} \`${clean(String(arg))}\`` : name;
}

export function renderProgress(
  steps: Step[],
  runUrl: string,
  status: "running" | "success" | "failure" = "running",
  resultText = "",
): string {
  const title = {
    running: "Claude Code is working…",
    success: "Claude Code finished",
    failure: "Claude Code failed",
  }[status];
  const hidden = steps.length - MAX_STEPS;
  const lines = [
    ...(hidden > 0 ? [`- … ${hidden} earlier steps`] : []),
    ...steps
      .slice(-MAX_STEPS)
      .map((s) => `- [${s.done ? "x" : " "}] ${s.label}`),
  ].join("\n");
  const parts = [`### ${title}`];
  if (resultText) parts.push(resultText.slice(0, MAX_BODY));
  if (lines) {
    parts.push(
      status === "running"
        ? lines
        : `<details><summary>Steps</summary>\n\n${lines}\n\n</details>`,
    );
  }
  parts.push(`[View job](${runUrl})`);
  return parts.join("\n\n");
}

/** Mirrors the SDK message stream into a single comment, rewriting it at most once per interval. */
export class ProgressTracker {
  private steps: Step[] = [];
  private lastWrite = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private write: (body: string) => Promise<void>,
    private runUrl: string,
    private intervalMs = 3000,
  ) {}

  onMessage = (message: SDKMessage): void => {
    if (message.type === "user") {
      for (const s of this.steps) s.done = true;
    } else if (message.type === "assistant") {
      const blocks = (message.message?.content ?? []) as any[];
      for (const b of blocks) {
        if (b.type === "tool_use") {
          this.steps.push({
            label: describeTool(b.name, b.input),
            done: false,
          });
        }
      }
    } else return;
    this.schedule();
  };

  private schedule() {
    if (this.timer) return;
    const wait = Math.max(0, this.lastWrite + this.intervalMs - Date.now());
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.flush(renderProgress(this.steps, this.runUrl));
    }, wait);
  }

  // Progress is best-effort, so a failed write must not fail the run
  private flush(body: string) {
    this.lastWrite = Date.now();
    this.queue = this.queue
      .then(() => this.write(body))
      .catch((e) => console.error("Failed to update progress comment:", e));
    return this.queue;
  }

  async finish(status: "success" | "failure", resultText = ""): Promise<void> {
    clearTimeout(this.timer);
    this.timer = undefined;
    for (const s of this.steps) s.done = true;
    await this.flush(
      renderProgress(this.steps, this.runUrl, status, resultText),
    );
  }
}
