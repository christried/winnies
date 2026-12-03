import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FixtureChallenge } from "../support/run-fixtures";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { computed, defineComponent, h, nextTick, ref } from "vue";
import ChallengeOverflowMenu from "../../app/components/challenge/challenge-overflow-menu.vue";
import ChallengeRow from "../../app/components/challenge/challenge-row.vue";
import { useRowTravel } from "../../app/composables/use-row-travel";
import { playWon } from "../../app/utils/win-motion";
import { countedChallenge } from "../../shared/utils/counter";
import { sortChallenges } from "../../shared/utils/sort-challenge";
import { finish } from "../support/component-checks";
import { animations, stillLoops, withMotion } from "../support/motion-play";
import { useMotionStory, withMotionSurface } from "../support/motion-surface";
import { SAMPLE_CHALLENGES } from "../support/run-fixtures";
import { pointerOnHeading, rowCounter } from "../support/run-rows";
import { page } from "../support/ui-kit";

// A row travels when its Group changes (#420): a Won sinks to the Won Group, an un-win takes it back among its old
// neighbours, a pin lifts it to the Pinned Group and an unpin takes it back. The list is the app's: `ChallengeRow` in a
// list that travels with `useRowTravel`, the Win toggle playing C01 (`playWon`) before the row moves, and a polite live
// region as the Workspace's (`live-region.vue`) draws it. The story holds the Challenges in place of the store and the
// server: it takes only Pin and Unpin of the app's Challenge menu, and applies the app's count rule (`countedChallenge`)
// to the rows' Counters, so a Counter that reaches its Target wins the row. The place inside a Group is the stored
// position, as the list sorts it.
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

const TravellingList = defineComponent({
  name: "TravellingList",
  setup() {
    const { m } = useMotionStory();
    const challenges = ref<FixtureChallenge[]>(START.map(c => ({ ...c })));
    const sorted = computed(() => sortChallenges(challenges.value));
    const list = ref<HTMLElement | null>(null);
    const handles = new Map<string, RowHandle>();
    const said = ref("");

    const rowEls = (): [string, HTMLElement][] => [
      ...(list.value?.querySelectorAll<HTMLElement>("[data-row]") ?? []),
    ].map(el => [el.dataset.row!, el]);
    useRowTravel({
      list: () => sorted.value,
      rows: rowEls,
      announce: (sentence) => {
        said.value = sentence;
      },
    });

    const update = (id: string, fields: Partial<FixtureChallenge>) => {
      challenges.value = challenges.value.map(c => c.id === id
        ? {
            ...c,
            ...fields,
          }
        : c);
    };

    // A second press while a Won plays is ignored, as the store does.
    const pending = new Set<string>();
    async function win(c: FixtureChallenge, next: boolean) {
      if (pending.has(c.id))
        return;
      pending.add(c.id);
      try {
        const row = handles.get(c.id);
        if (next)
          await playWon(m, row?.mid ?? null, row?.faceEl ?? null);
        update(c.id, {
          status: next
            ? "won"
            : c.accumulatedSeconds > 0
              ? "active"
              : "todo",
        });
        await nextTick();
      }
      finally {
        pending.delete(c.id);
      }
    }

    // The app's Challenge menu; the story takes only its Pin and Unpin.
    const menu = (c: FixtureChallenge) => h(ChallengeOverflowMenu, {
      challenge: c,
      onPin: (pinned: boolean) => update(c.id, { pinned }),
    });

    return () => h("div", null, [
      h("ul", {
        ref: list,
        class: "flex flex-col gap-(--row-gap)",
      }, sorted.value.map(c => h("li", { "key": c.id, "data-row": c.id }, [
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
          counter: rowCounter(c, (id, count) => update(id, countedChallenge(c, count))),
          menu: () => menu(c),
        }),
      ]))),
      h("div", {
        "data-live-region": "",
        "aria-live": "polite",
        "aria-atomic": "true",
        "class": "sr-only",
      }, said.value),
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
    await waitFor(() => expect(order()).toEqual(START_ORDER));

    await step("a Won row lands in the Won Group at its stored position, with the focus and the progress", async () => {
      await userEvent.click(scope.getByRole("switch", { name: "Mark Won, Celeste" }));
      const won = await scope.findByRole("switch", { name: "Won · undo, Celeste" }, { timeout: 4000 });
      expect(order()).toEqual([
        "Elden Ring",
        "Super Mario 64",
        "Cuphead",
        "Dark Souls III",
        "Celeste",
        "Hollow Knight",
        "Hades",
        "Tetris Effect",
      ]);
      await waitFor(() => expect(won).toHaveFocus());
      await waitFor(() => expect(region()).toHaveTextContent("Celeste Won. 4 / 8 won."));
    });

    await step("an un-won row goes back among its old neighbours, the focus with it", async () => {
      await userEvent.click(scope.getByRole("switch", { name: "Won · undo, Celeste" }));
      const open = await scope.findByRole("switch", { name: "Mark Won, Celeste" });
      expect(order()).toEqual(START_ORDER);
      await waitFor(() => expect(open).toHaveFocus());
    });

    await step("a pinned row goes to the Pinned Group with its tape; unpinned, it goes back", async () => {
      await userEvent.click(scope.getByRole("button", { name: "More options for Dark Souls III" }));
      await userEvent.click(await scope.findByRole("menuitem", { name: "Pin" }));
      await waitFor(() => expect(order()).toEqual([
        "Elden Ring",
        "Dark Souls III",
        "Super Mario 64",
        "Cuphead",
        "Celeste",
        "Hollow Knight",
        "Hades",
        "Tetris Effect",
      ]));
      expect(li("Dark Souls III").querySelector("[data-tape]")).not.toBeNull();
      await waitFor(() => expect(scope.getByRole("button", { name: "More options for Dark Souls III" })).toHaveFocus());

      await userEvent.click(scope.getByRole("button", { name: "More options for Dark Souls III" }));
      await userEvent.click(await scope.findByRole("menuitem", { name: "Unpin" }));
      await waitFor(() => expect(order()).toEqual(START_ORDER));
      expect(li("Dark Souls III").querySelector("[data-tape]")).toBeNull();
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
      await waitFor(() => expect(travels(li("Celeste"))).not.toHaveLength(0), { timeout: 4000 });
      await waitFor(() => expect(scope.getByRole("switch", { name: "Won · undo, Celeste" })).toHaveFocus());
      await Promise.all(travels(li("Celeste")).map(a => a.finished.catch(() => undefined)));
      await userEvent.click(scope.getByRole("switch", { name: "Won · undo, Celeste" }));
      await waitFor(() => expect(order()).toEqual(START_ORDER));
      await waitFor(() => expect(travels(li("Celeste"))).not.toHaveLength(0));
      await Promise.all(travels(li("Celeste")).map(a => a.finished.catch(() => undefined)));
    }));

    expect(order()).toEqual(START_ORDER);
    // On the heading: the middle of the body can be a row's edge, which its hover lifts away and back (`pointerOnHeading`).
    await pointerOnHeading(canvasElement);
    stillLoops(canvasElement);
    await finish(canvasElement);
  },
};
