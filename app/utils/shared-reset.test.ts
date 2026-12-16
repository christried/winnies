import type { ViewerGauntlet } from "./shared-reset";
import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { overlayResetCard, resetBannerWords, resetLine, sharedResetPhase } from "./shared-reset";

const en = translatorFor("en");
const de = translatorFor("de");

const ENDED_AT = "2026-12-11T12:00:00.000Z";
const at = (seconds: number) => Date.parse(ENDED_AT) + seconds * 1000;

/**
 * Frame 25h's Gauntlet: Run 5 just begun after Elden Ring took Run 4's last Life, nothing played in it yet.
 * @param fields what differs from the frame
 * @returns the Gauntlet as a Viewer's snapshot carries it
 */
function gauntlet(fields: Partial<ViewerGauntlet> = {}): ViewerGauntlet {
  return {
    runPlayed: false,
    lastReset: { endedRun: 4, game: "Elden Ring", endedAt: ENDED_AT },
    challenges: [
      {
        id: "elden",
        game: "Elden Ring",
        status: "active",
        count: 0,
        runLosses: 0,
        accumulatedSeconds: 600,
        runStartSeconds: 600,
        runningSince: null,
      },
    ],
    ...fields,
  };
}

describe("the Shared View's Reset (frame 25h)", () => {
  it("is the banner for the first 20 seconds, its ring emptying", () => {
    expect(sharedResetPhase(gauntlet(), at(0))).toEqual({ phase: "banner", left: 1 });
    expect(sharedResetPhase(gauntlet(), at(5))).toEqual({ phase: "banner", left: 0.75 });
    expect(sharedResetPhase(gauntlet(), at(19))).toMatchObject({ phase: "banner" });
  });

  it("then is the line, until the next Run is played", () => {
    expect(sharedResetPhase(gauntlet(), at(20))).toEqual({ phase: "line" });
    expect(sharedResetPhase(gauntlet(), at(3600))).toEqual({ phase: "line" });
    expect(sharedResetPhase(gauntlet({ runPlayed: true }), at(30))).toBeNull();
    expect(sharedResetPhase(gauntlet({
      challenges: [
        {
          id: "elden",
          game: "Elden Ring",
          status: "active",
          count: 0,
          runLosses: 1,
          accumulatedSeconds: 600,
          runStartSeconds: 600,
          runningSince: null,
        },
      ],
    }), at(30))).toBeNull();
  });

  it("keeps its banner for its 20 seconds even once the next Run is played", () => {
    expect(sharedResetPhase(gauntlet({ runPlayed: true }), at(10))).toMatchObject({ phase: "banner" });
  });

  it("is nothing before the first Reset", () => {
    expect(sharedResetPhase(gauntlet({ lastReset: null }), at(0))).toBeNull();
  });

  it("says which Run ended and which Challenge took the last Life, in English and German", () => {
    const reset = { endedRun: 4, game: "Elden Ring", endedAt: ENDED_AT };
    expect(resetBannerWords(reset, en)).toEqual({
      title: "Run 4 is over!",
      sub: "Elden Ring took the last Life. Everything starts over in Run 5.",
      announced: "Run 4 is over. Elden Ring took the last Life. Run 5 has begun.",
    });
    expect(resetBannerWords(reset, de)).toEqual({
      title: "Run 4 ist vorbei!",
      sub: "Elden Ring hat das letzte Leben gekostet. In Run 5 geht alles von vorn los.",
      announced: "Run 4 ist vorbei. Elden Ring hat das letzte Leben gekostet. Run 5 läuft.",
    });
  });

  it("words the line by how long ago the Run ended", () => {
    const reset = { endedRun: 4, game: "Elden Ring", endedAt: ENDED_AT };
    expect(resetLine(reset, at(25), en)).toBe("Run 4 ended just now · Elden Ring took the last Life");
    expect(resetLine(reset, at(190), en)).toBe("Run 4 ended 3 min ago · Elden Ring took the last Life");
    expect(resetLine(reset, at(7300), en)).toBe("Run 4 ended 2 h ago · Elden Ring took the last Life");
    expect(resetLine(reset, at(190), de)).toBe("Run 4 endete vor 3 Min. · Elden Ring hat das letzte Leben gekostet");
  });
});

describe("the Overlay's Reset card (frame 25i)", () => {
  it("shows for 8 seconds after the Reset, then goes", () => {
    expect(overlayResetCard(gauntlet(), at(0))).toBe(true);
    expect(overlayResetCard(gauntlet(), at(7))).toBe(true);
    expect(overlayResetCard(gauntlet(), at(8))).toBe(false);
    expect(overlayResetCard(gauntlet({ lastReset: null }), at(0))).toBe(false);
  });
});
