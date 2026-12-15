import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { VARIANTS } from "../components/support/variants";

// The component run (ADR 0015, #810) mounts each part in the variants it runs in, plays it and runs axe on it, and takes no
// picture (ADR-0006). Like the story run's test it reads no build: it reads CI's workflow and the component run's own files.
const ROOT = resolve(import.meta.dirname, "../..");

describe("the components job of CI", () => {
  const workflow = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8").replaceAll("\r\n", "\n");
  // A job's block: from its key to the next job's key.
  const block = (name: string) => workflow.match(new RegExp(`^ {2}${name}:\\n[\\s\\S]*?(?=^ {2}\\S|(?![\\s\\S]))`, "m"))?.[0] ?? "";
  const job = block("components");
  const result = block("components-result");

  it("runs one entry per variant, by the variant's name", () => {
    const entries = job.match(/^ {8}variant:\n((?: {10}- .+\n)+)/m)?.[1] ?? "";
    expect(entries.split("\n").filter(Boolean).map(line => line.replace(/^ {10}- /, ""))).toEqual(VARIANTS.map(({ name }) => name));
    expect(job).toMatch(/pnpm test:components --project \$\{\{ matrix\.variant \}\}\n/);
  });

  it("runs on a pull request into staging, next or main only", () => {
    expect(job).toContain("if: github.event_name == 'pull_request' && (github.base_ref == 'staging' || github.base_ref == 'next' || github.base_ref == 'main')");
  });

  it("reports as one check, components, green when every variant passed", () => {
    expect(result).toContain("if: always() && github.event_name == 'pull_request' && (github.base_ref == 'staging' || github.base_ref == 'next' || github.base_ref == 'main')");
    expect(result).toMatch(/^ {4}name: components\n/m);
    expect(result).toMatch(/^ {4}needs: components\n/m);
    expect(result).toMatch(/test "\$\{\{ needs\.components\.result \}\}" = success\n/);
  });
});

describe("the component run", () => {
  it("has no baseline picture under tests/components/", () => {
    const pictures = readdirSync(join(ROOT, "tests/components"), { recursive: true, encoding: "utf8" })
      .filter(file => file.endsWith(".png") || file.includes("__screenshots__"));
    expect(pictures).toEqual([]);
  });

  it("compares no picture", () => {
    const files = readdirSync(join(ROOT, "tests/components"), { recursive: true, encoding: "utf8" })
      .filter(file => file.endsWith(".ts"))
      .filter(file => /toMatchScreenshot|\.screenshot\(/.test(readFileSync(join(ROOT, "tests/components", file), "utf8")));
    expect(files).toEqual([]);
  });

  it("takes no picture of a failure", () => {
    expect(readFileSync(join(ROOT, "vitest.components.config.ts"), "utf8")).toContain("screenshotFailures: false");
  });
});
