import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { Deferred } from "../../tests/support/deferred";
import type { FixtureChallenge } from "../support/run-fixtures";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, reactive, ref } from "vue";
import ChallengeOverflowMenu from "../../app/components/challenge/challenge-overflow-menu.vue";
import ChallengeRow from "../../app/components/challenge/challenge-row.vue";
import { useRowTravel } from "../../app/composables/use-row-travel";
import { optimisticWrites } from "../../app/utils/optimistic-write";
import { playWon, winsByCount } from "../../app/utils/win-motion";
import { predictPin, predictWin } from "../../app/utils/win-prediction";
import { countedChallenge } from "../../shared/utils/counter";
import { deferred } from "../../tests/support/deferred";
import { finish } from "../support/component-checks";
import { animations, isLoop, stillLoops, withMotion } from "../support/motion-play";
import { useMotionStory, withMotionSurface } from "../support/motion-surface";
import { SAMPLE_CHALLENGES } from "../support/run-fixtures";
import { pointerOnHeading, rowCounter } from "../support/run-rows";
import { page } from "../support/ui-kit";

// A row travels when its Group changes (#420): a Won sinks to the Won Group, an un-win takes it back among its old
// neighbours, a pin lifts it to the Pinned Group and an unpin takes it back. The list is the app's: `ChallengeRow` in a
// list that travels with `useRowTravel`, and a polite live region as the Workspace's (`live-region.vue`) draws it. The
// story holds the Challenges in place of the store: it takes only Pin and Unpin of the app's Challenge menu, and applies
// the app's count rule (`countedChallenge`) to the rows' Counters, so a Counter that reaches its Target wins the row and
// plays C01 as Mark Won does, as the Workspace's `ChallengeCounter` does (`winsByCount`). The place inside a Group is the
// stored position, as the list sorts it.
//
// A Won, an un-win, a pin and an unpin are written as the store writes them (#521, #522): the app's optimistic writes
// (`optimisticWrites`) with the app's predictions (`predictWin`, `predictPin`), so the row changes at once, a Won row
// stays in its Group while C01 plays (`playWon`) and then travels, and a refused change goes back, counted as the store
// counts it (`takenBack`), so a row that is Won again by that is not announced. The story's server answers at once,
// unless a step holds its next answer back to give or to refuse it later.
//
// The picture is the sample Winnie as it began, after every move has been undone.

const meta = {
  title: "Run/Row travel",
  decorators: [withMotionSurface],
  // The clock barely moves: the Challenge Timers stay on their fixtures' time.
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** What `ChallengeRow` exposes for C01. */
interface RowHandle {
  mid: HTMLElement | null;
  faceEl: HTMLElement | null;
}

// The sample Winnie, paused: nothing runs, so every Face and timer holds still.
const START: readonly FixtureChallenge[] = SAMPLE_CHALLENGES.map(c => ({ ...c, runningSince: null }));

/** The story's server: it takes every change at once, unless a step holds the next answer back. */
const server = {
  held: null as Deferred<void> | null,
  /**
   * Holds the next request's answer back.
   * @returns the answer, for the step to give (`resolve`) or to refuse (`reject`)
   */
  holdNext(): Deferred<void> {
    this.held = deferred<void>();
    return this.held;
  },
  request(): Promise<void> {
    const held = this.held;
    this.held = null;
    return held?.promise ?? Promise.resolve();
  },
};

const TravellingList = defineComponent({
  name: "TravellingList",
  setup() {
    const { m } = useMotionStory();
    const winnie = reactive({
      id: "travelling",
      totalAccumulatedSeconds: 0,
      totalRunningSince: null as string | null,
      challenges: START.map(c => ({ ...c })),
      // No team: a Won here has no Winners to record (#799)
      players: [],
      assignments: [],
    });
    const list = ref<HTMLElement | null>(null);
    const handles = new Map<string, RowHandle>();
    const said = ref("");
    // What the Workspace's toast says of a change the server did not take.
    const refused = ref("");
    // How often a refused change was put back, as the store counts it.
    const takenBack = ref(0);
    const writes = optimisticWrites(() => winnie);
    const failed = () => {
      takenBack.value += 1;
      refused.value = "That change was not saved.";
    };

    const rowEls = (): [string, HTMLElement][] => [
      ...(list.value?.querySelectorAll<HTMLElement>("[data-row]") ?? []),
    ].map(el => [el.dataset.row!, el]);
    const { shown, hold } = useRowTravel({
      list: () => winnie.challenges,
      rows: rowEls,
      announce: (sentence) => {
        said.value = sentence;
      },
      takenBack: () => takenBack.value,
    });

    const update = (id: string, fields: Partial<FixtureChallenge>) => {
      winnie.challenges = winnie.challenges.map(c => c.id === id
        ? {
            ...c,
            ...fields,
          }
        : c);
    };

    /** C01 on a row, which stays in its Group while it plays. */
    const playWonOn = (c: FixtureChallenge) => {
      const row = handles.get(c.id);
      hold(c.id, playWon(m, row?.mid ?? null, row?.faceEl ?? null));
    };

    // A count that reaches the Target plays C01 before the row shows it Won, as the Workspace's Counter does.
    const count = (c: FixtureChallenge, asked: number) => {
      const next = countedChallenge(c, asked);
      if (winsByCount(c, next))
        playWonOn(c);
      update(c.id, next);
    };

    // A second press while a Won or an un-win is in flight is ignored, as the store does.
    const pending = new Set<string>();
    async function win(c: FixtureChallenge, next: boolean) {
      if (pending.has(c.id))
        return;
      pending.add(c.id);
      refused.value = "";
      try {
        if (next)
          playWonOn(c);
        await writes.write(winnie.id, {
          apply: shownWinnie => predictWin(shownWinnie, c.id, next, Date.now()),
          request: () => server.request(),
          failed,
        });
      }
      finally {
        pending.delete(c.id);
      }
    }

    // A pin and an unpin are written as the store writes them too (#522): at once, and back when refused.
    async function pin(c: FixtureChallenge, pinned: boolean) {
      refused.value = "";
      await writes.write(winnie.id, {
        apply: shownWinnie => predictPin(shownWinnie, c.id, pinned),
        request: () => server.request(),
        failed,
      });
    }

    // The app's Challenge menu; the story takes only its Pin and Unpin.
    const menu = (c: FixtureChallenge) => h(ChallengeOverflowMenu, {
      challenge: c,
      onPin: (pinned: boolean) => pin(c, pinned),
    });

    return () => h("div", null, [
      h("ul", {
        ref: list,
        class: "flex flex-col gap-(--row-gap)",
      }, shown.value.map(c => h("li", { "key": c.id, "data-row": c.id }, [
        h(ChallengeRow, {
          ref: (instance: unknown) => {
            if (instance)
              handles.set(c.id, instance as RowHandle);
            else
              handles.delete(c.id);
          },
          challenge: c,
          winnieState: "paused",
          onWin: (next: boolean) => win(c, next),
        }, {
          counter: rowCounter(c, (_id, asked) => count(c, asked)),
          menu: () => menu(c),
        }),
      ]))),
      h("div", {
        "data-live-region": "",
        "aria-live": "polite",
        "aria-atomic": "true",
        "class": "sr-only",
      }, said.value),
      h("p", { "role": "status", "data-refused": "", "class": "mt-4 min-h-6 font-body text-text" }, refused.value),
    ]);
  },
});

export const WinPinAndBack: Story = {
  render: () => () => page(
    "Rows travelling",
    h("div", { style: "max-width:1080px;padding-top:12px" }, [
      h(TravellingList),
    ]),
  ),
  async play({ canvasElement, step }) {
    const scope = within(canvasElement);
    const order = () => [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-row]"),
    ].map(el => el.querySelector("[data-name]")?.textContent);
    const li = (game: string) => [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-row]"),
    ].find(el => el.querySelector("[data-name]")?.textContent === game)!;
    const region = () => canvasElement.querySelector("[data-live-region]")!;
    const START_ORDER = [
      "Elden Ring",
      "Super Mario 64",
      "Cuphead",
      "Celeste",
      "Dark Souls III",
      "Hollow Knight",
      "Hades",
      "Tetris Effect",
    ];
    const CELESTE_WON = [
      "Elden Ring",
      "Super Mario 64",
      "Cuphead",
      "Dark Souls III",
      "Celeste",
      "Hollow Knight",
      "Hades",
      "Tetris Effect",
    ];
    const DARK_SOULS_PINNED = [
      "Elden Ring",
      "Dark Souls III",
      "Super Mario 64",
      "Cuphead",
      "Celeste",
      "Hollow Knight",
      "Hades",
      "Tetris Effect",
    ];
    const refused = () => canvasElement.querySelector("[data-refused]")!;
    /** Lets what follows an answer happen: the write's `await`, then the render. */
    const settled = () => new Promise(resolve => setTimeout(resolve, 50));
    await waitFor(() => expect(order()).toEqual(START_ORDER));

    await step("a Won row lands in the Won Group at its stored position, with the focus and the progress", async () => {
      await userEvent.click(scope.getByRole("switch", { name: "Mark Won, Celeste" }));
      // The row reads Won at once; it travels when C01's jelly has squashed.
      const won = scope.getByRole("switch", { name: "Won · undo, Celeste" });
      await waitFor(() => expect(order()).toEqual(CELESTE_WON), { timeout: 4000 });
      await waitFor(() => expect(won).toHaveFocus());
      await waitFor(() => expect(region()).toHaveTextContent("Celeste Won. 4 / 8 won."));
    });

    await step("an un-won row goes back among its old neighbours, the focus with it", async () => {
      await userEvent.click(scope.getByRole("switch", { name: "Won · undo, Celeste" }));
      const open = await scope.findByRole("switch", { name: "Mark Won, Celeste" });
      expect(order()).toEqual(START_ORDER);
      await waitFor(() => expect(open).toHaveFocus());
    });

    await step("against a late answer, a Won row is Won in the Won Group before it, and a second press does nothing", async () => {
      const answer = server.holdNext();
      await userEvent.click(scope.getByRole("switch", { name: "Mark Won, Celeste" }));
      expect(scope.getByRole("switch", { name: "Won · undo, Celeste" })).toBeVisible();
      await waitFor(() => expect(order()).toEqual(CELESTE_WON), { timeout: 4000 });

      await userEvent.click(scope.getByRole("switch", { name: "Won · undo, Celeste" }));
      await settled();
      expect(scope.getByRole("switch", { name: "Won · undo, Celeste" })).toBeVisible();

      answer.resolve();
      await settled();
      expect(scope.getByRole("switch", { name: "Won · undo, Celeste" })).toBeVisible();
      expect(order()).toEqual(CELESTE_WON);
      expect(refused()).toBeEmptyDOMElement();
    });

    await step("against a late answer, an un-won row is Open in its place before it", async () => {
      const answer = server.holdNext();
      await userEvent.click(scope.getByRole("switch", { name: "Won · undo, Celeste" }));
      expect(scope.getByRole("switch", { name: "Mark Won, Celeste" })).toBeVisible();
      await waitFor(() => expect(order()).toEqual(START_ORDER));

      answer.resolve();
      await settled();
      expect(scope.getByRole("switch", { name: "Mark Won, Celeste" })).toBeVisible();
      expect(order()).toEqual(START_ORDER);
    });

    await step("a refused Won goes back: the row is Open again in its place, and it is said once", async () => {
      const answer = server.holdNext();
      await userEvent.click(scope.getByRole("switch", { name: "Mark Won, Celeste" }));
      await waitFor(() => expect(order()).toEqual(CELESTE_WON), { timeout: 4000 });

      answer.reject(new Error("refused"));
      await waitFor(() => expect(order()).toEqual(START_ORDER));
      expect(scope.getByRole("switch", { name: "Mark Won, Celeste" })).toBeVisible();
      expect(refused()).toHaveTextContent(/^That change was not saved\.$/);
    });

    await step("a refused un-win goes back: the row is Won again in the Won Group, its Counter at its Target", async () => {
      // Cuphead has a Counter: Won, it stands at its Target; un-won, one below.
      await userEvent.click(scope.getByRole("switch", { name: "Mark Won, Cuphead" }));
      await waitFor(() => expect(order().indexOf("Cuphead")).toBeGreaterThan(order().indexOf("Dark Souls III")), { timeout: 4000 });
      expect(scope.getByRole("textbox", { name: "Cuphead count" })).toHaveValue("19");
      expect(refused()).toBeEmptyDOMElement();

      const answer = server.holdNext();
      await userEvent.click(scope.getByRole("switch", { name: "Won · undo, Cuphead" }));
      await waitFor(() => expect(order()).toEqual(START_ORDER));
      expect(scope.getByRole("textbox", { name: "Cuphead count" })).toHaveValue("18");

      const saidBefore = region().textContent;
      answer.reject(new Error("refused"));
      await waitFor(() => expect(order().indexOf("Cuphead")).toBeGreaterThan(order().indexOf("Dark Souls III")));
      expect(scope.getByRole("switch", { name: "Won · undo, Cuphead" })).toBeVisible();
      expect(scope.getByRole("textbox", { name: "Cuphead count" })).toHaveValue("19");
      expect(refused()).toHaveTextContent(/^That change was not saved\.$/);
      // The row that is Won again is not announced as a Won: the refusal is what is said.
      await settled();
      expect(region().textContent).toBe(saidBefore);

      // Back to the sample: the un-win is taken, and the count typed back to the fixture's.
      await userEvent.click(scope.getByRole("switch", { name: "Won · undo, Cuphead" }));
      await waitFor(() => expect(order()).toEqual(START_ORDER));
      const count = scope.getByRole("textbox", { name: "Cuphead count" });
      await userEvent.clear(count);
      await userEvent.type(count, "12{Enter}");
      await waitFor(() => expect(scope.getByRole("textbox", { name: "Cuphead count" })).toHaveValue("12"));
      expect(refused()).toBeEmptyDOMElement();
    });

    await step("a pinned row goes to the Pinned Group with its tape; unpinned, it goes back", async () => {
      await userEvent.click(scope.getByRole("button", { name: "More options for Dark Souls III" }));
      await userEvent.click(await scope.findByRole("menuitem", { name: "Pin" }));
      await waitFor(() => expect(order()).toEqual(DARK_SOULS_PINNED));
      expect(li("Dark Souls III").querySelector("[data-tape]")).not.toBeNull();
      await waitFor(() => expect(scope.getByRole("button", { name: "More options for Dark Souls III" })).toHaveFocus());

      await userEvent.click(scope.getByRole("button", { name: "More options for Dark Souls III" }));
      await userEvent.click(await scope.findByRole("menuitem", { name: "Unpin" }));
      await waitFor(() => expect(order()).toEqual(START_ORDER));
      expect(li("Dark Souls III").querySelector("[data-tape]")).toBeNull();
    });

    await step("against a late answer, a pinned row is in the Pinned Group before it, and an unpinned one back in its place", async () => {
      const pinned = server.holdNext();
      await userEvent.click(scope.getByRole("button", { name: "More options for Dark Souls III" }));
      await userEvent.click(await scope.findByRole("menuitem", { name: "Pin" }));
      await waitFor(() => expect(order()).toEqual(DARK_SOULS_PINNED));
      expect(li("Dark Souls III").querySelector("[data-tape]")).not.toBeNull();

      pinned.resolve();
      await settled();
      expect(order()).toEqual(DARK_SOULS_PINNED);

      const unpinned = server.holdNext();
      await userEvent.click(scope.getByRole("button", { name: "More options for Dark Souls III" }));
      await userEvent.click(await scope.findByRole("menuitem", { name: "Unpin" }));
      await waitFor(() => expect(order()).toEqual(START_ORDER));

      unpinned.resolve();
      await settled();
      expect(order()).toEqual(START_ORDER);
      expect(refused()).toBeEmptyDOMElement();
    });

    await step("a refused pin goes back: the row is in its old Group and place, and it is said once", async () => {
      const answer = server.holdNext();
      await userEvent.click(scope.getByRole("button", { name: "More options for Dark Souls III" }));
      await userEvent.click(await scope.findByRole("menuitem", { name: "Pin" }));
      await waitFor(() => expect(order()).toEqual(DARK_SOULS_PINNED));

      answer.reject(new Error("refused"));
      await waitFor(() => expect(order()).toEqual(START_ORDER));
      expect(li("Dark Souls III").querySelector("[data-tape]")).toBeNull();
      expect(refused()).toHaveTextContent(/^That change was not saved\.$/);
    });

    await step("a Counter typed to its Target wins the row, which travels; typed back below it, the row goes home", async () => {
      const count = scope.getByRole("textbox", { name: "Cuphead count" });
      expect(count).toHaveValue("12");
      await userEvent.clear(count);
      await userEvent.type(count, "19{Enter}");
      await waitFor(() => expect(order()).toEqual([
        "Elden Ring",
        "Super Mario 64",
        "Celeste",
        "Dark Souls III",
        "Cuphead",
        "Hollow Knight",
        "Hades",
        "Tetris Effect",
      ]));
      expect(scope.getByRole("switch", { name: "Won · undo, Cuphead" })).toBeVisible();
      await waitFor(() => expect(region()).toHaveTextContent("Cuphead Won. 4 / 8 won."));

      const again = scope.getByRole("textbox", { name: "Cuphead count" });
      await userEvent.clear(again);
      await userEvent.type(again, "12{Enter}");
      await waitFor(() => expect(order()).toEqual(START_ORDER));
      expect(scope.getByRole("textbox", { name: "Cuphead count" })).toHaveValue("12");
      // Every Challenge with a Target shows its Counter, as in the Workspace.
      expect(scope.getAllByRole("textbox", { name: / count$/ })).toHaveLength(3);
    });

    await step("full motion: the Won row arcs to its place, the un-won one slides back", () => withMotion("full", async () => {
      const travels = (el: Element) => animations().filter(a => (a.effect as KeyframeEffect | null)?.target === el
        && (a.effect as KeyframeEffect).getKeyframes().some(k => String(k.transform).includes("translateY")));
      await userEvent.click(scope.getByRole("switch", { name: "Mark Won, Celeste" }));
      // The row reads Won at once and leaves when C01's jelly has squashed: only then is a travel the Won's.
      await waitFor(() => expect(order()).toEqual(CELESTE_WON), { timeout: 4000 });
      await waitFor(() => expect(travels(li("Celeste"))).not.toHaveLength(0));
      await waitFor(() => expect(scope.getByRole("switch", { name: "Won · undo, Celeste" })).toHaveFocus());
      await Promise.all(travels(li("Celeste")).map(a => a.finished.catch(() => undefined)));
      await userEvent.click(scope.getByRole("switch", { name: "Won · undo, Celeste" }));
      await waitFor(() => expect(order()).toEqual(START_ORDER));
      await waitFor(() => expect(travels(li("Celeste"))).not.toHaveLength(0));
      await Promise.all(travels(li("Celeste")).map(a => a.finished.catch(() => undefined)));
    }));

    await step("full motion: the + that reaches the Target plays C01 as Mark Won does, a + past it plays none", () => withMotion("full", async () => {
      // C01's Face pop, which nothing else plays on a row: the Face grows to 1.3 and back.
      const facePops = () => animations().filter(a => (a.effect as KeyframeEffect | null)?.target === li("Cuphead").querySelector("[data-face]")
        && (a.effect as KeyframeEffect).getKeyframes().some(k => String(k.transform) === "scale(1.3)"));
      // What plays on the row and ends: its loops never finish.
      const settle = () => Promise.all(animations().filter((a) => {
        const effect = a.effect as KeyframeEffect | null;
        return effect?.target instanceof Element && li("Cuphead").contains(effect.target) && !isLoop(a);
      }).map(a => a.finished.catch(() => undefined)));
      const count = scope.getByRole("textbox", { name: "Cuphead count" });
      await userEvent.clear(count);
      await userEvent.type(count, "18{Enter}");
      expect(facePops()).toHaveLength(0);

      await userEvent.click(scope.getByRole("button", { name: "Increase Cuphead" }));
      // The row reads Won at once and stays in its Group while C01 plays, then travels (R17).
      expect(scope.getByRole("switch", { name: "Won · undo, Cuphead" })).toBeVisible();
      expect(facePops()).toHaveLength(1);
      expect(order()).toEqual(START_ORDER);
      await waitFor(() => expect(order()).not.toEqual(START_ORDER), { timeout: 4000 });
      await settle();

      // Past the Target the Challenge stays Won: the step rolls the count and pops the sticker, and plays no C01.
      await userEvent.click(scope.getByRole("button", { name: "Increase Cuphead" }));
      await waitFor(() => expect(scope.getByRole("textbox", { name: "Cuphead count" })).toHaveValue("20"));
      expect(facePops()).toHaveLength(0);

      const back = scope.getByRole("textbox", { name: "Cuphead count" });
      await userEvent.clear(back);
      await userEvent.type(back, "12{Enter}");
      await waitFor(() => expect(order()).toEqual(START_ORDER));
      await settle();
    }));

    expect(order()).toEqual(START_ORDER);
    // On the heading: the middle of the body can be a row's edge, which its hover lifts away and back (`pointerOnHeading`).
    await pointerOnHeading(canvasElement);
    stillLoops(canvasElement);
    await finish(canvasElement);
  },
};
