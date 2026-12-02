import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SurfaceClock } from "../../app/composables/use-surface-clock";
import type { WinniebertFace } from "../../app/utils/winniebert";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, inject, provide, ref } from "vue";
import UiButton from "../../app/components/ui/button.vue";
import UiWinniebert from "../../app/components/ui/winniebert.vue";
import { WINNIES_CLOCK_KEY } from "../../app/composables/use-surface-clock";
import { expectQuietAfter, finish, parkPointer, settled } from "../support/component-checks";
import { resolvedMs } from "../support/html";
import { frames, isLoop, isRunningLoop, particleCount, withMotion } from "../support/motion-play";
import { useMotionStory, withMotionSurface } from "../support/motion-surface";
import { findButton, labelled, page, row } from "../support/ui-kit";

// The app's own UiWinniebert (#409): the handoff's mascot (03-components.md `nini`, 05-assets.md § Mascot,
// ClayFace.dc.html's `mochi` + `mascot`). No screen places it yet: the summary (#412), the welcome and the error pages
// (#410) do. The chips name the glossary's Moods; the buttons of `MoodChange` and `Unmount` are story chrome.
//
// The picture: the surface clock is stopped, so no Fatigue beat is caught halfway, and the loops (breathe, Snooze, the
// face's accents) are cancelled, so each Winniebert stands as the handoff's static compositions draw it.

// Every Mood, with the accessories the handoff's compositions give it (`assets/mascot/nini-*.svg`).
const MOODS: { mood: WinniebertFace; band: boolean; crown: boolean }[] = [
  { mood: "ready", band: false, crown: false },
  { mood: "fired-up", band: true, crown: false },
  { mood: "locked-in", band: true, crown: false },
  { mood: "sweating", band: true, crown: false },
  { mood: "fumes", band: true, crown: false },
  { mood: "grumpy", band: true, crown: false },
  { mood: "fuming", band: true, crown: false },
  { mood: "snooze", band: false, crown: false },
  { mood: "cheer", band: false, crown: false },
  { mood: "party", band: false, crown: true },
];

const meta = {
  title: "UI/Winniebert",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// The clock of the story that renders now, for the picture.
let storyClock: SurfaceClock | null = null;
const HoldClock = defineComponent({
  name: "HoldClock",
  setup(_, { slots }) {
    storyClock = useMotionStory().clock;
    return () => slots.default?.();
  },
});

function winniebertsIn(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-winniebert]"),
  ];
}

const innerOf = (outer: HTMLElement) => outer.firstElementChild as HTMLElement;

// Leaves every Winniebert as the picture should find it: no beat to come, no loop running.
async function stillForThePicture(canvasElement: HTMLElement) {
  storyClock?.stop();
  for (const outer of winniebertsIn(canvasElement)) {
    for (const a of outer.getAnimations({ subtree: true }).filter(isLoop))
      a.cancel();
  }
  await finish(canvasElement);
}

// Winniebert is decorative: hidden, with no role and no name of its own, and nothing inside it speaks either.
function expectDecorative(outer: HTMLElement) {
  expect(outer).toHaveAttribute("aria-hidden", "true");
  expect(outer).not.toHaveAttribute("role");
  expect(outer).not.toHaveAttribute("aria-label");
  expect(outer.querySelector("[role], [aria-label], title")).toBeNull();
}

// The loop on the outer wrapper: A03 breathe, or Snooze's slower one (`--dur-breathe` × 1.45).
const ownLoops = (outer: HTMLElement) => outer.getAnimations().filter(isRunningLoop);

export const Moods: Story = {
  render: () => {
    return () => h(HoldClock, null, () => page(
      "Winniebert moods",
      row(...MOODS.map(({ mood }) => labelled(mood, h(UiWinniebert, { mood })))),
    ));
  },
  async play({ canvasElement }) {
    await waitFor(() => expect(winniebertsIn(canvasElement)).toHaveLength(MOODS.length));
    const all = winniebertsIn(canvasElement);

    expect(within(canvasElement).queryAllByRole("img")).toHaveLength(0);
    for (const [i, outer] of all.entries()) {
      const { mood, band, crown } = MOODS[i]!;
      expectDecorative(outer);
      expect(outer).toHaveAttribute("data-mood", mood);
      expect(outer.querySelector("[data-face-art]")).not.toBeNull();
      expect(outer.querySelector("[data-winniebert-band]") !== null).toBe(band);
      expect(outer.querySelector("[data-winniebert-crown]") !== null).toBe(crown);
      // The summary's size: 180 wide, a mochi 0.86 as tall.
      // The layout box: the breathe loop scales the outer wrapper on screen.
      const box = innerOf(outer);
      expect([box.offsetWidth, box.offsetHeight]).toEqual([180, 155]);
    }

    // Reduced first: nothing breathes, nothing beats.
    await expectQuietAfter(() => frames(3));

    await withMotion("full", async () => {
      // A03: every Winniebert breathes, Snooze slower.
      const breathe = resolvedMs("--dur-breathe");
      await waitFor(() => {
        for (const [i, outer] of all.entries()) {
          const loops = ownLoops(outer);
          expect(loops).toHaveLength(1);
          expect(loops[0]!.effect!.getComputedTiming().duration).toBeCloseTo(MOODS[i]!.mood === "snooze"
            ? breathe * 1.45
            : breathe);
        }
      }, { timeout: 4000 });

      // T07: a Fatigue stage beats on the clock's beat, on the inner wrapper; Ready does not.
      const firedUp = innerOf(all[1]!);
      await waitFor(() => expect(firedUp.getAnimations().filter(a => !isLoop(a)).length).toBeGreaterThan(0), { timeout: 3000 });
      expect(innerOf(all[0]!).getAnimations()).toHaveLength(0);
    });

    await stillForThePicture(canvasElement);
  },
};

// The sizes the screens draw it at (WinniesWorkspace.dc.html): the 404's zero, the 500 page's Sweating without the
// headband, the welcome's Ready and the summary's.
const SIZES: { chip: string; mood: WinniebertFace; size: number; headband: boolean; height: number }[] = [
  {
    chip: "150 · the 404’s zero",
    mood: "ready",
    size: 150,
    headband: true,
    height: 129,
  },
  {
    chip: "170 · the 500 page",
    mood: "sweating",
    size: 170,
    headband: false,
    height: 146,
  },
  {
    chip: "180 · the welcome",
    mood: "ready",
    size: 180,
    headband: true,
    height: 155,
  },
  {
    chip: "180 · the summary",
    mood: "fired-up",
    size: 180,
    headband: true,
    height: 155,
  },
];

export const Sizes: Story = {
  render: () => {
    return () => h(HoldClock, null, () => page(
      "Winniebert sizes",
      row(...SIZES.map(({ chip, mood, size, headband }) => labelled(chip, h(UiWinniebert, { mood, size, headband })))),
    ));
  },
  async play({ canvasElement }) {
    await waitFor(() => expect(winniebertsIn(canvasElement)).toHaveLength(SIZES.length));
    for (const [i, outer] of winniebertsIn(canvasElement).entries()) {
      const { size, height, headband, mood } = SIZES[i]!;
      // The layout box: the breathe loop scales the outer wrapper on screen.
      const box = innerOf(outer);
      expect([box.offsetWidth, box.offsetHeight]).toEqual([size, height]);
      expect(outer.querySelector("[data-winniebert-band]") !== null).toBe(headband && mood !== "ready");
    }
    await stillForThePicture(canvasElement);
  },
};

// The buttons set the Mood from outside, as the summary's Winnie does, and ask for a Cheer and the Complete moment as
// a Won and the last Won do.
const STEPS: { label: string; mood: WinniebertFace }[] = [
  { label: "Ready", mood: "ready" },
  { label: "Fired up", mood: "fired-up" },
  { label: "Locked in", mood: "locked-in" },
  { label: "Snooze", mood: "snooze" },
  { label: "Party", mood: "party" },
];

export const MoodChange: Story = {
  render: () => {
    const mood = ref<WinniebertFace>("ready");
    // What UiWinniebert exposes; the story project types a `.vue` import loosely (.storybook/vue-shim.d.ts).
    const winniebert = ref<{ cheer: () => Promise<void>; celebrate: () => void } | null>(null);
    return () => h(HoldClock, null, () => page(
      "Winniebert mood change",
      labelled("held by a ref", h(UiWinniebert, { ref: winniebert, mood: mood.value })),
      row(
        ...STEPS.map(step => h(UiButton, {
          size: "sm",
          onClick: () => {
            mood.value = step.mood;
          },
        }, () => step.label)),
        h(UiButton, {
          size: "sm",
          onClick: () => void winniebert.value?.cheer(),
        }, () => "Cheer"),
        h(UiButton, {
          size: "sm",
          onClick: () => winniebert.value?.celebrate(),
        }, () => "Celebrate"),
      ),
    ));
  },
  async play({ canvasElement, step }) {
    const outer = await waitFor(() => {
      const el = canvasElement.querySelector<HTMLElement>("[data-winniebert]");
      expect(el).not.toBeNull();
      return el!;
    });
    const inner = innerOf(outer);
    const press = async (label: string) => {
      await userEvent.click(await findButton(canvasElement, label));
      await frames();
    };
    const shows = (mood: WinniebertFace) => waitFor(() => expect(outer).toHaveAttribute("data-mood", mood));
    // The animations that end, on an element: a beat, a stage change, a hop or a jump, not a loop.
    const moves = (el: HTMLElement) => el.getAnimations().filter(a => !isLoop(a));

    await step("reduced: every change of Mood draws the new one at once, a Cheer changes nothing, and nothing moves", () => expectQuietAfter(async () => {
      for (const { label, mood } of [
        ...STEPS.slice(1),
        STEPS[1]!,
      ]) {
        await press(label);
        await shows(mood);
      }
      await press("Cheer");
      await frames(3);
      expect(outer).toHaveAttribute("data-mood", "fired-up");
      await press("Celebrate");
      await press("Ready");
      await shows("ready");
    }));

    await step("full: a Cheer hops and shows Cheer for the token's duration, then the given Mood again", () => withMotion("full", async () => {
      await press("Fired up");
      await shows("fired-up");
      await settled();

      const asked = performance.now();
      await press("Cheer");
      await shows("cheer");
      expect(moves(outer)).toHaveLength(1);
      // Cheer has no headband: it is not a Fatigue stage, and it does not beat.
      expect(outer.querySelector("[data-winniebert-band]")).toBeNull();
      await waitFor(() => expect(outer).toHaveAttribute("data-mood", "fired-up"), { timeout: 4000 });
      expect(performance.now() - asked).toBeGreaterThanOrEqual(resolvedMs("--dur-cheer") - 50);
      expect(outer.querySelector("[data-winniebert-band]")).not.toBeNull();
      await settled();
    }));

    await step("full: one Fatigue stage to the next plays T08, the squash and the six-particle puff", () => withMotion("full", async () => {
      await press("Locked in");
      await shows("locked-in");
      const jelly = resolvedMs("--dur-jelly");
      await waitFor(() => expect(moves(inner).some(a => a.effect!.getComputedTiming().duration === jelly)).toBe(true));
      await waitFor(() => expect(particleCount()).toBe(6));
      await settled();
    }));

    await step("full: Party wears the crown and beats a Cheer, and the Complete moment jumps twice in a burst", () => withMotion("full", async () => {
      await press("Party");
      await shows("party");
      expect(outer.querySelector("[data-winniebert-crown]")).not.toBeNull();
      await press("Cheer");
      await frames(3);
      expect(outer).toHaveAttribute("data-mood", "party");
      await settled();

      await press("Celebrate");
      // The jump is 1100 ms, twice over.
      await waitFor(() => expect(moves(outer).some(a => a.effect!.getComputedTiming().activeDuration === 2200)).toBe(true));
      await waitFor(() => expect(particleCount()).toBe(50));
      await settled();
    }));

    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};

// Stands between the surface and Winniebert, and counts the beat listeners the clock keeps for what is below it.
const CountedClock = defineComponent({
  name: "CountedClock",
  setup(_, { slots }) {
    const clock = inject(WINNIES_CLOCK_KEY)!;
    const listeners = ref(0);
    provide(WINNIES_CLOCK_KEY, {
      ...clock,
      onBeat(cb) {
        listeners.value++;
        const off = clock.onBeat(cb);
        let on = true;
        return () => {
          if (on)
            listeners.value--;
          on = false;
          off();
        };
      },
    } satisfies SurfaceClock);
    return () => labelled(`beat listeners: ${listeners.value}`, ...(slots.default?.() ?? []));
  },
});

export const Unmount: Story = {
  render: () => {
    const shown = ref(true);
    return () => h(HoldClock, null, () => page(
      "Winniebert unmount",
      h(CountedClock, null, () => shown.value
        ? [
            h(UiWinniebert, { mood: "fired-up" }),
          ]
        : []),
      h(UiButton, {
        size: "sm",
        onClick: () => {
          shown.value = !shown.value;
        },
      }, () => shown.value
        ? "Remove Winniebert"
        : "Show Winniebert"),
    ));
  },
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await canvas.findByText("beat listeners: 1");

    await userEvent.click(await findButton(canvasElement, "Remove Winniebert"));
    await waitFor(() => expect(winniebertsIn(canvasElement)).toHaveLength(0));
    await canvas.findByText("beat listeners: 0");

    await userEvent.click(await findButton(canvasElement, "Show Winniebert"));
    await canvas.findByText("beat listeners: 1");
    await userEvent.click(await findButton(canvasElement, "Remove Winniebert"));
    await canvas.findByText("beat listeners: 0");

    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};
