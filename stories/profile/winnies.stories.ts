import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { ProfileWinnie } from "../../app/utils/profile-winnies";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import ProfileWinnies from "../../app/components/profile/profile-winnies.vue";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { inLanguage, t } from "../support/words";

// The Profile's Winnies at a glance (#612, spec #602 stories 49 to 53), as the page hands them what `/api/winnies`
// answered: each Winnie with its name, its Winnie state, "N / M won" with its bar, its Total Timer and its two dates,
// Last played first. The hand-off has no Profile: it is built from the kit in the Workspace's look
// (`docs/design-deviations.md`). Every name here is made up.

/** The clock's first reading: noon, so every date below is the same day in any time zone a runner has. */
const NOW = Date.UTC(2026, 0, 10, 12, 0, 0);

const meta = {
  title: "Profile/Winnies",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  parameters: {
    motion: { start: NOW },
  },
  args: {
    onCreate: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * One Winnie as the Owner's list sends it.
 *
 * @param n its number, which makes its id
 * @param fields what sets it apart
 * @returns the Winnie
 */
function listed(n: number, fields: Partial<ProfileWinnie>): ProfileWinnie {
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    name: `Winnie ${n}`,
    createdAt: "2025-12-01T12:00:00.000Z",
    lastPlayedAt: null,
    totalAccumulatedSeconds: 0,
    totalRunningSince: null,
    wonCount: 0,
    challengeCount: 0,
    ...fields,
  };
}

// One Winnie in each Winnie state, in the list's order of creation (newest first), not the Profile's.
const NOT_STARTED = listed(1, { name: "Every boss, no hits", createdAt: "2026-01-08T12:00:00.000Z", challengeCount: 4 });
const PAUSED = listed(2, {
  name: "Soulslike marathon",
  createdAt: "2025-12-14T12:00:00.000Z",
  lastPlayedAt: "2025-12-20T12:00:00.000Z",
  totalAccumulatedSeconds: 3 * 3600 + 25 * 60 + 7,
  wonCount: 3,
  challengeCount: 8,
});
const RUNNING = listed(3, {
  name: "Kitty vs. the world",
  createdAt: "2025-12-01T12:00:00.000Z",
  lastPlayedAt: "2026-01-10T11:00:00.000Z",
  totalAccumulatedSeconds: 600,
  totalRunningSince: "2026-01-10T11:00:00.000Z",
  wonCount: 5,
  challengeCount: 7,
});
const COMPLETE = listed(4, {
  name: "Cozy Sunday",
  createdAt: "2025-11-16T12:00:00.000Z",
  lastPlayedAt: "2026-01-02T12:00:00.000Z",
  totalAccumulatedSeconds: 5400,
  wonCount: 2,
  challengeCount: 2,
});
const EMPTY_WINNIE = listed(5, { name: "Untitled", createdAt: "2025-10-01T12:00:00.000Z" });

const EVERY_STATE = [
  NOT_STARTED,
  PAUSED,
  RUNNING,
  COMPLETE,
  EMPTY_WINNIE,
];

// The longest name a Winnie can have (30 characters), once with blanks and once as one word; in the Profile's order.
const LONG = [
  { ...RUNNING, name: "Celeste golden strawberry hunt" },
  { ...COMPLETE, name: "Supercalifragilisticexpialidoc" },
  {
    ...PAUSED,
    name: "W".repeat(30),
  },
];

/** The phone floor (#404): 390px wide. */
const PHONE = {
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
 * The part as the Profile shows it: in the page's `main`, under its heading.
 *
 * @param winnies what `/api/winnies` answered
 * @param args the story's spies
 * @returns the page
 */
function page(winnies: ProfileWinnie[], args: Record<string, unknown>) {
  return h("main", { style: "box-sizing:border-box;width:100%;max-width:1080px;padding:16px" }, [
    h("h1", { class: "sr-only" }, t("profile.heading")),
    h(ProfileWinnies, { winnies, ...args }),
  ]);
}

function cardsOf(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-profile-winnie]"),
  ];
}
const nameOf = (card: HTMLElement) => within(card).getByRole("link").textContent?.trim();
const digitsOf = (card: HTMLElement) => card.querySelector("[data-digits]")?.textContent;

/**
 * Expects the page not to scroll sideways and every card inside the part.
 *
 * @param canvasElement the story's canvas
 */
async function expectInside(canvasElement: HTMLElement) {
  await document.fonts.ready;
  const root = document.documentElement;
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
  const part = canvasElement.querySelector<HTMLElement>("[data-profile-part]")!.getBoundingClientRect();
  for (const card of cardsOf(canvasElement)) {
    const box = card.getBoundingClientRect();
    expect(box.left, `${nameOf(card)} starts inside`).toBeGreaterThanOrEqual(part.left);
    expect(box.right, `${nameOf(card)} ends inside`).toBeLessThanOrEqual(part.right);
    expect(card.scrollWidth, `${nameOf(card)} is cut`).toBeLessThanOrEqual(card.clientWidth);
  }
}

export const EveryState: Story = {
  render: args => () => page(EVERY_STATE, args),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 2,
      name: t("profile.winnies.heading"),
    })).toBeVisible();

    // Last played first, a Running Winnie first of all; then the never-played ones, newest created first.
    const cards = cardsOf(canvasElement);
    expect(cards.map(nameOf)).toEqual([
      RUNNING.name,
      COMPLETE.name,
      PAUSED.name,
      NOT_STARTED.name,
      EMPTY_WINNIE.name,
    ]);
    expect(cards.map(card => card.dataset.state)).toEqual([
      "running",
      "complete",
      "paused",
      "not-started",
      "not-started",
    ]);

    // Each with its state's word, "N / M won" with its bar, its Total Timer and its two dates.
    const [running, complete, paused, notStarted] = cards as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    expect(within(running).getByText(t("profile.winnies.state.running"))).toBeVisible();
    expect(within(complete).getByText(t("profile.winnies.state.complete"))).toBeVisible();
    expect(within(paused).getByText(t("profile.winnies.state.paused"))).toBeVisible();
    expect(within(notStarted).getByText(t("profile.winnies.state.notStarted"))).toBeVisible();

    expect(within(paused).getByText(t("profile.winnies.won", { won: 3, total: 8 }))).toBeVisible();
    const bar = within(paused).getByRole("progressbar", {
      name: t("profile.winnies.progress", { name: PAUSED.name }),
    });
    expect(bar).toHaveAttribute("aria-valuenow", "3");
    expect(bar).toHaveAttribute("aria-valuemax", "8");
    expect(within(paused).getByRole("timer", {
      name: t("profile.winnies.timer", { name: PAUSED.name }),
    })).toBeVisible();
    expect(digitsOf(paused)).toBe("3:25:07");

    expect(paused.querySelector("[data-created]")).toHaveTextContent(inLanguage({ en: "Created 14/12/25", de: "Erstellt 14.12.25" }));
    expect(paused.querySelector("[data-played]")).toHaveTextContent(inLanguage({ en: "Last played 20/12/25", de: "Zuletzt gespielt 20.12.25" }));
    // While it runs a Winnie counts as played today.
    expect(running.querySelector("[data-played]")).toHaveTextContent(inLanguage({ en: "Last played 10/01/26", de: "Zuletzt gespielt 10.01.26" }));
    expect(notStarted.querySelector("[data-played]")).toHaveTextContent(t("profile.winnies.neverPlayed"));

    // A press opens the Winnie in the Workspace, through the address that selects it.
    expect(within(paused).getByRole("link", { name: PAUSED.name })).toHaveAttribute("href", `/?winnie=${PAUSED.id}`);

    // The Running Winnie's Total Timer ticks on the surface clock; a stopped one stands still.
    const first = digitsOf(running);
    await waitFor(() => expect(digitsOf(running)).not.toBe(first), { timeout: 3000 });
    expect(digitsOf(paused)).toBe("3:25:07");

    await parkPointer();
    await finish(canvasElement);
  },
};

export const LongNames: Story = {
  render: args => () => page(LONG, args),
  async play({ canvasElement }) {
    expect(cardsOf(canvasElement).map(nameOf)).toEqual(LONG.map(w => w.name));
    await expectInside(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const LongNamesPhone: Story = {
  parameters: PHONE,
  render: args => () => page([
    ...LONG,
    ...EVERY_STATE,
  ], args),
  async play({ canvasElement }) {
    expect(document.documentElement.clientWidth).toBe(390);
    await expectInside(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const NoWinnies: Story = {
  render: args => () => page([], args),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 3,
      name: t("profile.winnies.empty.title"),
    })).toBeVisible();
    expect(canvas.queryByRole("list")).toBeNull();

    // The empty state offers Create Winnie; the page opens it.
    await userEvent.click(canvas.getByRole("button", {
      name: t("nav.createWinnie"),
    }));
    expect((args as { onCreate: ReturnType<typeof fn> }).onCreate).toHaveBeenCalledOnce();

    await parkPointer();
    await finish(canvasElement);
  },
};
