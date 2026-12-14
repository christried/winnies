import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import SharedView from "../../app/components/shared/shared-view.vue";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { SHARED_SAMPLE } from "../support/shared-fixtures";
import { sharedPage } from "../support/shared-frame";
import { SHARE_URL } from "../support/shell-fixtures";
import { t } from "../support/words";

// The Shared View's header (#498): one row at every width, on a Winnie with Challenges, so with Play this myself!. Below
// `lg` (#549; a phone's `sm` before) Play this myself! is an icon button whose name is its tooltip, and Copy link and View
// only show their icons alone. On a phone (17b-phone, #672) the row is 70px, "View only" keeps its word, and Copy link,
// the theme control and Play this myself! follow at 44px. The header's and the summary's shadows end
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

const playLabel = () => t("shared.copyDialog.play.title");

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

/**
 * The story's viewport: a screen of a width, 844 px high.
 * @param name the viewport's name in the toolbar
 * @param width its width, in pixels
 * @returns the story's parameters
 */
function viewport(name: string, width: number) {
  const key = name.toLowerCase();
  return {
    viewport: {
      options: {
        [key]: {
          name,
          styles: { width: `${width}px`, height: "844px" },
        },
      },
      defaultViewport: key,
    },
  };
}

const phone = viewport("Phone", 390);

/**
 * Checks that the header is one row: every control lies inside it, centred on one line, side by side without overlap.
 * @param header the header
 * @param height its height: 76px, and 70px on a phone (17b-phone, #672)
 */
function expectOneRow(header: HTMLElement, height = 76) {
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
  expect(outer.height, "the header's one row").toBe(height);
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
    const play = within(header).getByRole("button", {
      name: playLabel(),
    });
    expect(play).toHaveTextContent(playLabel());
    await userEvent.click(play);
    expect((args as { onPlay: ReturnType<typeof fn> }).onPlay).toHaveBeenCalledOnce();
    expectShadowsClear(canvasElement);
    await finish(canvasElement);
  },
};

/**
 * Checks that the header fits the screen on one row, with Play this myself!, Copy link and View only in their icon forms:
 * below `lg` their words do not fit beside the wordmark and the cog, German's least of all (#549).
 * @param canvasElement the story's canvas
 * @param width the screen's width
 */
function expectIconFormsFit(canvasElement: HTMLElement, width: number) {
  const root = document.documentElement;
  expect(root.clientWidth).toBe(width);
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(width);
  const header = within(canvasElement).getByRole("banner");
  expect(header.getBoundingClientRect().right, "the header ends right of the screen").toBeLessThanOrEqual(width);
  expectOneRow(header);
  const play = within(header).getByRole("button", {
    name: playLabel(),
  });
  expect(play.textContent?.trim()).not.toContain(playLabel());
  for (const words of [
    t("shared.copyLink.copy"),
    t("shared.header.viewOnly"),
  ]) {
    const label = within(header).getByText(words);
    expect(label.getBoundingClientRect().width, `"${words}" shows only to a screen reader`).toBeLessThanOrEqual(1);
  }
}

/** A tablet's 640 px, the narrowest width above a phone's: the header's icon forms, on one row (#549). */
export const Tablet: Story = {
  parameters: viewport("Tablet", 640),
  render: (args: unknown) => playableView(args),
  async play({ canvasElement }) {
    await parkPointer();
    expectIconFormsFit(canvasElement, 640);
    await finish(canvasElement);
  },
};

/** At `lg` and wider the header has the words again, and they fit on one row, German's too (#549). */
export const Laptop: Story = {
  parameters: viewport("Laptop", 1024),
  render: (args: unknown) => playableView(args),
  async play({ canvasElement }) {
    await parkPointer();
    const root = document.documentElement;
    expect(root.clientWidth).toBe(1024);
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(1024);
    const header = within(canvasElement).getByRole("banner");
    expectOneRow(header);
    expect(within(header).getByRole("button", {
      name: playLabel(),
    })).toHaveTextContent(playLabel());
    for (const words of [
      t("shared.copyLink.copy"),
      t("shared.header.viewOnly"),
    ])
      expect(within(header).getByText(words).getBoundingClientRect().width, `"${words}" shows`).toBeGreaterThan(1);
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
    expectOneRow(header, 70);
    // 17b-phone (D50): "View only" keeps its word, and Copy link, the theme control and Play this myself! follow at 44px
    expect(within(header).getByText(t("shared.header.viewOnly")).getBoundingClientRect().width, "the word shows").toBeGreaterThan(1);
    const buttons = within(header).getAllByRole("button").filter(button => button.checkVisibility());
    expect(buttons.map(button => button.getAttribute("aria-label") ?? button.textContent.trim())).toEqual([
      t("shared.copyLink.copy"),
      t("settings.name"),
      playLabel(),
    ]);
    for (const button of buttons)
      expect(button.getBoundingClientRect().height).toBe(44);

    // An icon button: no visible label, its name in its tooltip
    const play = buttons.at(-1)!;
    expect(play).toHaveAttribute("aria-haspopup", "dialog");
    expect(play.textContent?.trim()).not.toContain(playLabel());
    const tooltip = play.nextElementSibling as HTMLElement;
    expect(tooltip).toHaveAttribute("role", "tooltip");
    expect(tooltip.textContent?.trim()).toBe(playLabel());
    await userEvent.hover(play);
    await waitFor(() => expect(tooltip.matches(":popover-open")).toBe(true), { timeout: 2000 });
    await userEvent.unhover(play);
    await userEvent.click(play);
    expect((args as { onPlay: ReturnType<typeof fn> }).onPlay).toHaveBeenCalledOnce();
    expectShadowsClear(canvasElement);
    await finish(canvasElement);
  },
};

// The cog shows the Look of the Preference it is handed, not the Look in force (spec #653, `SettingsController`): here a
// Kawaii page with Minimal chosen, as a page that holds its own Look would be.
export const CogShowsPreferencesLook: Story = {
  globals: { look: "kawaii" },
  name: "The cog shows the Preference's Look",
  render: () => () => sharedPage(() => [
    h(SharedView, {
      winnie: SHARED_SAMPLE,
      shareUrl: SHARE_URL,
      themePreference: "system",
      systemTheme: "light",
      reduceMotion: false,
      deviceReducesMotion: false,
      language: "en",
      look: "minimal",
    }),
  ]),
  async play({ canvasElement }) {
    expect(document.documentElement).not.toHaveAttribute("data-look");
    await userEvent.click(within(canvasElement).getByRole("button", {
      name: t("settings.name"),
    }));
    const group = await within(canvasElement).findByRole("group", {
      name: t("settings.name"),
    });
    const looks = within(group).getByRole("radiogroup", {
      name: t("settings.look.label"),
    });
    expect(within(looks).getByRole("radio", {
      name: t("settings.look.minimal"),
    })).toHaveAttribute("aria-checked", "true");
    expect(within(looks).getByRole("radio", {
      name: t("settings.look.kawaii"),
    })).toHaveAttribute("aria-checked", "false");
    await userEvent.keyboard("{Escape}");
  },
};
