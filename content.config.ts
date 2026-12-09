import { fileURLToPath } from "node:url";
import { defineCollection, defineContentConfig } from "@nuxt/content";
import { z } from "zod";
import { LANGUAGES } from "./shared/constants";
import { requireReleaseFiles } from "./shared/utils/release-files";

// The Changelog's content (#190, spec #456), in every language Winnies speaks (#641), one folder per language as the
// legal pages: one file per Release and language in `content/releases/<language>/<version>.md`, its front matter
// `version`, `date` (`YYYY-MM-DD`) and, from 1.0.0 on, `name`, the same in every language (the name is never translated),
// its notes plain markdown in that language; and `content/whats-next/<language>.md`, the plan, with no dates. Adding a
// Release is adding its file to every language's folder. The Imprint and the Privacy Policy (#534) are
// `content/legal/<language>/imprint.md` and `content/legal/<language>/privacy.md`, in German (`de`, the binding text)
// and in English (`en`, #548), each with its own h1.
const CONTENT = fileURLToPath(new URL("content", import.meta.url)).replaceAll("\\", "/");

// A build with no release file, or with a Release one language lacks, stops here.
requireReleaseFiles(`${CONTENT}/releases`, LANGUAGES);

export default defineContentConfig({
  collections: {
    releases: defineCollection({
      type: "page",
      source: {
        cwd: CONTENT,
        include: "releases/*/*.md",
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
        include: "whats-next/*.md",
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
