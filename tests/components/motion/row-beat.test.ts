import { waitFor } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import { expectQuietAfter } from "../support/component-checks";
import { frames, isLoop, setTabHidden, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { SAMPLE_CHALLENGES } from "../support/run-fixtures";
import { challengeList } from "../support/run-rows";
import { step } from "../support/step";
import { page, sleep } from "../support/ui-kit";

// The Fatigue beat on a running Challenge row (T07, #416): every beat of the surface clock, the Face of a running
// Challenge beats at its Fatigue stage. A hidden tab beats nothing (#429). The clock runs at its real rate here: its
// Challenge Timer moves.

const RUNNING = SAMPLE_CHALLENGES.filter(c => c.runningSince !== null);

/** The part every test here mounts. */
function Part() {
  return page("Row beat", h("div", { style: "max-width:1080px;padding-top:12px" }, [
    challengeList(RUNNING, "running"),
  ]));
}

/** The beats on the Face itself, not its accents' loops. */
const beatsOf = (face: Element) => face.getAnimations().filter(a => !isLoop(a));

describe("Motion/Row beat", () => {
  it("default", async () => {
    const canvasElement = await mount(Part, { motion: {} });
    const face = await waitFor(() => {
      const el = canvasElement.querySelector("[data-face]");
      expect(el).not.toBeNull();
      return el!;
    });
    expect(face).toHaveAttribute("data-mood", "grumpy");

    await step("reduced: the Face does not beat", () => expectQuietAfter(() => sleep(1200)));

    await step("full: the running Face beats on the clock's beat, and not while the tab is hidden", () => withMotion("full", async () => {
      await waitFor(() => expect(beatsOf(face).length).toBeGreaterThan(0), { timeout: 3000 });

      setTabHidden(true);
      try {
        await frames();
        for (const a of beatsOf(face))
          a.cancel();
        await sleep(2200);
        expect(beatsOf(face)).toHaveLength(0);
      }
      finally {
        setTabHidden(false);
      }
    }));
  });
});
