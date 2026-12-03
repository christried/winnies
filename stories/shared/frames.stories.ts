import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FreshnessLook } from "../../app/utils/freshness-line";
import type { SharedWinnie } from "../../app/utils/shared-view";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h, shallowRef } from "vue";
import SharedFreshnessLine from "../../app/components/shared/shared-freshness-line.vue";
import SharedReconnectBanner from "../../app/components/shared/shared-reconnect-banner.vue";
import SharedView from "../../app/components/shared/shared-view.vue";
import { freshnessLine } from "../../app/utils/freshness-line";
import { reconnectBanner } from "../../app/utils/reconnect-banner";
import { expectPopoverClosed, finish, parkPointer, settled } from "../support/component-checks";
import { frames, withMotion } from "../support/motion-play";
import { FAKE_START, withMotionSurface } from "../support/motion-surface";
import { moodOf, rowOf } from "../support/run-rows";
import { changed, SHARED_SAMPLE } from "../support/shared-fixtures";
import { sharedPage } from "../support/shared-frame";
import { OWNER } from "../support/shell-fixtures";
import { holdStill } from "../support/winniebert-picture";

// The Shared View's frames (spec #432; `17b-mid-run-updated-just-now-*.jpg`): the page as `layouts/shared.vue` and
// `pages/shared/[slug]/index.vue` lay it out, from the fixtures, with the freshness line under the list (#437). The
// frames are drawn without their Copy link, which has a ticket of its own (#442). The clock stands still at the
// fixtures' start, so the Total Timer reads 14:32:07 and Elden Ring's Challenge Timer 3:12:44.

const meta = {
  title: "Shared/Frames",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
  args: {
    onTheme: fn(),
    onMotion: fn(),
    onRetry: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Spy = ReturnType<typeof fn>;
interface Spied { onTheme: Spy; onMotion: Spy; onRetry: Spy }
const spied = (args: unknown) => args as Spied;

const JUST_NOW = freshnessLine(0, "live");

/**
 * The Shared View of a Winnie, on the layout's page.
 * @param winnie the snapshot's Winnie, or where to read it as a play changes it
 * @param freshness what the freshness line shows
 * @returns the render function
 */
function sharedFrame(winnie: SharedWinnie | (() => SharedWinnie), freshness: FreshnessLook = JUST_NOW) {
  return (args: unknown) => () => sharedPage(() => [
    h(SharedView, {
      winnie: typeof winnie === "function"
        ? winnie()
        : winnie,
      themePreference: "system",
      systemTheme: "light",
      reduceMotion: false,
      deviceReducesMotion: false,
      onTheme: spied(args).onTheme,
      onMotion: spied(args).onMotion,
    }, {
      footer: () => h(SharedFreshnessLine, { look: freshness }),
    }),
  ]);
}

export const Frame17bMidRun: Story = {
  name: "17b Mid-run",
  render: sharedFrame(SHARED_SAMPLE),
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);

    await step("the header says View only, with the theme control and no Workspace control", () => {
      expect(canvas.getByText("View only")).toBeVisible();
      expect(canvas.getByRole("button", { name: "Theme: Match system" })).toBeVisible();
      // The theme button is the page's only button.
      expect(canvas.getAllByRole("button")).toHaveLength(1);
      expect(canvas.queryAllByRole("switch")).toHaveLength(0);
    });

    await step("the summary and the heading's count", () => {
      const hero = within(canvasElement.querySelector<HTMLElement>("[data-hero]")!);
      expect(hero.getByRole("heading", { level: 1, name: "Kitty vs. the world" })).toBeVisible();
      expect(hero.getByText("created 03.10.26")).toBeVisible();
      expect(hero.getByText("3 / 8 won · 38%")).toBeVisible();
      expect(hero.getByText("Running", { exact: true })).toBeVisible();
      expect(canvas.getByRole("heading", { level: 2, name: "Challenges" })).toBeVisible();
      expect(canvas.getByText("8 Challenges")).toBeVisible();
      expect(canvasElement.textContent).not.toContain(OWNER.name);
      expect(canvasElement.querySelector("[data-winniebert]")).toBeNull();
    });

    await step("the freshness line reads Updated just now", () => {
      const line = canvasElement.querySelector<HTMLElement>("[data-freshness]")!;
      expect(line).toHaveAttribute("data-tone", "fresh");
      expect(within(line).getByText("Updated just now")).toBeVisible();
    });

    await step("a row per Challenge in the Workspace's order, each with its Face", async () => {
      await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));
      const games = canvas.getAllByRole("listitem").map(li => li.querySelector("[data-name]")?.textContent);
      expect(games).toEqual(SHARED_SAMPLE.challenges.map(c => c.game));
      for (const c of SHARED_SAMPLE.challenges)
        expect(moodOf(rowOf(canvasElement, c.game)), c.game).toBeTruthy();
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

// Frame 17d: no answer for 47 s. The line is Butter with a clock; the timers keep counting from the last snapshot.
export const Frame17dStale: Story = {
  name: "17d Updated 47s ago",
  render: sharedFrame(SHARED_SAMPLE, freshnessLine(47_000, "live")),
  async play({ canvasElement }) {
    const line = canvasElement.querySelector<HTMLElement>("[data-freshness]")!;
    expect(line).toHaveAttribute("data-tone", "stale");
    expect(within(line).getByText("Updated 47s ago")).toBeVisible();
    expect(within(line).getByText("Waiting for the next update. Timers keep counting.")).toBeVisible();
    // A screen reader never hears the seconds or the stale state.
    expect(line.closest("[aria-live], [role=status]")).toBeNull();
    expect(line.querySelector("[aria-live], [role=status]")).toBeNull();
    await waitFor(() => expect(within(canvasElement).getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

// The theme popover in the header is R3a's (#397): a pick is reported at the end of the wipe, the Reduce motion switch
// at once. It ends closed, so its picture would be frame 17b's: it is not shot (`.storybook/visual-variants.ts`).
export const ThemePopover: Story = {
  render: sharedFrame(SHARED_SAMPLE),
  async play({ canvasElement, args }) {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", { name: "Theme: Match system" });
    await userEvent.click(trigger);
    const popover = await canvas.findByRole("group", { name: "Theme" });
    await settled();
    await userEvent.click(within(popover).getByRole("radio", { name: "Dark" }));
    await waitFor(() => expect(spied(args).onTheme).toHaveBeenLastCalledWith("dark"), { timeout: 3000 });
    await userEvent.click(within(popover).getByRole("switch", { name: "Reduce motion" }));
    expect(spied(args).onMotion).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard("{Escape}");
    await expectPopoverClosed(trigger, () => canvasElement.querySelector("[role=group][aria-label=Theme]"));
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

/** Frame 17c's snapshot: the sample, and then the next one. */
const update = shallowRef<SharedWinnie>(SHARED_SAMPLE);

// Frame 17c (`17c-new-data-arrives-*.jpg`, B01, #438): a poll brings Super Mario 64's Counter step, and its row gets the
// gold ring and the chip "87 → 88". The picture is B01's reduced end state, as the handoff's screenshots are: the ring
// and the chip stay until the next change.
export const Frame17cNewDataArrives: Story = {
  name: "17c New data arrives",
  render: (args) => {
    update.value = SHARED_SAMPLE;
    return sharedFrame(() => update.value)(args);
  },
  async play({ canvasElement, step }) {
    await step("the Counter step rings its row with the old and new count, and only its row", async () => {
      await withMotion("reduce", async () => {
        update.value = changed(SHARED_SAMPLE, "Super Mario 64", { count: 88 });
        await frames();
        const row = rowOf(canvasElement, "Super Mario 64");
        await waitFor(() => expect(row.querySelector("[data-chip]")?.textContent.trim()).toBe("87 → 88"));
        expect(row.querySelector("[data-count]")?.textContent).toBe("88");
        expect(canvasElement.querySelectorAll("[data-highlight]")).toHaveLength(1);
      });
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

// Frame 17e (`17e-reconnecting-*.jpg`, B02, #441): the poll has failed twice in a row, 12 s after the last good answer.
// The banner over the header says so with Retry now, the content is desaturated, the freshness line spins, and the
// timers keep counting from the last snapshot.
export const Frame17eReconnecting: Story = {
  name: "17e Reconnecting",
  parameters: {
    // B02 desaturates the summary and the list on purpose, to saturate(.55) and opacity .85, so old data is not taken
    // for live data: their muted text falls under the contrast minimum while Reconnecting. axe checks contrast
    // everywhere else on the page: the banner, the header and the freshness line.
    a11y: {
      config: {
        rules: [
          { id: "color-contrast", selector: "*:not(main, main *)" },
        ],
      },
    },
  },
  render: args => () => sharedPage(() => [
    h(SharedView, {
      winnie: SHARED_SAMPLE,
      themePreference: "system",
      systemTheme: "light",
      reduceMotion: false,
      deviceReducesMotion: false,
      muted: true,
      onTheme: spied(args).onTheme,
      onMotion: spied(args).onMotion,
    }, {
      banner: () => h(SharedReconnectBanner, {
        look: reconnectBanner("reconnecting", FAKE_START - 12_000, FAKE_START),
        onRetry: spied(args).onRetry,
      }),
      footer: () => h(SharedFreshnessLine, {
        look: freshnessLine(12_000, "reconnecting"),
      }),
    }),
  ]),
  async play({ canvasElement, args, step }) {
    const canvas = within(canvasElement);
    const banner = canvasElement.querySelector<HTMLElement>("[data-reconnect-banner]")!;

    await step("the banner says Reconnecting with the last update, and Retry now asks for a poll", async () => {
      expect(within(banner).getByText("Reconnecting…")).toBeVisible();
      expect(within(banner).getByText("Last update 0:12 ago")).toBeVisible();
      await userEvent.click(within(banner).getByRole("button", { name: "Retry now" }));
      expect(spied(args).onRetry).toHaveBeenCalledTimes(1);
      // The page's one live region says Reconnecting once: the banner, whose line counts every second, is none.
      expect(banner.closest("[aria-live], [role=status]")).toBeNull();
    });

    await step("the content is desaturated and the freshness line reads Reconnecting", async () => {
      const content = canvas.getByRole("main");
      await waitFor(() => expect(getComputedStyle(content).filter).toBe("saturate(0.55)"));
      const line = canvasElement.querySelector<HTMLElement>("[data-freshness]")!;
      expect(line).toHaveAttribute("data-tone", "reconnecting");
      expect(within(line).getByText("Reconnecting…")).toBeVisible();
    });

    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SHARED_SAMPLE.challenges.length));
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};
