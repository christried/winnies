import { waitFor, within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import LandingFinalCall from "../../../app/components/landing/landing-final-call.vue";
import LandingFooter from "../../../app/components/landing/landing-footer.vue";
import LandingHero from "../../../app/components/landing/landing-hero.vue";
import LandingHowItWorks from "../../../app/components/landing/landing-how-it-works.vue";
import LandingVideoFrame from "../../../app/components/landing/landing-video-frame.vue";
import { useLandingEntrance } from "../../../app/composables/use-landing-entrance";
import { ENTRANCES_HAD } from "../../../app/composables/use-page-entrance";
import { useState } from "../nuxt/stubs";
import { expectQuietWhenReduced } from "../support/motion-checks";
import { replayButton } from "../support/motion-kit";
import { frames, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { VERSION } from "../support/shell-fixtures";
import { step } from "../support/step";
import { t } from "../support/words";

// The Landing's entrance below the hero (#650): the hero clip and the sections come in as they scroll into view, once
// per page load. The parts as `components/landing/landing-page.vue` lays them out, under a page that starts the entrance
// as the Landing's container does (`useLandingEntrance`). "Replay after a reload" mounts them anew at the top, as a
// fresh page load would; "Replay after coming back" mounts them anew in the same page load.

/** A fresh page load: the wordmark has not dropped, and no page has had its entrance. */
function freshPageLoad() {
  useState("landing:wordmark-dropped").value = false;
  useState(ENTRANCES_HAD).value = {};
}

const EntrancePage = defineComponent({
  name: "LandingEntrancePage",
  setup() {
    const root = ref<HTMLElement | null>(null);
    useLandingEntrance(() => root.value);
    return () => h("div", { ref: root, class: "flex flex-col" }, [
      h("main", [
        h(LandingHero),
        h(LandingVideoFrame, { reduced: false }),
        h(LandingHowItWorks),
        h(LandingFinalCall),
      ]),
      h(LandingFooter, { version: VERSION }),
    ]);
  },
});

const Stage = defineComponent({
  name: "LandingEntranceStage",
  setup() {
    const mount = ref(0);
    const reload = () => {
      freshPageLoad();
      window.scrollTo(0, 0);
      mount.value++;
    };
    const back = () => {
      window.scrollTo(0, 0);
      mount.value++;
    };
    // The test starts as a fresh page load.
    freshPageLoad();
    return () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col gap-3 px-10 pt-6" }, [
      h("div", { style: "display:flex;gap:8px" }, [
        replayButton({ id: "all", label: "after a reload", onClick: reload }),
        replayButton({ id: "back", label: "after coming back", onClick: back }),
      ]),
      h(EntrancePage, { key: mount.value }),
    ]);
  },
});

/**
 * The parts the test follows: How it works' heading, a part well below the first screen, and the footer, at the page's
 * end.
 * @param canvasElement the part's container
 * @returns the heading and the footer
 */
function parts(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  return {
    heading: canvas.getByRole("heading", {
      level: 2,
      name: t("nav.sections.howItWorks"),
    }),
    footer: canvas.getByRole("contentinfo"),
  };
}

/** How long a part may take to come in once it is in view, on a busy machine. */
const COMES_IN = 10_000;

describe("Landing/Entrance", () => {
  it("below the hero", async () => {
    const canvasElement = await mount(Stage, {
      globals: { dialect: "showcase" },
      motion: { rate: 0.000001 },
    });

    const canvas = within(canvasElement);
    await canvas.findByRole("heading", { level: 1, name: "winnies" });

    await step("after a reload each part below the first screen waits out of sight, comes in as it scrolls into view, and stays", () => withMotion("full", async () => {
      canvas.getByRole("button", { name: "Replay after a reload" }).click();
      await frames(3);
      const { heading, footer } = parts(canvasElement);
      expect(heading).not.toBeVisible();
      expect(footer).not.toBeVisible();

      heading.scrollIntoView({ block: "center" });
      // It comes in about 1.2 s after the reload (the clip's turn) and the parts above it, on the wall clock: a busy
      // machine's frames can take much longer, which is not what this checks.
      await waitFor(() => expect(heading).toBeVisible(), { timeout: COMES_IN });
      await Promise.all(heading.getAnimations().map(a => a.finished));
      // The footer was never in view: it still waits.
      expect(footer).not.toBeVisible();

      // Scrolled away and back, the heading stays and comes in no more.
      window.scrollTo(0, 0);
      await frames(3);
      heading.scrollIntoView({ block: "center" });
      await frames(5);
      expect(heading.getAnimations()).toHaveLength(0);
      expect(heading).toBeVisible();

      footer.scrollIntoView({ block: "end" });
      await waitFor(() => expect(footer).toBeVisible(), { timeout: COMES_IN });
    }));

    await step("coming back in the same page load shows every part at once", () => withMotion("full", async () => {
      canvas.getByRole("button", { name: "Replay after coming back" }).click();
      await frames(3);
      const { heading, footer } = parts(canvasElement);
      expect(heading).toBeVisible();
      expect(footer).toBeVisible();
    }));

    await step("under reduced motion a reload shows every part at once", () => withMotion("reduce", async () => {
      canvas.getByRole("button", { name: "Replay after a reload" }).click();
      await frames(3);
      const { heading, footer } = parts(canvasElement);
      expect(heading).toBeVisible();
      expect(footer).toBeVisible();
    }));

    await step("reduced motion that comes on shows every waiting part at once", async () => {
      await withMotion("full", async () => {
        canvas.getByRole("button", { name: "Replay after a reload" }).click();
        await frames(3);
        expect(parts(canvasElement).footer).not.toBeVisible();
      });
      await withMotion("reduce", async () => {
        await frames(3);
        expect(parts(canvasElement).footer).toBeVisible();
      });
    });

    await step("under reduced motion nothing moves", () => expectQuietWhenReduced(canvasElement));
  });
});
