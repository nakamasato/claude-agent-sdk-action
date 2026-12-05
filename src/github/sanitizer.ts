const pass = (s: string) =>
  s
    // GitHub hides everything after an unterminated comment too
    .replace(/<!--[\s\S]*?(?:--!?>|$)/g, "")
    .replace(
      /[\u{200B}-\u{200D}\u{FEFF}\u{AD}\u{202A}-\u{202E}\u{2066}-\u{2069}]/gu,
      "",
    )
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, "")
    .replace(/!\[[^\]]*\](?=[(\[])/g, "![]")
    .replace(/(\[[^\]]*\]\([^)\s]+)\s+(?:"[^"]*"|'[^']*')/g, "$1")
    // Only inside tags, so prose such as title="Release" in a request stays intact
    .replace(/<[^<>]*>/g, (tag) =>
      tag.replace(
        /\s(?:alt|title|aria-label|placeholder|data-[\w-]+)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
        "",
      ),
    )
    .replace(/&#x([0-9a-f]+);|&#(\d+);/gi, (_, hex, dec) => {
      const n = hex ? parseInt(hex, 16) : parseInt(dec, 10);
      return n >= 32 && n <= 126 ? String.fromCharCode(n) : "";
    })
    .replace(
      /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_\w{22,})/g,
      "[REDACTED_GITHUB_TOKEN]",
    );

/** Removes text a person cannot see on GitHub but the model reads, and masks well-known tokens. */
export function sanitizeContent(content: string): string {
  // Decoding entities or dropping characters can assemble a new "<!--", so repeat until stable
  for (let prev = ""; prev !== content; ) {
    prev = content;
    content = pass(content);
  }
  return content;
}
