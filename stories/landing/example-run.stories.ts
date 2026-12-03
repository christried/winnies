import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import LandingExampleRun from "../../app/components/landing/landing-example-run.vue";
import { finish } from "../support/component-checks";
import { animations } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";

// The Landing's example run (#462, spec #456, frame 19a): the section as the Landing shows it, inside the Showcase
// layout's 1440px frame. It plays itself on the story's clock, which runs three times as fast as a wall clock, so the
// script's first step (Elden Ring is Won, 3 s in) comes after one second. Showcase whatever the toolbar's Dialect says,
// in its light and dark: the example run is on no other page.

const meta = {
  title: "Landing/Example run",
  tags: ["frame:showcase"],
  decorators: [withMotionSurface],
  globals: { dialect: "showcase" },
  parameters: {
    motion: { rate: 3 },
  },
  render: () => () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6" }, [
    h("main", [
      h(LandingExampleRun),
    ]),
  ]),
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function part(canvasElement: HTMLElement, name: "workspace" | "overlay" | "shared") {
  return canvasElement.querySelector<HTMLElement>(`[data-example-part="${name}"]`)!;
}
const token = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();

/**
 * Waits until the script's first step shows in all three parts: Elden Ring is Won, which makes 4 of 8.
 * @param canvasElement the story's canvas
 */
async function firstWonShows(canvasElement: HTMLElement) {
  const workspace = part(canvasElement, "workspace");
  const overlay = part(canvasElement, "overlay");
  const shared = part(canvasElement, "shared");
  await waitFor(() => {
    expect(workspace.querySelector("[data-progress-line]")).toHaveTextContent("4 / 8 won · 50%");
    expect(shared.querySelector("[data-progress-line]")).toHaveTextContent("4 / 8 won · 50%");
    // The Overlay counts the Won once its stamp is on, and names the game on it.
    expect(overlay.querySelector("[data-won-pill]")).toHaveTextContent("4 / 8 won");
    expect(overlay.querySelector("[data-won-stamp]")).toHaveTextContent("WON · Elden Ring");
  }, { timeout: 8000 });
  for (const el of [workspace, shared])
    expect(el.querySelector("[data-row=\"elden-ring\"] > [data-state]")).toHaveAttribute("data-state", "won");
}

export const PlaysItself: Story = {
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const workspace = part(canvasElement, "workspace");
    const overlay = part(canvasElement, "overlay");
    const shared = part(canvasElement, "shared");

    expect(canvas.getByRole("heading", { level: 2, name: "Kitty vs. the world, live-ish" })).toBeVisible();
    expect(canvas.getByText(/^A Winnie playing itself\./)).toBeVisible();
    expect(canvasElement.textContent).not.toMatch(/\breal\b|twitch|\bfree\b|\bbeta\b|\bsoon\b/i);

    // The sample, the same Winnie three times: 3 of 8 Won, the Total Timer past 14 hours.
    expect(workspace.querySelector("[data-progress-line]")).toHaveTextContent("3 / 8 won · 38%");
    expect(shared.querySelector("[data-progress-line]")).toHaveTextContent("3 / 8 won · 38%");
    expect(overlay.querySelector("[data-won-pill]")).toHaveTextContent("3 / 8 won");
    for (const el of [workspace, overlay, shared])
      expect(within(el).getAllByText("Kitty vs. the world").length).toBeGreaterThan(0);

    // Each part under its own Dialect: the Workspace card has the root's tokens back, not Showcase's 64px card; the
    // Overlay part is light and Broadcast, whatever the page's theme.
    expect(token(document.body, "--card-radius")).toBe("64px");
    const workspaceRoot = workspace.closest("[data-dialect]")!;
    expect(workspaceRoot).toHaveAttribute("data-dialect", "workspace");
    expect(token(workspaceRoot, "--card-radius")).toBe(token(document.documentElement, "--card-radius"));
    expect(token(workspaceRoot, "--card-radius")).not.toBe("64px");
    const overlayRoot = overlay.querySelector("[data-dialect]")!;
    expect(overlayRoot).toHaveAttribute("data-dialect", "broadcast");
    expect(overlayRoot).toHaveAttribute("data-theme", "light");
    expect(token(overlayRoot, "--row-h")).toBe(token(overlayRoot, "--overlay-row-h"));
    expect(shared.querySelector("[data-dialect]")).toHaveAttribute("data-dialect", "broadcast");

    // The address is the real Share Link format with the made-up id, and nothing in the example copies or links.
    expect(canvas.getByText("winnies.christried.me/shared/4b1d7e52-9c3a…")).toBeVisible();
    expect(canvas.queryByRole("button", { name: /copy/i })).toBeNull();
    expect(canvas.queryByRole("link")).toBeNull();
    expect(canvas.queryByRole("textbox")).toBeNull();

    // What a screen reader gets of the example: the switch. The parts do not speak.
    const autoplay = canvas.getByRole("switch", { name: "Autoplay" });
    expect(canvas.getAllByRole("switch")).toHaveLength(1);
    expect(canvas.queryByRole("timer")).toBeNull();
    expect(canvas.queryByRole("status")).toBeNull();
    expect(autoplay).toBeChecked();
    expect(canvas.getByText("Kitty is playing. Click any toggle to take over.")).toBeVisible();

    await firstWonShows(canvasElement);

    // Autoplay is a switch, by pointer and by keyboard.
    await userEvent.click(autoplay);
    expect(autoplay).not.toBeChecked();
    expect(canvas.getByText("Autoplay is off. Flip it back on and Kitty plays on.")).toBeVisible();
    autoplay.focus();
    await userEvent.keyboard(" ");
    expect(autoplay).toBeChecked();
    await userEvent.click(autoplay);
    expect(autoplay).not.toBeChecked();

    await finish(canvasElement);
  },
};

export const ReducedMotion: Story = {
  globals: { dialect: "showcase", motion: "reduce" },
  async play({ canvasElement }) {
    // The data still changes: the Won shows in all three parts.
    await firstWonShows(canvasElement);

    // And nothing moves: no animation runs anywhere, and no part's particle layer holds a particle.
    expect(animations().filter(a => a.playState === "running")).toHaveLength(0);
    for (const layer of canvasElement.querySelectorAll("[data-part-layer]"))
      expect(layer.children).toHaveLength(0);

    await userEvent.click(within(canvasElement).getByRole("switch", { name: "Autoplay" }));
    await finish(canvasElement);
  },
};
