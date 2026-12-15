import type { FaceMood } from "../../../shared/utils/mood";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { h, ref } from "vue";
import UiButton from "../../../app/components/ui/button.vue";
import UiFace from "../../../app/components/ui/face.vue";
import { expectQuietAfter, finish, parkPointer, settled } from "../support/component-checks";
import { resolvedMs } from "../support/html";
import { frames, particleCount, runningLoops, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { step } from "../support/step";
import { colourOf, findButton, labelled, page, row } from "../support/ui-kit";

// The app's own UiFace (#408): the handoff's `face-disc` (03-components.md, 05-assets.md § Faces, ClayFace.dc.html's
// disc), at the 50px of the Workspace's row and edit card, where the Challenge row places it (#416). The
// chips name the glossary's Moods; the buttons of `MoodChange` are test scaffolding.
//
// The picture: the accents (sweat, vein, steam, zzz, sparkles) loop for the steps and are cancelled after them, so the test
// ends on the handoff's static layers and never on a loop caught halfway.

// Every Mood of a Face, with the handoff's layer that draws it and its disc's colour (03-components.md `face-disc`),
// written out here rather than read from the component.
const MOODS: { mood: FaceMood; art: string; disc: string; accents: number }[] = [
  {
    mood: "ready",
    art: "ready",
    disc: "--color-ready",
    accents: 0,
  },
  {
    mood: "snooze",
    art: "snooze",
    disc: "--color-snooze",
    accents: 1,
  },
  {
    mood: "fired-up",
    art: "run-0-fired-up",
    disc: "--fatigue-0",
    accents: 0,
  },
  {
    mood: "locked-in",
    art: "run-1-locked-in",
    disc: "--fatigue-1",
    accents: 0,
  },
  {
    mood: "sweating",
    art: "run-2-sweating",
    disc: "--fatigue-2",
    accents: 1,
  },
  {
    mood: "fumes",
    art: "run-3-fumes",
    disc: "--fatigue-3",
    accents: 2,
  },
  {
    mood: "grumpy",
    art: "run-4-grumpy",
    disc: "--fatigue-4",
    accents: 1,
  },
  {
    mood: "fuming",
    art: "run-5-fuming",
    disc: "--fatigue-5",
    accents: 2,
  },
  {
    mood: "too-easy",
    art: "won-too-easy",
    disc: "--color-won",
    accents: 1,
  },
  {
    mood: "won",
    art: "won",
    disc: "--color-won",
    accents: 0,
  },
  {
    mood: "finally",
    art: "won-finally",
    disc: "--color-won",
    accents: 0,
  },
  {
    mood: "party",
    art: "party",
    disc: "--color-complete",
    accents: 1,
  },
  {
    mood: "glum",
    art: "glum",
    disc: "--color-glum",
    accents: 1,
  },
];

function facesIn(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-face]"),
  ];
}

// Stops the accents' loops for the picture: cancelled, so each accent stands where the handoff's static layer draws it.
function stillAccents(canvasElement: HTMLElement) {
  for (const accent of canvasElement.querySelectorAll<SVGElement>("[data-face-accent]")) {
    for (const a of accent.getAnimations())
      a.cancel();
  }
}

// The Face is decorative: hidden, with no role and no name of its own, and nothing inside it speaks either.
function expectDecorative(face: HTMLElement) {
  expect(face).toHaveAttribute("aria-hidden", "true");
  expect(face).not.toHaveAttribute("role");
  expect(face).not.toHaveAttribute("aria-label");
  expect(face.querySelector("[role], [aria-label], title")).toBeNull();
}

// The buttons set the Mood from outside, as a row's Challenge does.
const STEPS: { label: string; mood: FaceMood }[] = [
  { label: "Ready", mood: "ready" },
  { label: "Fired up", mood: "fired-up" },
  { label: "Locked in", mood: "locked-in" },
  { label: "Snooze", mood: "snooze" },
  { label: "Won", mood: "won" },
  { label: "Party", mood: "party" },
  { label: "Glum", mood: "glum" },
];

describe("UI/Face", () => {
  it("moods", async () => {
    const canvasElement = await mount(() => page(
      "Face moods",
      row(...MOODS.map(({ mood }) => labelled(mood, h(UiFace, { mood })))),
    ), {
      motion: {},
    });
    await waitFor(() => expect(facesIn(canvasElement)).toHaveLength(MOODS.length));
    const faces = facesIn(canvasElement);

    // Nothing for assistive technology: no image, no name, the page's landmark and heading only.
    expect(within(canvasElement).queryAllByRole("img")).toHaveLength(0);
    for (const [i, face] of faces.entries()) {
      const { mood, art, disc } = MOODS[i]!;
      expectDecorative(face);
      expect(face).toHaveAttribute("data-mood", mood);
      expect(face.querySelector("[data-face-art]")).toHaveAttribute("data-face-art", art);
      // The row's size, a disc of the Mood's colour.
      const box = face.getBoundingClientRect();
      expect([box.width, box.height]).toEqual([50, 50]);
      expect(getComputedStyle(face).backgroundColor).toBe(colourOf(disc, "backgroundColor"));
    }

    // Reduced first: no accent moves.
    await expectQuietAfter(() => undefined);

    // A04: every accent loops, one loop each, and the faces themselves stand still.
    await withMotion("full", async () => {
      const accents = MOODS.reduce((n, m) => n + m.accents, 0);
      await waitFor(async () => expect(await runningLoops(canvasElement)).toHaveLength(accents), { timeout: 4000 });
      for (const face of faces)
        expect(face.getAnimations()).toHaveLength(0);
      stillAccents(canvasElement);
    });

    stillAccents(canvasElement);
    await finish(canvasElement);
  });

  it("mood change", async () => {
    const canvasElement = await mount({
      setup() {
        const mood = ref<FaceMood>("ready");
        return () => page(
          "Face mood change",
          labelled("held by a ref", h(UiFace, { mood: mood.value })),
          row(...STEPS.map(step => h(UiButton, {
            size: "sm",
            onClick: () => {
              mood.value = step.mood;
            },
          }, () => step.label))),
        );
      },
    }, {
      motion: {},
    });
    const face = await waitFor(() => {
      const el = canvasElement.querySelector<HTMLElement>("[data-face]");
      expect(el).not.toBeNull();
      return el!;
    });
    const press = async (label: string, mood: FaceMood) => {
      await userEvent.click(await findButton(canvasElement, label));
      await waitFor(() => expect(face).toHaveAttribute("data-mood", mood));
      await frames();
    };
    // The face's own animations, not its accents' loops.
    const own = () => face.getAnimations();

    await step("reduced: every change of Mood draws the new one at once, and nothing moves", () => expectQuietAfter(async () => {
      for (const { label, mood } of [
        ...STEPS.slice(1),
        STEPS[0]!,
      ])
        await press(label, mood);
    }));

    await step("full: a stage change plays T08, a Won, Party or Glum plays nothing here, any other change the jelly", () => withMotion("full", async () => {
      await settled();
      // The first render started nothing.
      expect(own()).toHaveLength(0);

      const played = async () => {
        await waitFor(() => expect(own()).toHaveLength(1));
        const [a] = own();
        expect((a!.effect as KeyframeEffect).getTiming().duration).toBe(resolvedMs("--dur-jelly"));
        return a!;
      };

      // Ready to Fired up: the jelly (five keyframes), no particles.
      await press("Fired up", "fired-up");
      let a = await played();
      expect((a.effect as KeyframeEffect).getKeyframes()).toHaveLength(5);
      expect(particleCount()).toBe(0);
      await a.finished;

      // Fired up to Locked in: T08, the squash (four keyframes) and the six-particle puff.
      await press("Locked in", "locked-in");
      a = await played();
      expect((a.effect as KeyframeEffect).getKeyframes()).toHaveLength(4);
      await waitFor(() => expect(particleCount()).toBe(6));
      await settled();

      // Into Snooze: the jelly again.
      await press("Snooze", "snooze");
      a = await played();
      expect((a.effect as KeyframeEffect).getKeyframes()).toHaveLength(5);
      await settled();

      // Won, Party and Glum: C01, C02 and the give-up moment (C06) are the row's and the surface's, so the Face itself
      // plays nothing.
      for (const [label, mood] of [
        ["Won", "won"],
        ["Party", "party"],
        ["Glum", "glum"],
      ] as const) {
        await press(label, mood);
        await frames(3);
        expect(own()).toHaveLength(0);
      }

      // Out of Glum into Snooze, as a pick up again: the jelly.
      await press("Snooze", "snooze");
      a = await played();
      await a.finished;

      // Back to Ready, as a reset: the jelly.
      await press("Ready", "ready");
      a = await played();
      await a.finished;
    }));

    stillAccents(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });
});
