import type { GiveUpFace, GiveUpMotion } from "./give-up-moment";
import { describe, expect, it, vi } from "vitest";
import { facesInView, GIVE_UP_LEAD, playGiveUpMoment } from "./give-up-moment";

// The moment's clock (04-motion-and-sound.md Part 14): what each part is asked to play, and when. The parts' own motion
// is the engine's recipes, tested with the engine.

function face(name: string, top: number, height = 50): GiveUpFace & { name: string } {
  return {
    name,
    el: () => ({
      getBoundingClientRect: () => ({ top, bottom: top + height, width: 50 }),
    }) as unknown as HTMLElement,
    sigh: vi.fn(),
  };
}

function motion(cel: boolean) {
  return ({
    on: (tier: string) => tier !== "cel" || cel,
  }) as GiveUpMotion;
}

describe("facesInView", () => {
  it("are the Faces that show, top to bottom, whatever order they came in", () => {
    const faces = [
      face("third", 500),
      face("below", 900),
      face("first", 20),
      face("above", -80),
      face("second", 300),
    ];
    expect(facesInView(faces, 800).map(f => faces.find(named => named === f)!.name)).toEqual(["first", "second", "third"]);
  });

  it("leaves out a Face with no element or one not drawn", () => {
    const hidden = {
      ...face("hidden", 10),
      el: () => ({
        getBoundingClientRect: () => ({ top: 0, bottom: 0, width: 0 }),
      }) as unknown as HTMLElement,
    };
    const gone = {
      ...face("gone", 10),
      el: () => null,
    };
    expect(facesInView([hidden, gone], 800)).toEqual([]);
  });
});

describe("playGiveUpMoment", () => {
  it("plays the Owner's own give up: the summary at 160 ms, the Faces from 560 ms, 40 ms apart", () => {
    const summary = {
      sigh: vi.fn(),
    };
    const faces = [
      face("a", 0),
      face("b", 100),
      face("c", 200),
    ];
    playGiveUpMoment(motion(true), { lead: GIVE_UP_LEAD.own, summary, faces });
    expect(summary.sigh).toHaveBeenCalledWith(160);
    expect(faces.map(f => vi.mocked(f.sigh).mock.calls)).toEqual([
      [
        [560],
      ],
      [
        [600],
      ],
      [
        [640],
      ],
    ]);
  });

  it("starts 300 ms in for a give up from another device or a Viewer's, once the highlight's ring is full", () => {
    const summary = {
      sigh: vi.fn(),
    };
    const faces = [
      face("a", 0),
    ];
    playGiveUpMoment(motion(true), { lead: GIVE_UP_LEAD.elsewhere, summary, faces });
    expect(summary.sigh).toHaveBeenCalledWith(300);
    expect(faces[0]!.sigh).toHaveBeenCalledWith(700);
  });

  it("plays nothing under reduced motion or with the Celebratory tier off: Glum shows at once", () => {
    const summary = {
      sigh: vi.fn(),
    };
    const faces = [
      face("a", 0),
    ];
    playGiveUpMoment(motion(false), { lead: GIVE_UP_LEAD.own, summary, faces });
    expect(summary.sigh).not.toHaveBeenCalled();
    expect(faces[0]!.sigh).not.toHaveBeenCalled();
  });
});
