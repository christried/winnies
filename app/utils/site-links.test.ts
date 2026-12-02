import { describe, expect, it } from "vitest";
import { reportIssueUrl } from "./site-links";

describe("reportIssueUrl", () => {
  const params = (url: string) => new URL(url).searchParams;

  it("opens GitHub's new-issue form of the bug template with the ref and the path filled in", () => {
    const url = reportIssueUrl({ ref: "7F3A-91C2", path: "/changelog" });

    expect(url.startsWith("https://github.com/christried/winnies/issues/new?")).toBe(true);
    expect(params(url).get("template")).toBe("bug_report.md");
    expect(params(url).get("title")).toBe("[BUG] Error 500 · ref 7F3A-91C2");
    expect(params(url).get("body")).toContain("Error 500 · ref 7F3A-91C2");
    expect(params(url).get("body")).toContain("Path: /changelog");
  });

  it("names the error without a ref when the error was the browser's own", () => {
    const url = reportIssueUrl({ ref: null, path: "/" });

    expect(params(url).get("title")).toBe("[BUG] Error 500");
    expect(params(url).get("body")).not.toContain("ref");
    expect(params(url).get("body")).toContain("Path: /");
  });
});
