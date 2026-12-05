import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import SharedView from "../../app/components/shared/shared-view.vue";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { SHARED_SAMPLE } from "../support/shared-fixtures";
import { sharedPage } from "../support/shared-frame";
import { SHARE_URL } from "../support/shell-fixtures";

// The Shared View's header (#498): one row at every width, on a Winnie with Challenges, so with Play this myself!. On a
// phone Play this myself! is an icon button whose name is its tooltip. The header's and the summary's shadows end
// above what follows them: the summary, and the "Challenges" heading.

const meta = {
  title: "Shared/Header",
  tags: ["frame:broadcast"],
  globals: { dialect: "broadcast" },
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
  args: {
    onPlay: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const PLAY = "Play this myself!";

/** The Shared View of a Winnie with Challenges, which offers Play this myself!. */
function playableView(args: unknown) {
  return () => sharedPage(() => [
    h(SharedView, {
      winnie: SHARED_SAMPLE,
      shareUrl: SHARE_URL,
      themePreference: "system",
      systemTheme: "light",
      reduceMotion: false,
      deviceReducesMotion: false,
      language: "en",
      playable: true,
      onPlay: (args as { onPlay: () => void }).onPlay,
    }),
  ]);
}

const phone = {
  viewport: {
    options: {
      phone: {
        name: "Phone",
        styles: { width: "390px", height: "844px" },
      },
    },
    defaultViewport: "phone",
  },
};

/**
 * Checks that the header is one row: every control lies inside it, centred on one line, side by side without overlap.
 * @param header the header
 */
function expectOneRow(header: HTMLElement) {
  const outer = header.getBoundingClientRect();
  const parts = [...header.children]
    .map(child => child.getBoundingClientRect())
    .filter(box => box.width > 0 && box.height > 0)
    .sort((a, b) => a.left - b.left);
  expect(parts.length, "the wordmark, View only, Play this myself!, Copy link and the theme control").toBeGreaterThanOrEqual(5);
  const middle = outer.top + outer.height / 2;
  for (const [index, box] of parts.entries()) {
    expect(Math.abs(box.top + box.height / 2 - middle), "on the header's one line").toBeLessThan(2);
    expect(box.left, "inside the header").toBeGreaterThanOrEqual(outer.left);
    expect(box.right, "inside the header").toBeLessThanOrEqual(outer.right);
    const next = parts[index + 1];
    if (next)
      expect(box.right, "overlaps the next control").toBeLessThanOrEqual(next.left);
  }
  expect(outer.height, "the header's one row").toBe(76);
}

/**
 * How far below its box an element's outer shadows reach: the largest offset plus blur minus spread.
 * @param element the element
 * @returns the reach, in pixels
 */
function shadowReach(element: HTMLElement) {
  const shadows = getComputedStyle(element).boxShadow.matchAll(/(-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px(?! ?inset)/g);
  return Math.max(0, ...[...shadows].map(([, , y, blur, spread]) => Number(y) + Number(blur) + Number(spread)));
}

/**
 * Checks that a part's shadow ends before what follows it begins.
 * @param part the part that casts the shadow
 * @param below what follows it
 * @param what what the shadow must not reach
 */
function expectShadowAbove(part: HTMLElement, below: HTMLElement, what: string) {
  const gap = below.getBoundingClientRect().top - part.getBoundingClientRect().bottom;
  expect(shadowReach(part), `the shadow reaches ${what}`).toBeLessThanOrEqual(gap);
}

/**
 * The shadows of the header and of the summary end above the summary and the "Challenges" heading.
 * @param canvasElement the story's canvas
 */
function expectShadowsClear(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const header = canvas.getByRole("banner");
  const summary = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
  expectShadowAbove(header, summary, "the summary");
  expectShadowAbove(summary, canvas.getByRole("heading", { level: 2, name: "Challenges" }), "the Challenges heading");
}

export const Desktop: Story = {
  render: (args: unknown) => playableView(args),
  async play({ canvasElement, args }) {
    await parkPointer();
    const header = within(canvasElement).getByRole("banner");
    expectOneRow(header);
    const play = within(header).getByRole("button", { name: PLAY });
    expect(play).toHaveTextContent(PLAY);
    await userEvent.click(play);
    expect((args as { onPlay: ReturnType<typeof fn> }).onPlay).toHaveBeenCalledOnce();
    expectShadowsClear(canvasElement);
    await finish(canvasElement);
  },
};

export const Phone: Story = {
  parameters: phone,
  render: (args: unknown) => playableView(args),
  async play({ canvasElement, args }) {
    await parkPointer();
    const root = document.documentElement;
    expect(root.clientWidth).toBe(390);
    const header = within(canvasElement).getByRole("banner");
    expect(header.getBoundingClientRect().right, "the header ends right of the screen").toBeLessThanOrEqual(root.clientWidth);
    expectOneRow(header);

    // An icon button: no visible label, its name in its tooltip
    const play = within(header).getByRole("button", { name: PLAY });
    expect(play).toHaveAttribute("aria-haspopup", "dialog");
    expect(play.textContent?.trim()).not.toContain(PLAY);
    const tooltip = play.nextElementSibling as HTMLElement;
    expect(tooltip).toHaveAttribute("role", "tooltip");
    expect(tooltip.textContent?.trim()).toBe(PLAY);
    await userEvent.hover(play);
    await waitFor(() => expect(tooltip.matches(":popover-open")).toBe(true), { timeout: 2000 });
    await userEvent.unhover(play);
    await userEvent.click(play);
    expect((args as { onPlay: ReturnType<typeof fn> }).onPlay).toHaveBeenCalledOnce();
    expectShadowsClear(canvasElement);
    await finish(canvasElement);
  },
};
