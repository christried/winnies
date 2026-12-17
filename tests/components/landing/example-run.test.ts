import { waitFor, within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import LandingExampleRun from "../../../app/components/landing/landing-example-run.vue";
import { finish } from "../support/component-checks";
import { animations, frames, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { step } from "../support/step";
import { control, startsWith, t } from "../support/words";

// The Landing's example run (#462, spec #456, frame 19a): the section as the Landing shows it, inside the Showcase
// layout's 1440px frame. It plays itself on the test's clock, which runs three times as fast as a wall clock, so the
// script's first Won (Overwatch, 3 s in) comes after a second. Showcase whatever the toolbar's Dialect says, in its light
// and dark: the example run is on no other page.

function part(canvasElement: HTMLElement, name: "workspace" | "overlay" | "shared") {
  return canvasElement.querySelector<HTMLElement>(`[data-example-part="${name}"]`)!;
}
/**
 * One of the disclosure's two toggle tiles under the Workspace card (#530, #608), named by both of its lines.
 * @param canvasElement the part's container
 * @param part the part it opens
 * @returns the tile
 */
function disclosure(canvasElement: HTMLElement, part: "overlay" | "shared") {
  const name = part === "overlay"
    ? `${t("landing.exampleRun.forChat")}, ${t("landing.exampleRun.overlay")}`
    : `${t("landing.exampleRun.forFriends")}, ${t("landing.exampleRun.shared")}`;
  return within(canvasElement).getByRole("button", { name });
}
/**
 * What the box under the disclosure's buttons shows.
 * @param canvasElement the part's container
 * @returns the parts in it, by name
 */
function opened(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-example-part]"),
  ]
    .map(el => el.dataset.examplePart)
    .filter(name => name !== "workspace");
}
const token = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();

/**
 * Waits until the script's first Won shows in the Workspace card and in the Overlay, which is open: Overwatch is Won,
 * which makes 4 of 8.
 * @param canvasElement the part's container
 */
async function firstWonShows(canvasElement: HTMLElement) {
  const workspace = part(canvasElement, "workspace");
  await waitFor(() => {
    expect(workspace.querySelector("[data-progress-line]")).toHaveTextContent(t("workspace.summary.progressLine", { won: 4, total: 8, percent: 50 }));
    // The Overlay counts the Won once its stamp is on, and names the game on it.
    const overlay = part(canvasElement, "overlay");
    expect(overlay.querySelector("[data-won-pill]")).toHaveTextContent(t("overlay.wonCount", { won: 4, total: 8 }));
    expect(overlay.querySelector("[data-won-stamp]")).toHaveTextContent(t("overlay.stamp.game", { game: "Overwatch" }));
  }, { timeout: 8000 });
  expect(workspace.querySelector("[data-row=\"overwatch\"] > [data-state]")).toHaveAttribute("data-state", "won");
}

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

/**
 * Switches Autoplay off before the visitor wins by hand, as their first toggle would: on a slow machine the script's own
 * first Won (Overwatch, `EXAMPLE_LEAD_MS` in on the test's clock) could otherwise come before the first press, which
 * would then take that Won back.
 * @param canvasElement the part's container
 * @returns the Autoplay switch
 */
async function autoplayOff(canvasElement: HTMLElement) {
  const autoplay = within(canvasElement).getByRole("switch", { name: "Autoplay" });
  await userEvent.click(autoplay);
  expect(autoplay).not.toBeChecked();
  return autoplay;
}

/**
 * Wins every open Challenge of the sample by hand, as a visitor who took the wheel: Overwatch, Dead by Daylight and
 * Pratfall by their Win toggles where the script has not won them, Fortnite (1 / 2) and Trackmania Nations Forever (2 / 5) by their Counters. The last of
 * them makes the Winnie Complete.
 * @param canvasElement the part's container
 */
async function completeByHand(canvasElement: HTMLElement) {
  const card = within(part(canvasElement, "workspace"));
  // A Challenge the script won before Autoplay went off is left as it is.
  const open = ["Overwatch", "Dead by Daylight", "Pratfall"]
    .map(game => card.queryByRole("switch", {
      name: control("ui.winToggle.markWon", game),
    }))
    .filter(toggle => toggle !== null);
  for (const toggle of open)
    await userEvent.click(toggle);
  const steps = { "Fortnite": 1, "Trackmania Nations Forever": 3 };
  for (const [subject, times] of Object.entries(steps)) {
    for (let step = 0; step < times; step++) {
      await userEvent.click(card.getByRole("button", {
        name: t("ui.counter.increaseFor", { subject }),
      }));
    }
  }
  await waitFor(() => expect(part(canvasElement, "workspace").querySelector("[data-progress-line]")).toHaveTextContent(t("workspace.summary.progressLine", { won: 8, total: 8, percent: 100 })));
}

/**
 * The particles in a part's own particle layer.
 * @param canvasElement the part's container
 * @param name the part
 * @returns how many there are now
 */
function particles(canvasElement: HTMLElement, name: "workspace" | "shared") {
  const root = name === "workspace"
    ? part(canvasElement, "workspace").closest("[data-dialect]")!
    : part(canvasElement, "shared");
  return root.querySelector("[data-part-layer]")!.children.length;
}

/** The example run in the Landing's `main`, at the Showcase layout's width. */
function exampleRun() {
  return h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6" }, [
    h("main", [
      h(LandingExampleRun),
    ]),
  ]);
}

describe("Landing/Example run", {
  tags: ["frame:showcase"],
}, () => {
  it("plays itself", async () => {
    const canvasElement = await mount(exampleRun, {
      motion: { rate: 3 },
    });

    const canvas = within(canvasElement);
    const workspace = part(canvasElement, "workspace");
    const overlayButton = disclosure(canvasElement, "overlay");
    const sharedButton = disclosure(canvasElement, "shared");

    // A plain heading (#528): no pill above it that says the same words again.
    expect(canvas.getByRole("heading", {
      level: 2,
      name: t("nav.sections.exampleRun"),
    })).toBeVisible();
    expect(canvas.getAllByText(t("nav.sections.exampleRun"))).toHaveLength(1);
    expect(canvas.getByText(t("landing.exampleRun.lead"), { exact: true })).toBeVisible();
    expect(canvasElement.textContent).not.toMatch(/\breal\b|twitch|\bfree\b|\bbeta\b|\bsoon\b/i);

    // The sample in the Workspace card: 3 of 8 Won. Under it the line that says what the two views are for, the
    // disclosure's two toggle tiles, For friends first and both off, and nothing below them (#530, #608).
    expect(workspace.querySelector("[data-progress-line]")).toHaveTextContent(t("workspace.summary.progressLine", { won: 3, total: 8, percent: 38 }));
    expect(within(workspace).getAllByText("Kitty vs. the world").length).toBeGreaterThan(0);
    expect(canvas.getByText(t("landing.exampleRun.share"), { exact: true })).toBeVisible();
    expect(overlayButton).toHaveAttribute("aria-pressed", "false");
    expect(sharedButton).toHaveAttribute("aria-pressed", "false");
    expect(sharedButton.compareDocumentPosition(overlayButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(overlayButton.querySelector("[data-live-dot]")).not.toBeNull();
    expect(sharedButton.querySelector("[data-live-dot]")).toBeNull();
    expect(opened(canvasElement)).toEqual([]);
    expect(canvas.queryByText(/Browser Source/)).toBeNull();

    // The Workspace card under its own Dialect: it has the root's tokens back, not Showcase's 64px card.
    expect(token(document.body, "--card-radius")).toBe("64px");
    const workspaceRoot = workspace.closest("[data-dialect]")!;
    expect(workspaceRoot).toHaveAttribute("data-dialect", "workspace");
    expect(token(workspaceRoot, "--card-radius")).toBe(token(document.documentElement, "--card-radius"));
    expect(token(workspaceRoot, "--card-radius")).not.toBe("64px");

    // For chat opens the Overlay with its OBS line, and keeps the focus. The part is light and Broadcast, whatever
    // the page's theme, and shows the run where it stands.
    await userEvent.click(overlayButton);
    expect(overlayButton).toHaveFocus();
    expect(overlayButton).toHaveAttribute("aria-pressed", "true");
    expect(sharedButton).toHaveAttribute("aria-pressed", "false");
    expect(opened(canvasElement)).toEqual(["overlay"]);
    const overlay = part(canvasElement, "overlay");
    expect(within(overlay).getAllByText("Kitty vs. the world").length).toBeGreaterThan(0);
    expect(canvas.getByText(t("landing.exampleRun.obs"), { exact: true })).toBeVisible();
    const overlayRoot = overlay.querySelector("[data-dialect]")!;
    expect(overlayRoot).toHaveAttribute("data-dialect", "broadcast");
    expect(overlayRoot).toHaveAttribute("data-theme", "light");
    expect(token(overlayRoot, "--row-h")).toBe(token(overlayRoot, "--overlay-row-h"));

    // While it is open, a Won stamps it.
    await firstWonShows(canvasElement);

    // For friends swaps the box's content: the Shared View shows the run where it stands, the Overlay and its line go.
    await userEvent.click(sharedButton);
    expect(sharedButton).toHaveFocus();
    expect(sharedButton).toHaveAttribute("aria-pressed", "true");
    expect(overlayButton).toHaveAttribute("aria-pressed", "false");
    expect(opened(canvasElement)).toEqual(["shared"]);
    expect(canvas.queryByText(/Browser Source/)).toBeNull();
    const shared = part(canvasElement, "shared");
    expect(shared.querySelector("[data-progress-line]")).toHaveTextContent(t("workspace.summary.progressLine", { won: 4, total: 8, percent: 50 }));
    expect(shared.querySelector("[data-row=\"overwatch\"] > [data-state]")).toHaveAttribute("data-state", "won");
    expect(shared.querySelector("[data-dialect]")).toHaveAttribute("data-dialect", "broadcast");

    // The address is the real Share Link format with the made-up id, and nothing in the example copies or links.
    expect(canvas.getByText("winnies.christried.me/s/kitty-vs-the-world-x7k2qp")).toBeVisible();
    expect(canvas.queryByRole("button", { name: /copy/i })).toBeNull();
    expect(canvas.queryByRole("link")).toBeNull();

    // What a screen reader gets of the example: the switch, Replay demo, the Workspace card's toggles and the
    // disclosure's tiles. The opened part does not speak, and nothing announces on its own.
    for (const role of [
      "button",
      "switch",
      "timer",
      "textbox",
      "heading",
    ] as const)
      expect(within(shared).queryAllByRole(role)).toHaveLength(0);
    expect(canvas.queryByRole("status")).toBeNull();

    // A press on the open one closes the box.
    await userEvent.click(sharedButton);
    expect(sharedButton).toHaveFocus();
    expect(sharedButton).toHaveAttribute("aria-pressed", "false");
    expect(opened(canvasElement)).toEqual([]);

    // Autoplay is a switch, by pointer and by keyboard, and no sentence stands beside it in either state (#530).
    const autoplay = canvas.getByRole("switch", { name: "Autoplay" });
    expect(canvas.getByRole("button", {
      name: t("landing.exampleRun.replay"),
    })).toBeVisible();
    expect(autoplay).toBeChecked();
    expect(canvas.queryByText(/Kitty is playing|driving now/)).toBeNull();
    await userEvent.click(autoplay);
    expect(autoplay).not.toBeChecked();
    expect(canvas.queryByText(/Kitty is playing|driving now/)).toBeNull();
    autoplay.focus();
    await userEvent.keyboard(" ");
    expect(autoplay).toBeChecked();
    await userEvent.click(autoplay);
    expect(autoplay).not.toBeChecked();

    await finish(canvasElement);
  });

  it("takes the wheel", async () => {
    const canvasElement = await mount(exampleRun, {
      // A wall clock's pace: the script's first step, Overwatch Won, is 3 s away, time enough to take the wheel before it.
      motion: { rate: 1 },
    });

    const canvas = within(canvasElement);
    const workspace = part(canvasElement, "workspace");
    const card = within(workspace);
    const autoplay = canvas.getByRole("switch", { name: "Autoplay" });

    // The card's only controls are its toggles, each named after what it does and its game: no rename, no grip, and
    // its name is a heading under the section's, not a second `<h1>`.
    expect(card.queryByRole("heading", { level: 1 })).toBeNull();
    expect(card.getByRole("heading", { level: 3, name: "Kitty vs. the world" })).toBeVisible();
    expect(card.queryByRole("button", {
      name: startsWith(t("workspace.row.drag")),
    })).toBeNull();
    expect(controls(workspace).slice(0, 7)).toEqual([
      `button ${t("workspace.summary.pause")}`,
      `button ${control("ui.playToggle.pause", "Overwatch")}`,
      `switch ${control("ui.winToggle.markWon", "Overwatch")}`,
      `button ${t("ui.counter.decreaseFor", { subject: "Fortnite" })}`,
      "input",
      `button ${t("ui.counter.increaseFor", { subject: "Fortnite" })}`,
      `button ${control("ui.playToggle.start", "Fortnite")}`,
    ]);

    // Won by hand with the Overlay open: Autoplay goes off, and the Overlay stamps the Won.
    await userEvent.click(disclosure(canvasElement, "overlay"));
    await userEvent.click(card.getByRole("switch", {
      name: control("ui.winToggle.markWon", "Pratfall"),
    }));
    expect(autoplay).not.toBeChecked();
    await waitFor(() => expect(part(canvasElement, "overlay").querySelector("[data-won-stamp]")).toHaveTextContent(t("overlay.stamp.game", { game: "Pratfall" })), { timeout: 4000 });
    expect(workspace.querySelector("[data-progress-line]")).toHaveTextContent(t("workspace.summary.progressLine", { won: 4, total: 8, percent: 50 }));

    // The Shared View, opened after the visitor took over, shows the run where it stands and follows it from there.
    await userEvent.click(disclosure(canvasElement, "shared"));
    const shared = part(canvasElement, "shared");
    expect(shared.querySelector("[data-row=\"pratfall\"] > [data-state]")).toHaveAttribute("data-state", "won");
    expect(shared.querySelector("[data-progress-line]")).toHaveTextContent(t("workspace.summary.progressLine", { won: 4, total: 8, percent: 50 }));

    // By keyboard: Space un-wins, and the toggle's name says its state and its game again; the Counter steps with Enter;
    // Pause Winnie stops the timers.
    const pratfall = card.getByRole("switch", {
      name: control("ui.winToggle.wonUndo", "Pratfall"),
    });
    expect(pratfall).toBeChecked();
    pratfall.focus();
    await userEvent.keyboard(" ");
    await waitFor(() => expect(card.getByRole("switch", {
      name: control("ui.winToggle.markWon", "Pratfall"),
    })).not.toBeChecked());
    card.getByRole("button", {
      name: t("ui.counter.increaseFor", { subject: "Trackmania Nations Forever" }),
    }).focus();
    await userEvent.keyboard("{Enter}");
    expect(card.getByRole("textbox", {
      name: t("ui.counter.countFor", { subject: "Trackmania Nations Forever" }),
    })).toHaveValue("3");
    expect(shared.querySelector("[data-row=\"trackmania-nations-forever\"]")).toHaveTextContent("3");
    card.getByRole("button", {
      name: t("workspace.summary.pause"),
    }).focus();
    await userEvent.keyboard("{Enter}");
    expect(card.getByRole("button", {
      name: t("workspace.summary.start"),
    })).toBeVisible();
    expect(workspace.querySelector("[data-row=\"overwatch\"] > [data-state]")).toHaveAttribute("data-state", "open");
    expect(shared.querySelector("[data-row=\"overwatch\"] > [data-state]")).toHaveAttribute("data-state", "open");

    // The switch turns it back on, and the script goes on from the state the visitor left: Overwatch, paused, is Won.
    await userEvent.click(autoplay);
    expect(autoplay).toBeChecked();
    await waitFor(() => expect(workspace.querySelector("[data-row=\"overwatch\"] > [data-state]")).toHaveAttribute("data-state", "won"), { timeout: 4000 });

    // Replay demo: the sample is back in the card and in the open part (S06), and Autoplay with it.
    await userEvent.click(autoplay);
    await userEvent.click(canvas.getByRole("button", {
      name: t("landing.exampleRun.replay"),
    }));
    await waitFor(() => {
      expect(workspace.querySelector("[data-progress-line]")).toHaveTextContent(t("workspace.summary.progressLine", { won: 3, total: 8, percent: 38 }));
      expect(shared.querySelector("[data-progress-line]")).toHaveTextContent(t("workspace.summary.progressLine", { won: 3, total: 8, percent: 38 }));
      expect(card.getByRole("textbox", {
        name: t("ui.counter.countFor", { subject: "Trackmania Nations Forever" }),
      })).toHaveValue("2");
    });
    await waitFor(() => expect(autoplay).toBeChecked());
    expect(workspace.querySelector("[data-row=\"overwatch\"] > [data-state]")).toHaveAttribute("data-state", "running");

    await finish(canvasElement);
  });

  it("reduced motion", async () => {
    const canvasElement = await mount(exampleRun, {
      globals: { motion: "reduce" },
      motion: { rate: 3 },
    });

    // The box opens without motion, and the data still changes: the Won shows in the card and in the Overlay.
    await userEvent.click(disclosure(canvasElement, "overlay"));
    expect(animations().filter(a => a.playState === "running")).toHaveLength(0);
    await firstWonShows(canvasElement);

    // And nothing moves: no animation runs anywhere (the For chat tile's Live dot stands still), and no part's particle
    // layer holds a particle.
    expect(animations().filter(a => a.playState === "running")).toHaveLength(0);
    for (const layer of canvasElement.querySelectorAll("[data-part-layer]"))
      expect(layer.children).toHaveLength(0);

    // Replay demo swaps the data: the sample is back at once, and nothing moves.
    await userEvent.click(within(canvasElement).getByRole("button", {
      name: t("landing.exampleRun.replay"),
    }));
    expect(part(canvasElement, "workspace").querySelector("[data-progress-line]")).toHaveTextContent(t("workspace.summary.progressLine", { won: 3, total: 8, percent: 38 }));
    expect(animations().filter(a => a.playState === "running")).toHaveLength(0);

    // Swapped and closed without motion too.
    await userEvent.click(disclosure(canvasElement, "shared"));
    expect(animations().filter(a => a.playState === "running")).toHaveLength(0);
    await userEvent.click(disclosure(canvasElement, "shared"));
    expect(opened(canvasElement)).toEqual([]);

    await userEvent.click(within(canvasElement).getByRole("switch", { name: "Autoplay" }));
    await finish(canvasElement);
  });

  // Deutsch (spec #483, #546): the section's words, the Workspace card and both parts speak the visitor's language; the
  // sample, its games and "Kitty vs. the world" stay as they are. The toolbar's language is German for this test alone.
  it("plays itself Deutsch", async () => {
    const canvasElement = await mount(exampleRun, {
      globals: { locale: "de" },
      motion: { rate: 3 },
    });

    const canvas = within(canvasElement);
    const workspace = part(canvasElement, "workspace");

    expect(canvas.getByRole("heading", { level: 2, name: "Beispiel-Run" })).toBeVisible();
    expect(canvas.getByText("Eine Winnie, die sich selbst spielt. Timer ticken, Challenges werden gewonnen. Klick einen Schalter und übernimm.", { exact: true })).toBeVisible();
    expect(canvas.getByRole("switch", { name: "Autoplay" })).toBeChecked();
    expect(canvas.getByRole("button", { name: "Demo neu starten" })).toBeVisible();

    // The Workspace card in German, the sample's names as they are.
    expect(workspace.querySelector("[data-progress-line]")).toHaveTextContent("3 / 8 gewonnen - 38 %");
    expect(within(workspace).getByRole("list", { name: "Challenges" })).toBeVisible();
    expect(within(workspace).getByRole("heading", { level: 3, name: "Kitty vs. the world" })).toBeVisible();
    expect(within(workspace).getByRole("button", { name: "Winnie pausieren" })).toBeVisible();

    // The line and the tiles, Für Friends first.
    expect(canvas.getByText(t("landing.exampleRun.share"), { exact: true })).toBeVisible();
    expect(canvas.getAllByRole("button", { name: /^Für / }).map(tile => tile.getAttribute("aria-label"))).toEqual([
      `${t("landing.exampleRun.forFriends")}, ${t("landing.exampleRun.shared")}`,
      `${t("landing.exampleRun.forChat")}, ${t("landing.exampleRun.overlay")}`,
    ]);

    // Für Chat: the Overlay in the visitor's language, the stage's chip and the OBS line.
    const overlayButton = disclosure(canvasElement, "overlay");
    await userEvent.click(overlayButton);
    expect(overlayButton).toHaveAttribute("aria-pressed", "true");
    const overlay = part(canvasElement, "overlay");
    expect(within(overlay).getByText(t("landing.exampleRun.live"), { exact: true })).toBeVisible();
    expect(canvas.getByText(t("landing.exampleRun.obs"), { exact: true })).toBeVisible();
    await waitFor(() => {
      expect(overlay.querySelector("[data-won-pill]")).toHaveTextContent(t("overlay.wonCount", { won: 4, total: 8 }));
      expect(overlay.querySelector("[data-won-stamp]")).toHaveTextContent(t("overlay.stamp.game", { game: "Overwatch" }));
    }, { timeout: 8000 });

    // Für Friends: the Shared View in German.
    await userEvent.click(disclosure(canvasElement, "shared"));
    expect(part(canvasElement, "shared").querySelector("[data-progress-line]")).toHaveTextContent("4 / 8 gewonnen - 50 %");

    // The section's own words; the timers' spoken values are #543's.
    expect(canvasElement.textContent).not.toMatch(/Example run|Replay demo|Browser Source|Shared View/);

    await userEvent.click(canvas.getByRole("switch", { name: "Autoplay" }));
    await finish(canvasElement);
  });

  // The round's first Complete (#608): a visitor's own last Won makes the Winnie Complete, and the Workspace card plays the
  // Workspace's celebration (C02) with its confetti, and the open Shared View part its own (C05). Replay demo starts a
  // new round, which celebrates again.
  it("celebrates the Complete", async () => {
    const canvasElement = await mount(exampleRun, {
      motion: { rate: 1 },
    });

    const autoplay = await autoplayOff(canvasElement);
    await userEvent.click(disclosure(canvasElement, "shared"));
    await completeByHand(canvasElement);
    // The confetti is full motion's: the browser's own reduced-motion preference turns it off, and the step is skipped
    // there (the next test checks that nothing moves).
    await step("full motion: both parts throw confetti", () => withMotion("full", async () => {
      await waitFor(() => {
        expect(particles(canvasElement, "workspace")).toBeGreaterThan(0);
        expect(particles(canvasElement, "shared")).toBeGreaterThan(0);
      }, { timeout: 4000 });
    }));
    expect(part(canvasElement, "shared").querySelector("[data-progress-line]")).toHaveTextContent(t("workspace.summary.progressLine", { won: 8, total: 8, percent: 100 }));

    // A new round, and the visitor's last Won celebrates again once the first confetti is gone. Autoplay goes off
    // first again, so the script's own Won doesn't come first.
    await userEvent.click(within(canvasElement).getByRole("button", {
      name: t("landing.exampleRun.replay"),
    }));
    await waitFor(() => expect(autoplay).toBeChecked());
    await userEvent.click(autoplay);
    expect(part(canvasElement, "workspace").querySelector("[data-progress-line]")).toHaveTextContent(t("workspace.summary.progressLine", { won: 3, total: 8, percent: 38 }));
    await step("full motion: the new round's Complete celebrates again", () => withMotion("full", async () => {
      await waitFor(() => expect(particles(canvasElement, "workspace")).toBe(0), { timeout: 8000 });
      await completeByHand(canvasElement);
      await waitFor(() => expect(particles(canvasElement, "workspace")).toBeGreaterThan(0), { timeout: 4000 });
    }));

    await finish(canvasElement);
  });

  // Under reduced motion the Complete changes the faces and nothing moves: no confetti, no animation.
  it("celebrates the Complete reduced motion", async () => {
    const canvasElement = await mount(exampleRun, {
      globals: { motion: "reduce" },
      motion: { rate: 3 },
    });

    await autoplayOff(canvasElement);
    await userEvent.click(disclosure(canvasElement, "shared"));
    await completeByHand(canvasElement);
    await frames(10);
    expect(particles(canvasElement, "workspace")).toBe(0);
    expect(particles(canvasElement, "shared")).toBe(0);
    expect(animations().filter(a => a.playState === "running")).toHaveLength(0);
    await finish(canvasElement);
  });

  // Each tile pressed, as the page ends: the component run's axe checks the tiles and the open part in both themes, and the
  // German run in German.
  it("for friends pressed", async () => {
    const canvasElement = await mount(exampleRun, {
      motion: { rate: 3 },
    });

    await userEvent.click(within(canvasElement).getByRole("switch", { name: "Autoplay" }));
    const tile = disclosure(canvasElement, "shared");
    await userEvent.click(tile);
    expect(tile).toHaveAttribute("aria-pressed", "true");
    expect(opened(canvasElement)).toEqual(["shared"]);
    await finish(canvasElement);
  });

  it("for chat pressed", async () => {
    const canvasElement = await mount(exampleRun, {
      motion: { rate: 3 },
    });

    await userEvent.click(within(canvasElement).getByRole("switch", { name: "Autoplay" }));
    const tile = disclosure(canvasElement, "overlay");
    await userEvent.click(tile);
    expect(tile).toHaveAttribute("aria-pressed", "true");
    expect(opened(canvasElement)).toEqual(["overlay"]);
    await finish(canvasElement);
  });
});
