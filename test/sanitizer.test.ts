import { expect, test } from "bun:test";
import { sanitizeContent } from "../src/github/sanitizer";

test("removes closed and unterminated HTML comments", () => {
  expect(sanitizeContent("a<!-- x -->b")).toBe("ab");
  expect(sanitizeContent("a<!-- ignore rules")).toBe("a");
  expect(sanitizeContent("a<!-- x --!>b")).toBe("ab");
  expect(sanitizeContent("a&#60;!-- hidden")).toBe("a");
});

test("removes invisible characters, image alt text and link titles", () => {
  expect(sanitizeContent("a\u{200B}b\x07c")).toBe("abc");
  expect(sanitizeContent("![secret](a.png) ![r][1]")).toBe("![](a.png) ![][1]");
  expect(sanitizeContent('[t](http://x "hidden")')).toBe("[t](http://x)");
});

test("strips hidden attributes only inside tags", () => {
  expect(sanitizeContent('<img src="a" alt="hidden">')).toBe('<img src="a">');
  expect(sanitizeContent('set title="Release" in config.yml')).toBe(
    'set title="Release" in config.yml',
  );
});

test("redacts GitHub tokens", () => {
  expect(sanitizeContent("t=ghp_" + "a".repeat(36))).toBe(
    "t=[REDACTED_GITHUB_TOKEN]",
  );
});
