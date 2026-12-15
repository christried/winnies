import type { Dialect } from "../components/support/variants";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { contextOptions, runsIn, VARIANTS } from "../components/support/variants";

// The component run (ADR 0015, #810) mounts each part in the variants it runs in, plays it and runs axe on it, and takes no
// picture (ADR-0006). Like the other build tests it needs no database, but it reads no build either: it reads the variants,
// CI's workflow and the component run's own files.
const ROOT = resolve(import.meta.dirname, "../..");

describe("the component run's variants", () => {
  it("are light and dark in each of the three Dialects, the run with the browser's reduced motion, the German run of the frames, and Minimal light and dark for the Workspace and Broadcast", () => {
    expect(VARIANTS).toEqual([
      {
        name: "workspace-light",
        globals: {
          theme: "light",
          dialect: "workspace",
          motion: "full",
          locale: "en",
          look: "kawaii",
        },
      },
      {
        name: "workspace-dark",
        globals: {
          theme: "dark",
          dialect: "workspace",
          motion: "full",
          locale: "en",
          look: "kawaii",
        },
      },
      {
        name: "browser-prefers-reduced",
        globals: {
          theme: "light",
          dialect: "workspace",
          motion: "full",
          locale: "en",
          look: "kawaii",
        },
        emulateReducedMotion: true,
      },
      {
        name: "showcase-light",
        globals: {
          theme: "light",
          dialect: "showcase",
          motion: "full",
          locale: "en",
          look: "kawaii",
        },
      },
      {
        name: "showcase-dark",
        globals: {
          theme: "dark",
          dialect: "showcase",
          motion: "full",
          locale: "en",
          look: "kawaii",
        },
      },
      {
        name: "broadcast-light",
        globals: {
          theme: "light",
          dialect: "broadcast",
          motion: "full",
          locale: "en",
          look: "kawaii",
        },
      },
      {
        name: "broadcast-dark",
        globals: {
          theme: "dark",
          dialect: "broadcast",
          motion: "full",
          locale: "en",
          look: "kawaii",
        },
      },
      {
        name: "german",
        globals: {
          theme: "light",
          dialect: "workspace",
          motion: "full",
          locale: "de",
          look: "kawaii",
        },
        framesOnly: true,
      },
      {
        name: "workspace-minimal-light",
        globals: {
          theme: "light",
          dialect: "workspace",
          motion: "full",
          locale: "en",
          look: "minimal",
        },
      },
      {
        name: "workspace-minimal-dark",
        globals: {
          theme: "dark",
          dialect: "workspace",
          motion: "full",
          locale: "en",
          look: "minimal",
        },
      },
      {
        name: "broadcast-minimal-light",
        globals: {
          theme: "light",
          dialect: "broadcast",
          motion: "full",
          locale: "en",
          look: "minimal",
        },
      },
      {
        name: "broadcast-minimal-dark",
        globals: {
          theme: "dark",
          dialect: "broadcast",
          motion: "full",
          locale: "en",
          look: "minimal",
        },
      },
    ]);
  });

  it("emulate the browser's preference for reduced motion in the reduced-motion run only", () => {
    const emulating = VARIANTS.filter(variant => contextOptions(variant)?.reducedMotion === "reduce");
    expect(emulating.map(({ name }) => name)).toEqual(["browser-prefers-reduced"]);
  });
});

describe("which test runs in which variant", () => {
  const variantsOf = (frame?: Dialect, minimal = false) =>
    VARIANTS.filter(variant => runsIn(variant, frame, minimal)).map(({ name }) => name);

  it("runs a component test in all seven English variants, not in the German run", () => {
    expect(variantsOf()).toEqual([
      "workspace-light",
      "workspace-dark",
      "browser-prefers-reduced",
      "showcase-light",
      "showcase-dark",
      "broadcast-light",
      "broadcast-dark",
    ]);
  });

  it("runs a Workspace frame test in the two Workspace variants, the reduced-motion run and the German run", () => {
    expect(variantsOf("workspace")).toEqual([
      "workspace-light",
      "workspace-dark",
      "browser-prefers-reduced",
      "german",
    ]);
  });

  it("runs a Broadcast frame test in the two Broadcast variants, the reduced-motion run and the German run", () => {
    expect(variantsOf("broadcast")).toEqual([
      "browser-prefers-reduced",
      "broadcast-light",
      "broadcast-dark",
      "german",
    ]);
  });

  it("runs a Showcase frame test in the two Showcase variants, the reduced-motion run and the German run", () => {
    expect(variantsOf("showcase")).toEqual([
      "browser-prefers-reduced",
      "showcase-light",
      "showcase-dark",
      "german",
    ]);
  });

  // Spec #653: the tests of the components Minimal changes run in both Looks. A test says so with the literal tag
  // `look:minimal`; the Minimal variants run those only, a frame in its own Dialect's, and Showcase never (it is Kawaii).
  it("runs a test tagged for Minimal in the Kawaii variants and the four Minimal ones", () => {
    expect(variantsOf(undefined, true)).toEqual([
      "workspace-light",
      "workspace-dark",
      "browser-prefers-reduced",
      "showcase-light",
      "showcase-dark",
      "broadcast-light",
      "broadcast-dark",
      "workspace-minimal-light",
      "workspace-minimal-dark",
      "broadcast-minimal-light",
      "broadcast-minimal-dark",
    ]);
  });

  it("runs a Workspace or Broadcast frame tagged for Minimal in its own Dialect's Minimal variants, and a Showcase frame in none", () => {
    expect(variantsOf("workspace", true)).toEqual([
      "workspace-light",
      "workspace-dark",
      "browser-prefers-reduced",
      "german",
      "workspace-minimal-light",
      "workspace-minimal-dark",
    ]);
    expect(variantsOf("broadcast", true)).toEqual([
      "browser-prefers-reduced",
      "broadcast-light",
      "broadcast-dark",
      "german",
      "broadcast-minimal-light",
      "broadcast-minimal-dark",
    ]);
    expect(variantsOf("showcase", true)).toEqual([
      "browser-prefers-reduced",
      "showcase-light",
      "showcase-dark",
      "german",
    ]);
  });
});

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

  it("has no script that draws or updates a picture", () => {
    const { scripts } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(Object.entries(scripts).filter(([, command]) => /--update|-u\b/.test(command))).toEqual([]);
  });
});
