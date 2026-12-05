import { fileURLToPath } from "node:url";
import { defineCollection, defineContentConfig } from "@nuxt/content";
import { z } from "zod";
import { requireReleaseFiles } from "./shared/utils/release-files";

// The Changelog's content (#190, spec #456): one file per release in `content/releases/<version>.md`, its front matter
// `version`, `date` (`YYYY-MM-DD`) and, from 1.0.0 on, `name`, its notes plain markdown; and `content/whats-next.md`,
// the plan, with no dates. Adding a release is adding a file. The Imprint and the Privacy Policy (#534) are
// `content/legal/<language>/imprint.md` and `content/legal/<language>/privacy.md`, in German (`de`, the binding text)
// and in English (`en`, #548), each with its own h1.
const CONTENT = fileURLToPath(new URL("content", import.meta.url)).replaceAll("\\", "/");

// A build with no release file stops here.
requireReleaseFiles(`${CONTENT}/releases`);

export default defineContentConfig({
  collections: {
    releases: defineCollection({
      type: "page",
      source: {
        cwd: CONTENT,
        include: "releases/*.md",
      },
      schema: z.object({
        version: z.string(),
        date: z.string(),
        name: z.string().optional(),
      }),
    }),
    whatsNext: defineCollection({
      type: "page",
      source: {
        cwd: CONTENT,
        include: "whats-next.md",
      },
    }),
    legal: defineCollection({
      type: "page",
      source: {
        cwd: CONTENT,
        include: "legal/*/*.md",
      },
    }),
  },
});
