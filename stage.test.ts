import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildsStorybook, carriesDevSignIn, isStagingBuild, stageBranding } from "./stage";

// Which builds carry the dev sign-in is decided here, from the environment of the build and nothing
// else (ADR-0005). Environments are data: a new case is a new row.

const PREVIEW_OF_STAGING = { VERCEL: "1", VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "staging" };

describe("carriesDevSignIn", () => {
  it.each<[string, boolean, Record<string, string>, boolean]>([
    ["the dev server", true, {}, true],
    [
      "a Vercel preview of staging",
      false,
      PREVIEW_OF_STAGING,
      true,
    ],
    [
      "a Vercel preview of another branch",
      false,
      { ...PREVIEW_OF_STAGING, VERCEL_GIT_COMMIT_REF: "feat/235-dev-sign-in" },
      false,
    ],
    [
      "a Vercel production build of staging",
      false,
      { ...PREVIEW_OF_STAGING, VERCEL_ENV: "production" },
      false,
    ],
    [
      "a Vercel production build of main",
      false,
      { ...PREVIEW_OF_STAGING, VERCEL_ENV: "production", VERCEL_GIT_COMMIT_REF: "main" },
      false,
    ],
    [
      "a local build without the switch",
      false,
      {},
      false,
    ],
    [
      "a local build with the switch",
      false,
      { WINNIES_STAGE: "staging" },
      true,
    ],
    [
      "a Vercel production build with the switch",
      false,
      {
        VERCEL: "1",
        VERCEL_ENV: "production",
        VERCEL_GIT_COMMIT_REF: "main",
        WINNIES_STAGE: "staging",
      },
      false,
    ],
    [
      "a Vercel preview of another branch with the switch",
      false,
      {
        VERCEL: "1",
        VERCEL_ENV: "preview",
        VERCEL_GIT_COMMIT_REF: "main",
        WINNIES_STAGE: "staging",
      },
      false,
    ],
    [
      "a local build with another switch value",
      false,
      { WINNIES_STAGE: "1" },
      false,
    ],
    [
      "a Vercel build of staging without VERCEL_ENV",
      false,
      { VERCEL: "1", VERCEL_GIT_COMMIT_REF: "staging" },
      false,
    ],
  ])("%s", (_name, dev, env, carries) => {
    expect(carriesDevSignIn(dev, env)).toBe(carries);
  });

  it("is carried by the dev server whatever the environment says", () => {
    expect(carriesDevSignIn(true, { VERCEL: "1", VERCEL_ENV: "production", VERCEL_GIT_COMMIT_REF: "main" })).toBe(true);
  });
});

// Whether a build also builds Storybook and serves it at /storybook (#298). A production build never does,
// and a build that cannot say what it is does not either.
describe("buildsStorybook", () => {
  it.each<[string, Record<string, string>, boolean]>([
    [
      "a Vercel production build of main",
      { VERCEL: "1", VERCEL_ENV: "production", VERCEL_GIT_COMMIT_REF: "main" },
      false,
    ],
    [
      "a Vercel production build of staging",
      { VERCEL: "1", VERCEL_ENV: "production", VERCEL_GIT_COMMIT_REF: "staging" },
      false,
    ],
    [
      "a Vercel production build with the local switch",
      {
        VERCEL: "1",
        VERCEL_ENV: "production",
        VERCEL_GIT_COMMIT_REF: "main",
        WINNIES_STAGE: "staging",
      },
      false,
    ],
    ["a Vercel preview of staging", PREVIEW_OF_STAGING, true],
    [
      "a Vercel preview of another branch",
      { ...PREVIEW_OF_STAGING, VERCEL_GIT_COMMIT_REF: "feat/298-x" },
      true,
    ],
    [
      "a Vercel development build",
      { VERCEL: "1", VERCEL_ENV: "development" },
      true,
    ],
    [
      "a Vercel build without VERCEL_ENV",
      { VERCEL: "1" },
      false,
    ],
    [
      "a Vercel build with an unknown VERCEL_ENV",
      { VERCEL: "1", VERCEL_ENV: "staging" },
      false,
    ],
    ["a local build without the switch", {}, false],
    [
      "a local build with the switch",
      { WINNIES_STAGE: "staging" },
      true,
    ],
    [
      "a local build with another switch value",
      { WINNIES_STAGE: "1" },
      false,
    ],
  ])("%s", (_name, env, builds) => {
    expect(buildsStorybook(env)).toBe(builds);
  });
});

describe("isStagingBuild", () => {
  it("says a Vercel preview of staging is the staging build", () => {
    expect(isStagingBuild(PREVIEW_OF_STAGING)).toBe(true);
  });

  it("says a build with no environment is not", () => {
    expect(isStagingBuild({})).toBe(false);
  });

  // 2.0 grows on next, a second staging build (ADR 0013).
  it.each<[string, Record<string, string>, boolean]>([
    [
      "a Vercel preview of next",
      { ...PREVIEW_OF_STAGING, VERCEL_GIT_COMMIT_REF: "next" },
      true,
    ],
    [
      "a Vercel production build of next",
      { ...PREVIEW_OF_STAGING, VERCEL_ENV: "production", VERCEL_GIT_COMMIT_REF: "next" },
      false,
    ],
    [
      "a Vercel preview of another branch",
      { ...PREVIEW_OF_STAGING, VERCEL_GIT_COMMIT_REF: "feat/next-thing" },
      false,
    ],
  ])("%s", (_name, env, staging) => {
    expect(isStagingBuild(env)).toBe(staging);
  });
});

// One still favicon per build (#556): the wordmark's "w" with its lip, no disc, staging's a tinted copy.
function publicFile(path: string): string {
  return fileURLToPath(new URL(`./public${path}`, import.meta.url));
}

function pathsOf(svg: string): string[] {
  return Array.from(svg.matchAll(/<path [^>]*>/g), ([path]) => path.replace(/ fill="[^"]*"/, ""));
}

describe("stageBranding", () => {
  it.each([
    [false, "Winnies", "/favicon.svg"],
    [true, "Winnies Staging", "/staging/favicon.svg"],
  ])("a staging build %s is named %s with the favicon %s", (staging, name, favicon) => {
    expect(stageBranding(staging)).toEqual({ name, favicon });
  });

  it.each(["/", "/staging/"])("the favicon is the only icon in %s", (dir) => {
    expect(readdirSync(publicFile(dir)).filter(file => file.startsWith("favicon"))).toEqual(["favicon.svg"]);
  });

  it("draws the letter on a transparent background, its lip in the wordmark's colours", () => {
    const svg = readFileSync(publicFile("/favicon.svg"), "utf8");
    expect(svg).not.toMatch(/<circle|<rect/);
    expect(svg).toContain("fill=\"#B0175A\"");
    expect(svg).toContain("fill=\"#FF6FAE\"");
  });

  it("tints staging's copy and draws the same letter", () => {
    const production = readFileSync(publicFile("/favicon.svg"), "utf8");
    const staging = readFileSync(publicFile("/staging/favicon.svg"), "utf8");
    expect(staging).toContain("fill=\"#17b06d\"");
    expect(staging).toContain("fill=\"#6fffc0\"");
    expect(pathsOf(staging)).toEqual(pathsOf(production));
  });
});
