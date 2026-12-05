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

    // A plain heading (#528): no pill above it that says the same words again.
    expect(canvas.getByRole("heading", { level: 2, name: "Example run" })).toBeVisible();
    expect(canvas.getAllByText("Example run")).toHaveLength(1);
    expect(canvas.getByText("A Winnie playing itself. Timers tick, Challenges get Won. Click any toggle to take control.", { exact: true })).toBeVisible();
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

    // What a screen reader gets of the example: the switch, Replay demo and the Workspace card's toggles. The Overlay and
    // the Shared View parts do not speak, and nothing announces on its own.
    const autoplay = canvas.getByRole("switch", { name: "Autoplay" });
    expect(canvas.getByRole("button", { name: "Replay demo" })).toBeVisible();
    for (const el of [overlay, shared]) {
      for (const role of [
        "button",
        "switch",
        "timer",
        "textbox",
        "heading",
      ] as const)
        expect(within(el).queryAllByRole(role)).toHaveLength(0);
    }
    expect(canvas.queryByRole("status")).toBeNull();
    expect(autoplay).toBeChecked();
    expect(canvas.getByText("Kitty is playing. Click any toggle to take over.")).toBeVisible();

    await firstWonShows(canvasElement);

    // Autoplay is a switch, by pointer and by keyboard.
    await userEvent.click(autoplay);
    expect(autoplay).not.toBeChecked();
    expect(canvas.getByText("You’re driving now. Autoplay is off until you flip it back on.")).toBeVisible();
    autoplay.focus();
    await userEvent.keyboard(" ");
    expect(autoplay).toBeChecked();
    await userEvent.click(autoplay);
    expect(autoplay).not.toBeChecked();

    await finish(canvasElement);
  },
};

/**
 * The Workspace card's controls, in the order the keyboard reaches them.
 * @param workspace the Workspace part
 * @returns each control's role and name
 */
function controls(workspace: HTMLElement) {
  return [
    ...workspace.querySelectorAll<HTMLElement>("button, input, [tabindex]"),
  ]
    .filter(el => el.tabIndex >= 0 && !el.closest("[inert]"))
    .map(el => el.tagName === "INPUT"
      ? "input"
      : `${el.getAttribute("role") ?? el.tagName.toLowerCase()} ${el.getAttribute("aria-label") ?? el.textContent!.trim()}`);
}

export const TakesTheWheel: Story = {
  // A wall clock's pace: the script's first step is 3 s away, time enough to take the wheel before it.
  parameters: {
    motion: { rate: 1 },
  },
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const workspace = part(canvasElement, "workspace");
    const overlay = part(canvasElement, "overlay");
    const shared = part(canvasElement, "shared");
    const card = within(workspace);
    const autoplay = canvas.getByRole("switch", { name: "Autoplay" });

    // The card's only controls are its toggles, each named after what it does and its game: no rename, no grip, and
    // its name is a heading under the section's, not a second `<h1>`.
    expect(card.queryByRole("heading", { level: 1 })).toBeNull();
    expect(card.getByRole("heading", { level: 3, name: "Kitty vs. the world" })).toBeVisible();
    expect(card.queryByRole("button", { name: /^Drag to reorder/ })).toBeNull();
    expect(controls(workspace).slice(0, 7)).toEqual([
      "button Pause Winnie",
      "button Pause, Elden Ring",
      "switch Mark Won, Elden Ring",
      "button Decrease Super Mario 64",
      "input",
      "button Increase Super Mario 64",
      "button Start, Super Mario 64",
    ]);

    // Won by hand: Autoplay goes off with its line, and all three parts show the Won.
    await userEvent.click(card.getByRole("switch", { name: "Mark Won, Celeste" }));
    expect(autoplay).not.toBeChecked();
    expect(canvas.getByText("You’re driving now. Autoplay is off until you flip it back on.")).toBeVisible();
    await waitFor(() => {
      expect(overlay.querySelector("[data-won-stamp]")).toHaveTextContent("WON · Celeste");
      expect(shared.querySelector("[data-row=\"celeste\"] > [data-state]")).toHaveAttribute("data-state", "won");
    }, { timeout: 4000 });
    expect(workspace.querySelector("[data-progress-line]")).toHaveTextContent("4 / 8 won · 50%");

    // By keyboard: Space un-wins, and the toggle's name says its state and its game again; the Counter steps with Enter;
    // Pause Winnie stops the timers.
    const celeste = card.getByRole("switch", { name: "Won · undo, Celeste" });
    expect(celeste).toBeChecked();
    celeste.focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(card.getByRole("switch", { name: "Mark Won, Celeste" })).not.toBeChecked());
    card.getByRole("button", { name: "Increase Cuphead" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(card.getByRole("textbox", { name: "Cuphead count" })).toHaveValue("13");
    expect(shared.querySelector("[data-row=\"cuphead\"]")).toHaveTextContent("13");
    card.getByRole("button", { name: "Pause Winnie" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(card.getByRole("button", { name: "Start Winnie" })).toBeVisible();
    expect(workspace.querySelector("[data-row=\"elden-ring\"] > [data-state]")).toHaveAttribute("data-state", "open");
    expect(shared.querySelector("[data-row=\"elden-ring\"] > [data-state]")).toHaveAttribute("data-state", "open");

    // The switch turns it back on, and the script goes on from the state the visitor left: Elden Ring is Won.
    await userEvent.click(autoplay);
    expect(autoplay).toBeChecked();
    expect(canvas.getByText("Kitty is playing. Click any toggle to take over.")).toBeVisible();
    await waitFor(() => expect(workspace.querySelector("[data-row=\"elden-ring\"] > [data-state]")).toHaveAttribute("data-state", "won"), { timeout: 4000 });

    // Replay demo: the sample is back in all three parts (S06), and Autoplay with it.
    await userEvent.click(autoplay);
    await userEvent.click(canvas.getByRole("button", { name: "Replay demo" }));
    await waitFor(() => {
      expect(workspace.querySelector("[data-progress-line]")).toHaveTextContent("3 / 8 won · 38%");
      expect(shared.querySelector("[data-progress-line]")).toHaveTextContent("3 / 8 won · 38%");
      expect(card.getByRole("textbox", { name: "Cuphead count" })).toHaveValue("12");
    });
    await waitFor(() => expect(autoplay).toBeChecked());
    expect(workspace.querySelector("[data-row=\"elden-ring\"] > [data-state]")).toHaveAttribute("data-state", "running");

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

    // Replay demo swaps the data: the sample is back at once, and nothing moves.
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Replay demo" }));
    expect(part(canvasElement, "workspace").querySelector("[data-progress-line]")).toHaveTextContent("3 / 8 won · 38%");
    expect(animations().filter(a => a.playState === "running")).toHaveLength(0);

    await userEvent.click(within(canvasElement).getByRole("switch", { name: "Autoplay" }));
    await finish(canvasElement);
  },
};
