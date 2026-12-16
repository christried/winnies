import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { MATERIAL_ICON_NAMES } from "./material-icons";
import { playToggleView } from "./play-toggle";

// The words are the handoff's (06-copy.md `row.labels`: Start / Pause / Won), the icons and the variant are 03-components.md's
// `play-toggle`. A Won Challenge shows as not running and cannot start, whatever `running` says. The literals below are
// written out, not read from the function, so the test can disagree with it.
const EXPECTED = [
  [
    false,
    false,
    {
      label: "Start",
      icon: "play_arrow",
      variant: "default",
      running: false,
      locked: false,
      outOfOrder: false,
      tooltip: { text: "Start timer", describes: false },
    },
  ],
  [
    true,
    false,
    {
      label: "Pause",
      icon: "pause",
      variant: "primary",
      running: true,
      locked: false,
      outOfOrder: false,
      tooltip: { text: "Pause timer", describes: false },
    },
  ],
  [
    false,
    true,
    {
      label: "Won",
      icon: "play_arrow",
      variant: "default",
      running: false,
      locked: true,
      outOfOrder: false,
      tooltip: { text: "Won. Un-win to run it again", describes: true },
    },
  ],
  [
    true,
    true,
    {
      label: "Won",
      icon: "play_arrow",
      variant: "default",
      running: false,
      locked: true,
      outOfOrder: false,
      tooltip: { text: "Won. Un-win to run it again", describes: true },
    },
  ],
] as const;

const en = translatorFor("en");

describe("play toggle view", () => {
  it.each(EXPECTED)("running %s, won %s", (running, won, view) => {
    expect(playToggleView(en, running, won)).toEqual(view);
  });

  it("only uses icons that ship", () => {
    for (const [running, won] of EXPECTED)
      expect(MATERIAL_ICON_NAMES).toContain(playToggleView(en, running, won).icon);
  });

  it("lets a Won Challenge win over a running timer", () => {
    expect(playToggleView(en, true, true)).toEqual(playToggleView(en, false, true));
  });

  // The handoff's German table (6a, `row.labels`), with the spec's Gewonnen.
  it.each([
    [
      false,
      false,
      "Starten",
      "Timer starten",
    ],
    [
      true,
      false,
      "Pausieren",
      "Timer pausieren",
    ],
    [
      false,
      true,
      "Gewonnen",
      "Gewonnen. Mach den Sieg rückgängig, dann läuft er wieder",
    ],
  ] as const)("reads German: running %s, won %s", (running, won, label, tooltip) => {
    const view = playToggleView(translatorFor("de"), running, won);
    expect([view.label, view.tooltip.text]).toEqual([label, tooltip]);
  });

  describe("in order (#739, frame 25e)", () => {
    it("locks an Open Challenge's start behind the one Up now, named for it", () => {
      expect(playToggleView(en, false, false, "Super Mario 64")).toEqual({
        label: "Locked: win Super Mario 64 first",
        icon: "lock",
        variant: "default",
        running: false,
        locked: true,
        outOfOrder: true,
        tooltip: { text: "Locked: win Super Mario 64 first", describes: false },
      });
      expect(playToggleView(translatorFor("de"), false, false, "Super Mario 64").label).toBe("Gesperrt: erst Super Mario 64 gewinnen");
    });

    it("always lets a running timer pause, and a Won Challenge stays Won", () => {
      expect(playToggleView(en, true, false, "Super Mario 64")).toEqual(playToggleView(en, true, false));
      expect(playToggleView(en, false, true, "Super Mario 64")).toEqual(playToggleView(en, false, true));
    });
  });
});
