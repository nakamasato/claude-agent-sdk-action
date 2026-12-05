/** Keeps Claude's output from being read as workflow commands (lines starting with "::"). */
export function escapeConsoleOutput(): void {
  for (const method of ["log", "info", "warn", "error"] as const) {
    const write = console[method].bind(console);
    console[method] = (...args: unknown[]) => {
      const text = args
        .map((a) => (typeof a === "string" ? a : Bun.inspect(a, { depth: 2 })))
        .join(" ");
      write(text.replace(/^(\s*)::/gm, "$1: :"));
    };
  }
}
