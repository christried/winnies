// The Changelog's frame from fixtures (#465, frame CL-a): release files as Nuxt Content hands them to the page, and
// their notes drawn with the app's own prose components, as the content renderer draws markdown. Every release and
// line here is made up; the shape follows ChangelogPage.dc.html's sample. No release says "beta".
import type { VNode } from "vue";
import type { ReleaseFile } from "../../app/utils/changelog";
import { h } from "vue";
import ProseA from "../../app/components/content/prose-a.vue";
import ProseCode from "../../app/components/content/prose-code.vue";
import ProseH3 from "../../app/components/content/prose-h3.vue";
import ProseLi from "../../app/components/content/prose-li.vue";
import ProseOl from "../../app/components/content/prose-ol.vue";
import ProseP from "../../app/components/content/prose-p.vue";
import ProseStrong from "../../app/components/content/prose-strong.vue";
import ProseUl from "../../app/components/content/prose-ul.vue";
import { changelogReleases } from "../../app/utils/changelog";

/** A release file with its notes, already drawn. */
export interface FixtureRelease extends ReleaseFile {
  notes: () => VNode[];
}

const p = (...children: (string | VNode)[]) => h(ProseP, null, () => children);
const li = (...children: (string | VNode)[]) => h(ProseLi, null, () => children);
const ul = (...items: VNode[]) => h(ProseUl, null, () => items);
const ol = (...items: VNode[]) => h(ProseOl, null, () => items);
const h3 = (text: string) => h(ProseH3, null, () => text);
const strong = (text: string) => h(ProseStrong, null, () => text);
const code = (text: string) => h(ProseCode, null, () => text);
const a = (href: string, text: string) => h(ProseA, { href }, () => text);

/** The files, in no order: the page sorts them. 0.9.2 is the newest, 0.9.0 has no name. */
export const RELEASE_FILES: readonly FixtureRelease[] = [
  {
    version: "0.9.0",
    date: "2026-09-28",
    notes: () => [
      p("The first public release. Sign in with Discord and go."),
      h3("Winnies"),
      ul(
        li("Create a ", strong("Winnie"), ": a named list of Challenges."),
        li("Rename inline with a double-click."),
      ),
      h3("Challenges"),
      ul(li("Each ", strong("Challenge"), " is a game plus an optional Win Condition.")),
      h3("Timers and counters"),
      ul(li("Every Challenge has its own Challenge Timer, in ", code("MM:SS"), " or ", code("H:MM:SS"), ".")),
      h3("Sharing"),
      ul(li(
        "Add the Overlay to OBS from ",
        code("/shared/:id/overlay"),
        ":",
        ul(li("Transparent background."), li("Up to 5 Challenges per page.")),
      )),
    ],
  },
  {
    version: "0.9.2",
    date: "2026-10-12",
    name: "Lights out",
    notes: () => [
      ul(
        li(strong("Dark theme."), " Winnies now comes in Light and Dark, plus System, which follows ", code("prefers-color-scheme"), "."),
        li("Every colour was checked again for contrast in both themes. (", a("https://github.com/christried/winnies/issues/41", "#41"), ")"),
      ),
    ],
  },
  {
    version: "0.4.0",
    date: "2026-06-14",
    name: "The spreadsheet era",
    notes: () => [
      p("A closed test with a few streamers. How it worked:"),
      ol(li("Make one Winnie."), li("Add Challenges and start their timers by hand."), li("Paste it into OBS.")),
    ],
  },
];

/** The release cards in the page's order. */
export const RELEASES = changelogReleases(RELEASE_FILES);

/** What's next?'s notes. */
export function whatsNextNotes(): VNode[] {
  return [
    p("Three things are on the way."),
    ul(li(strong("Play this myself!"), " Copy a Winnie."), li(strong("Overlay settings."), " Placement."), li(strong("\"Still running?\""), " A prompt.")),
  ];
}
