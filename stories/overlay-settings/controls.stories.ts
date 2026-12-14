import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import OverlaySettingsBackground from "../../app/components/overlay-settings/overlay-settings-background.vue";
import OverlaySettingsColours from "../../app/components/overlay-settings/overlay-settings-colours.vue";
import OverlaySettingsFont from "../../app/components/overlay-settings/overlay-settings-font.vue";
import OverlaySettingsMotion from "../../app/components/overlay-settings/overlay-settings-motion.vue";
import OverlaySettingsPaging from "../../app/components/overlay-settings/overlay-settings-paging.vue";
import OverlaySettingsPlacement from "../../app/components/overlay-settings/overlay-settings-placement.vue";
import OverlaySettingsShows from "../../app/components/overlay-settings/overlay-settings-shows.vue";
import OverlaySettingsSize from "../../app/components/overlay-settings/overlay-settings-size.vue";
import { withMotionSurface } from "../support/motion-surface";
import { overlaySettingsColumn } from "../support/overlay-settings-column";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { realPointer } from "../support/real-pointer";
import { t } from "../support/words";

// The controls of the Overlay settings page (#688, spec #477; frames 29a and 29a-phone): the eight groups in their
// column, as the page lays them out, with the settings in hand. What shows holds the Won Challenges' choice and Paging
// its two sliders; the other groups are their tickets' (#689 to #695) and show their heading and line. A change is
// reported as the page gets it, and the column shows it, as the page does once it is written.

const meta = {
  title: "Overlay settings/Controls",
  tags: ["frame:workspace", "look:minimal"],
  decorators: [withMotionSurface],
  args: {
    onUpdate: fn(),
    onPreview: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The groups, in the page's order. */
const GROUPS = [
  OverlaySettingsShows,
  OverlaySettingsPlacement,
  OverlaySettingsFont,
  OverlaySettingsSize,
  OverlaySettingsPaging,
  OverlaySettingsBackground,
  OverlaySettingsColours,
  OverlaySettingsMotion,
];

/**
 * The checks of both widths: the eight groups, the Won Challenges' choice and the two sliders.
 * @param canvasElement the story's canvas
 * @param args the story's spies
 */
async function controls(canvasElement: HTMLElement, args: Record<string, ReturnType<typeof fn>>) {
  const canvas = within(canvasElement);
  for (const group of [
    "shows",
    "placement",
    "font",
    "size",
    "paging",
    "background",
    "colours",
    "motion",
  ] as const) {
    expect(canvas.getByRole("region", {
      name: t(`overlaySettings.${group}.title`),
    })).toBeVisible();
  }

  // Won Challenges: at the end by default; Hidden is one press.
  const won = canvas.getByRole("radiogroup", {
    name: t("overlaySettings.shows.won"),
  });
  expect(within(won).getByRole("radio", {
    name: t("overlaySettings.shows.wonEnd"),
  })).toBeChecked();
  await userEvent.click(within(won).getByRole("radio", {
    name: t("overlaySettings.shows.wonHidden"),
  }));
  expect(args.onUpdate).toHaveBeenLastCalledWith({ won: "hidden" });
  await waitFor(() => expect(within(won).getByRole("radio", {
    name: t("overlaySettings.shows.wonHidden"),
  })).toBeChecked());

  // The sliders: 5 a page and 10 s by default, their ends under them; a key's step writes at once.
  const perPage = canvas.getByRole("slider", {
    name: t("overlaySettings.paging.perPage"),
  });
  const seconds = canvas.getByRole("slider", {
    name: t("overlaySettings.paging.seconds"),
  });
  expect(perPage).toHaveValue("5");
  expect(perPage).toHaveAttribute("min", "3");
  expect(perPage).toHaveAttribute("max", "8");
  expect(seconds).toHaveValue("10");
  expect(seconds).toHaveAttribute("aria-valuetext", t("overlaySettings.paging.secondsSpoken", { seconds: 10 }));
  const paging = canvas.getByRole("region", {
    name: t("overlaySettings.paging.title"),
  });
  expect(within(paging).getByText(t("overlaySettings.paging.secondsValue", { seconds: 10 }))).toBeVisible();
  expect(within(paging).getByText(t("overlaySettings.paging.secondsValue", { seconds: 30 }))).toBeVisible();

  const keys = await realPointer();
  if (keys) {
    perPage.focus();
    await keys.keyboard("{ArrowLeft}{ArrowLeft}");
    await waitFor(() => expect(args.onUpdate).toHaveBeenLastCalledWith({ perPage: 3 }));
    expect(perPage).toHaveValue("3");
    expect(perPage.closest("[data-slider]")!.querySelector("[data-slider-value]")).toHaveTextContent("3");
  }
}

export const Desktop: Story = {
  render: args => overlaySettingsColumn("OverlaySettingsColumn", GROUPS, args),
  async play({ canvasElement, args }) {
    await controls(canvasElement, args as unknown as Record<string, ReturnType<typeof fn>>);
    // The thumb is the kit's 32px clay disc.
    expect(canvasElement.querySelector<HTMLElement>("[data-slider-thumb]")!.getBoundingClientRect().width).toBe(32);
  },
};

export const Phone: Story = {
  parameters: PHONE,
  render: args => overlaySettingsColumn("OverlaySettingsColumn", GROUPS, args),
  async play({ canvasElement, args }) {
    expectPhoneWidth();
    await controls(canvasElement, args as unknown as Record<string, ReturnType<typeof fn>>);
    // On a phone the thumb is 44px, and the Won Challenges' choice takes the row's whole width under its name.
    expect(canvasElement.querySelector<HTMLElement>("[data-slider-thumb]")!.getBoundingClientRect().width).toBe(44);
    const row = canvasElement.querySelector<HTMLElement>("[data-won-row]")!;
    const choice = row.querySelector<HTMLElement>("[data-segmented]")!;
    expect(choice.getBoundingClientRect().width).toBeCloseTo(row.clientWidth - 12, 0);
  },
};
