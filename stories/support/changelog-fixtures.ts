// The Changelog's frame from fixtures (#465, frame CL-a): release files as Nuxt Content hands them to the page, and
// their notes drawn with the app's own prose components, as the content renderer draws markdown. Every release and
// line here is made up; the shape follows ChangelogPage.dc.html's sample. No release says "beta". Each Release is written
// in English and in German, as the release files are (#641): the notes speak the story's language, the names stay
// English.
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
import { inLanguage } from "./words";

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
/** A line in the story's language. */
const say = (en: string, de: string) => inLanguage({ en, de });

/** The files, in no order: the page sorts them. 0.9.2 is the newest, 0.9.0 has no name. */
export const RELEASE_FILES: readonly FixtureRelease[] = [
  {
    version: "0.9.0",
    date: "2026-09-28",
    notes: () => [
      p(say("The first public release. Sign in with Discord and go.", "Das erste öffentliche Release. Mit Discord anmelden und los.")),
      h3("Winnies"),
      ul(
        li(say("Create a ", "Erstell eine "), strong("Winnie"), say(": a named list of Challenges.", ": eine benannte Liste von Challenges.")),
        li(say("Rename inline with a double-click.", "Benenn sie mit einem Doppelklick direkt um.")),
      ),
      h3("Challenges"),
      ul(li(say("Each ", "Jede "), strong("Challenge"), say(" is a game plus an optional Win Condition.", " ist ein Spiel und eine optionale Siegbedingung."))),
      h3(say("Timers and counters", "Timer und Zähler")),
      ul(li(say("Every Challenge has its own Challenge Timer, in ", "Jede Challenge hat ihren eigenen Challenge-Timer, in "), code("MM:SS"), say(" or ", " oder "), code("H:MM:SS"), ".")),
      h3(say("Sharing", "Teilen")),
      ul(li(
        say("Add the Overlay to OBS from ", "Füg das Overlay in OBS hinzu, von "),
        code("/shared/:id/overlay"),
        ":",
        ul(li(say("Transparent background.", "Durchsichtiger Hintergrund.")), li(say("Up to 5 Challenges per page.", "Bis zu 5 Challenges pro Seite."))),
      )),
    ],
  },
  {
    version: "0.9.2",
    date: "2026-10-12",
    name: "Lights out",
    notes: () => [
      ul(
        li(strong(say("Dark theme.", "Dunkles Design.")), say(" Winnies now comes in Light and Dark, plus System, which follows ", " Winnies gibt’s jetzt in Hell und Dunkel, dazu System, das "), code("prefers-color-scheme"), say(".", " folgt.")),
        li(say("Every colour was checked again for contrast in both themes. (", "Jede Farbe wurde in beiden Designs nochmal auf Kontrast geprüft. ("), a("https://github.com/christried/winnies/issues/41", "#41"), ")"),
      ),
    ],
  },
  {
    version: "0.4.0",
    date: "2026-06-14",
    name: "The spreadsheet era",
    notes: () => [
      p(say("A closed test with a few streamers. How it worked:", "Ein geschlossener Test mit ein paar Streamern. So lief’s:")),
      ol(
        li(say("Make one Winnie.", "Eine Winnie anlegen.")),
        li(say("Add Challenges and start their timers by hand.", "Challenges hinzufügen und ihre Timer von Hand starten.")),
        li(say("Paste it into OBS.", "In OBS einfügen.")),
      ),
    ],
  },
];

/** The release cards in the page's order. */
export const RELEASES = changelogReleases(RELEASE_FILES);

/** What's next?'s notes. */
export function whatsNextNotes(): VNode[] {
  return [
    p(say("Three things are on the way.", "Drei Dinge sind unterwegs.")),
    ul(
      li(strong(say("Play this myself!", "Selbst spielen!")), say(" Copy a Winnie.", " Eine Winnie kopieren.")),
      li(strong(say("Overlay settings.", "Overlay-Einstellungen.")), say(" Placement.", " Platzierung.")),
      li(strong(say("\"Still running?\"", "„Läuft noch?“")), say(" A prompt.", " Eine Frage.")),
    ),
  ];
}
