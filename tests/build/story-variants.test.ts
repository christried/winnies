import type { Dialect } from "../../.storybook/story-variants";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { contextOptions, DIALECTS, excludedTags, includedTags, runsIn, VARIANTS } from "../../.storybook/story-variants";

// The story run renders each story in the variants it runs in, plays it and runs axe on it, and takes no picture
// (ADR-0006). Unlike the other build tests it reads no build: it reads the variants file, the stories, CI's workflow and
// the story run's own files.
const ROOT = resolve(import.meta.dirname, "../..");

describe("the story run's variants", () => {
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

describe("which story runs in which variant", () => {
  const variantsOf = (frame?: "workspace" | "broadcast" | "showcase", minimal = false) =>
    VARIANTS.filter(variant => runsIn(variant, frame, minimal)).map(({ name }) => name);

  it("runs a component story in all seven English variants, not in the German run", () => {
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

  it("runs a Workspace frame story in the two Workspace variants, the reduced-motion run and the German run", () => {
    expect(variantsOf("workspace")).toEqual([
      "workspace-light",
      "workspace-dark",
      "browser-prefers-reduced",
      "german",
    ]);
  });

  it("runs a Broadcast frame story in the two Broadcast variants, the reduced-motion run and the German run", () => {
    expect(variantsOf("broadcast")).toEqual([
      "browser-prefers-reduced",
      "broadcast-light",
      "broadcast-dark",
      "german",
    ]);
  });

  it("runs a Showcase frame story in the two Showcase variants, the reduced-motion run and the German run", () => {
    expect(variantsOf("showcase")).toEqual([
      "browser-prefers-reduced",
      "showcase-light",
      "showcase-dark",
      "german",
    ]);
  });

  // Spec #653: the stories of the components Minimal changes run in both Looks. A story says so with the literal tag
  // `look:minimal`; the Minimal variants run those only, a frame in its own Dialect's, and Showcase never (it is Kawaii).
  it("runs a story tagged for Minimal in the Kawaii variants and the four Minimal ones", () => {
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

  it("leaves out of a variant's project the tags of the frame stories that do not run there", () => {
    expect(Object.fromEntries(VARIANTS.map(variant => [
      variant.name,
      excludedTags(variant),
    ]))).toEqual({
      "workspace-light": ["frame:broadcast", "frame:showcase"],
      "workspace-dark": ["frame:broadcast", "frame:showcase"],
      "browser-prefers-reduced": [],
      "showcase-light": ["frame:workspace", "frame:broadcast"],
      "showcase-dark": ["frame:workspace", "frame:broadcast"],
      "broadcast-light": ["frame:workspace", "frame:showcase"],
      "broadcast-dark": ["frame:workspace", "frame:showcase"],
      "german": [],
      "workspace-minimal-light": ["frame:broadcast", "frame:showcase"],
      "workspace-minimal-dark": ["frame:broadcast", "frame:showcase"],
      "broadcast-minimal-light": ["frame:workspace", "frame:showcase"],
      "broadcast-minimal-dark": ["frame:workspace", "frame:showcase"],
    });
  });

  it("keeps the German run to the frame stories, of every surface", () => {
    expect(Object.fromEntries(VARIANTS.map(variant => [
      variant.name,
      includedTags(variant),
    ]))).toEqual({
      "workspace-light": ["test"],
      "workspace-dark": ["test"],
      "browser-prefers-reduced": ["test"],
      "showcase-light": ["test"],
      "showcase-dark": ["test"],
      "broadcast-light": ["test"],
      "broadcast-dark": ["test"],
      "german": ["frame:workspace", "frame:broadcast", "frame:showcase"],
      "workspace-minimal-light": ["look:minimal"],
      "workspace-minimal-dark": ["look:minimal"],
      "broadcast-minimal-light": ["look:minimal"],
      "broadcast-minimal-dark": ["look:minimal"],
    });
  });

  // Storybook's plugin reads a story's tags from the file without running it: only a literal tag picks the variants.
  const storyFiles = readdirSync(join(ROOT, "stories"), { recursive: true, encoding: "utf8" })
    .filter(file => file.endsWith(".stories.ts"))
    .map(file => ({
      file: file.replaceAll("\\", "/"),
      source: readFileSync(join(ROOT, "stories", file), "utf8"),
    }));
  const framesOf = (source: string) => [
    ...source.matchAll(/"frame:([^"]*)"/g),
  ].map(([, dialect = ""]) => dialect);

  it("tags no Showcase frame for Minimal, whose pages stay Kawaii", () => {
    const showcaseInMinimal = storyFiles.filter(({ source }) => framesOf(source).includes("showcase") && source.includes("\"look:minimal\""));
    expect(showcaseInMinimal.map(({ file }) => file)).toEqual([]);
  });

  it("knows each Dialect a frame story declares, and every declaration is a literal tag", () => {
    const declared = storyFiles.flatMap(({ file, source }) => framesOf(source).map(dialect => ({ file, dialect })));
    expect(declared.filter(({ dialect }) => !DIALECTS.includes(dialect as Dialect))).toEqual([]);
    expect(storyFiles.filter(({ source }) => /frameTag\(/.test(source)).map(({ file }) => file)).toEqual([]);
  });

  // The Overlay's stories set theirs through `OVERLAY_GLOBALS` (stories/support/overlay-frame.ts): light and Broadcast.
  it("renders a Broadcast or Showcase frame story in its own Dialect in the reduced-motion run too", () => {
    const pins = (source: string, dialect: string) => source.includes(`dialect: "${dialect}"`)
      || (dialect === "broadcast" && source.includes("globals: OVERLAY_GLOBALS"));
    const unpinned = storyFiles.flatMap(({ file, source }) => framesOf(source)
      .filter(dialect => dialect !== "workspace" && !pins(source, dialect))
      .map(dialect => ({ file, dialect })));
    expect(unpinned).toEqual([]);
  });

  it("declares the frames of the Workspace, the Shared View and the Overlay", () => {
    const frames = Object.fromEntries(storyFiles.filter(({ source }) => framesOf(source).length > 0)
      .map(({ file, source }) => [
        file,
        framesOf(source),
      ]));
    expect(frames).toMatchObject({
      "run/workspace-frames.stories.ts": ["workspace"],
      "shared/frames.stories.ts": ["broadcast"],
      "overlay/overlay-card.stories.ts": ["broadcast"],
    });
  });
});

describe("the stories job of CI", () => {
  const workflow = readFileSync(join(ROOT, ".github/workflows/ci.yml"), "utf8").replaceAll("\r\n", "\n");
  // The job's block: from its key to the next job's key.
  const job = workflow.match(/^ {2}stories:\n[\s\S]*?(?=^ {2}\S)/m)?.[0] ?? "";

  it("runs one entry per variant, by the variant's name", () => {
    const entries = job.match(/^ {8}variant:\n((?: {10}- .+\n)+)/m)?.[1] ?? "";
    expect(entries.split("\n").filter(Boolean).map(line => line.replace(/^ {10}- /, ""))).toEqual(VARIANTS.map(({ name }) => name));
    expect(job).toMatch(/pnpm test:stories --project \$\{\{ matrix\.variant \}\}\n/);
  });

  it("runs on a pull request into staging, next or main only", () => {
    expect(job).toContain("if: github.event_name == 'pull_request' && (github.base_ref == 'staging' || github.base_ref == 'next' || github.base_ref == 'main')");
  });
});

describe("the story run", () => {
  it("has no baseline picture under stories/", () => {
    const pictures = readdirSync(join(ROOT, "stories"), { recursive: true, encoding: "utf8" })
      .filter(file => file.endsWith(".png"));
    expect(pictures).toEqual([]);
    expect(existsSync(join(ROOT, "stories", "__screenshots__"))).toBe(false);
  });

  it.each([".storybook/vitest.setup.ts", "vitest.storybook.config.ts"])("has no screenshot matcher in %s", (file) => {
    expect(readFileSync(join(ROOT, file), "utf8")).not.toMatch(/toMatchScreenshot|screenshot/i);
  });

  it("has no script that draws or updates a picture", () => {
    const { scripts } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(Object.entries(scripts).filter(([, command]) => /--update|-u\b/.test(command))).toEqual([]);
  });
});
