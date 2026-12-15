import type { Mock } from "vitest";
import type { MaterialIconName } from "../../../app/utils/material-icons";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, ref } from "vue";
import UiButton from "../../../app/components/ui/button.vue";
import { haloOf } from "../../support/halo";
import { expectHalo, expectQuietAfter, finish, freezeSpinners, settled } from "../support/component-checks";
import { headingCss } from "../support/html";
import { animations, frames, withDialect, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { step } from "../support/step";
import { expectHoverGuarded } from "../support/touch";
import { findButton, iconOf, labelled, page, row } from "../support/ui-kit";

// The app's own UiButton (#309): the handoff's clay button (03-components.md, `button`; `.w-btn*` in the reference CSS and
// the buttons card, where the prototypes win). Today's screens use it for their five text buttons; the labels here are
// story strings, the real copy is the screens'. `link` is not a shipped icon, so Share wears `share`.

type Variant = "primary" | "secondary" | "won" | "pinned" | "danger" | "ghost";

// One row per variant: its label, its leading icon (ghost has none, as in the card), and the word it shows while busy.
const VARIANTS: readonly (readonly [Variant, string, MaterialIconName | undefined, string])[] = [
  [
    "primary",
    "Start Winnie",
    "play_arrow",
    "Starting…",
  ],
  [
    "secondary",
    "Share",
    "share",
    "Sharing…",
  ],
  ["won", "Mark won", "check", "Marking…"],
  [
    "pinned",
    "Create Winnie",
    "add",
    "Creating…",
  ],
  [
    "danger",
    "Delete",
    "delete",
    "Deleting…",
  ],
  [
    "ghost",
    "Cancel",
    undefined,
    "Cancelling…",
  ],
];

type Props = Record<string, unknown>;

/** The six variants, each with its own label, icon and busy word; `extra` is the state a story forces. */
function variants(args: Spied, extra: (variant: Variant) => Props = () => ({})) {
  return VARIANTS.map(([variant, label, icon, busyLabel]) => labelled(variant, h(UiButton, {
    variant,
    icon,
    busyLabel,
    onClick: args.onClick,
    ...extra(variant),
  }, () => label)));
}

interface Spied {
  onClick: Mock;
  onSave: Mock;
  onSubmit: Mock;
}
const spied = (args: unknown) => args as Spied;

const SIZES = [
  ["sm", 38, 22],
  ["md", 50, 22],
  ["lg", 62, 30],
] as const;

// The longest label there is today, at each size, plain and busy, inside the narrowest screen's width.
const LONGEST = "Sign in with Discord";

describe("UI/Button", () => {
  it("default", async () => {
    const args = {
      onClick: vi.fn(),
      onSave: vi.fn(),
      onSubmit: vi.fn(),
    };
    const canvasElement = await mount(() => page("Button", ...variants(spied(args)), labelled("href", h(UiButton, {
      variant: "primary",
      href: "#winnies",
      trailingIcon: "expand_more",
    }, () => "Open Winnies"))), {
      motion: {},
    });
    for (const [, label] of VARIANTS) {
      const button = await findButton(canvasElement, label);
      // The icon is aria-hidden, so the name is the label alone: "Start Winnie", never "Start Winnie play_arrow".
      expect(button).toHaveAccessibleName(label);
      expect(button.tagName).toBe("BUTTON");
      expect(button).toHaveAttribute("type", "button");
    }
    const link = await within(canvasElement).findByRole("link", { name: "Open Winnies" });
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "#winnies");
    expect(link).not.toHaveAttribute("type");
  });

  it("sizes", async () => {
    const args = {
      onClick: vi.fn(),
      onSave: vi.fn(),
      onSubmit: vi.fn(),
    };
    const canvasElement = await mount(() => page("Button sizes", ...SIZES.map(([size]) => labelled(size, row(
      h(UiButton, { variant: "primary", size, onClick: spied(args).onClick }, () => "Label"),
      h(UiButton, { variant: "primary", size, icon: "play_arrow" }, () => "Leading"),
      h(UiButton, { variant: "secondary", size, trailingIcon: "expand_more" }, () => "Trailing"),
      h(UiButton, {
        variant: "secondary",
        size,
        icon: "share",
        trailingIcon: "expand_more",
      }, () => "Both"),
    )))), {
      motion: {},
    });
    // Workspace: the heights are the tokens' (--btn-h-sm, --btn-h, --btn-h-lg) and the icons are `md` in sm and md,
    // `xl` in lg (the reference's `.w-btn--lg .w-ico`).
    await withDialect(null, async () => {
      for (const [size, height, icon] of SIZES) {
        const panel = (await within(canvasElement).findByText(size)).parentElement!.parentElement!;
        const buttons = within(panel).getAllByRole("button");
        expect(buttons).toHaveLength(4);
        for (const button of buttons) {
          expect(button.getBoundingClientRect().height).toBe(height);
          for (const svg of button.querySelectorAll("svg"))
            expect(getComputedStyle(svg).width).toBe(`${icon}px`);
        }
        // Icon placement: leading comes before the label, trailing after it.
        const [label, leading, trailing, both] = buttons as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
        expect(label.querySelectorAll("svg")).toHaveLength(0);
        expect(leading.firstElementChild?.tagName.toLowerCase()).toBe("svg");
        expect(trailing.lastElementChild?.tagName.toLowerCase()).toBe("svg");
        expect(both.querySelectorAll("svg")).toHaveLength(2);
      }
    });
  });

  it("hover", async () => {
    const args = {
      onClick: vi.fn(),
      onSave: vi.fn(),
      onSubmit: vi.fn(),
    };
    const canvasElement = await mount(() => page("Button hover", ...variants(spied(args), () => ({ class: "is-hover" }))), {
      motion: {},
    });
    const buttons = await Promise.all(VARIANTS.map(([, label]) => findButton(canvasElement, label)));
    const [primary, , , , , ghost] = buttons as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];

    // Reduced first: the token is zero, so there is no lift, and `--dur-hover` is zero, so the change to it starts no
    // transition.
    await withMotion("reduce", async () => {
      await settled();
      expect(getComputedStyle(primary).translate).toBe("0px");
      expect(animations()).toHaveLength(0);
    });

    await withMotion("full", async () => {
      // Workspace: the lift is half of `--hover-lift`, -2px (R01).
      await withDialect(null, async () => {
        await settled();
        for (const button of buttons.slice(0, 5)) {
          expect(getComputedStyle(button).translate).toBe("0px -2px");
          expect(getComputedStyle(button).rotate).toBe("none");
        }
        // Ghost is the one variant that changes colour on hover instead of lifting.
        expect(getComputedStyle(ghost).translate).toBe("none");
        expect(getComputedStyle(ghost).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
      });

      // Broadcast sets `--hover-lift: 0` (the token): no lift, and no code for it.
      await withDialect("broadcast", async () => {
        await settled();
        expect(getComputedStyle(primary).translate).toBe("0px");
      });

      await withDialect("showcase", async () => {
        await settled();
        expect(getComputedStyle(primary).translate).toBe("0px -4px");
        expect(getComputedStyle(primary).rotate).toBe("-1deg");
      });
    });
    await finish(canvasElement);
  });

  it("active", async () => {
    const args = {
      onClick: vi.fn(),
      onSave: vi.fn(),
      onSubmit: vi.fn(),
    };
    const canvasElement = await mount(() => page("Button active", ...variants(spied(args), () => ({ class: "is-active" }))), {
      motion: {},
    });
    const buttons = await Promise.all(VARIANTS.map(([, label]) => findButton(canvasElement, label)));
    await withDialect(null, async () => {
      await settled();
      for (const button of buttons.slice(0, 5)) {
        // The press collapses the lip: it moves down by the lip less 1px (R02), 6px at md.
        expect(getComputedStyle(button).translate).toBe("0px 5px");
        expect(getComputedStyle(button).boxShadow).not.toContain("inset");
      }
      const ghost = buttons[5]!;
      expect(getComputedStyle(ghost).translate).toBe("none");
      expect(getComputedStyle(ghost).boxShadow).not.toBe("none");
    });
    await finish(canvasElement);
  });

  // Minimal (spec #653, the kit's "Minimal" block): no clay. The lip is a 1px line inside the edge in its colour, the press
  // is a darker fill that does not sink, and nothing lifts.
  it("minimal", async () => {
    const args = {
      onClick: vi.fn(),
      onSave: vi.fn(),
      onSubmit: vi.fn(),
    };
    const canvasElement = await mount(() => page(
      "Button in Minimal",
      ...variants(spied(args)),
      labelled("active", h(UiButton, { variant: "primary", class: "is-active" }, () => "Pressed")),
      labelled("disabled", h(UiButton, { variant: "primary", disabled: true }, () => "Off")),
    ), {
      motion: {},
      globals: { look: "minimal" },
    });
    const buttons = await Promise.all(VARIANTS.slice(0, 5).map(([, label]) => findButton(canvasElement, label)));
    await settled();
    for (const button of buttons) {
      expect(getComputedStyle(button).boxShadow).toMatch(/0px 0px 0px 1px inset$/);
      expect(getComputedStyle(button).translate).toBe("none");
    }
    const pressed = await findButton(canvasElement, "Pressed");
    expect(getComputedStyle(pressed).translate).toBe("none");
    expect(getComputedStyle(pressed).boxShadow).toMatch(/0px 0px 0px 1px inset$/);
    expect(getComputedStyle(pressed).filter).toBe("brightness(0.92)");
    expect(getComputedStyle(await findButton(canvasElement, "Off")).boxShadow).toMatch(/0px 0px 0px 1px inset$/);
    await finish(canvasElement);
  });

  it("focus", async () => {
    const args = {
      onClick: vi.fn(),
      onSave: vi.fn(),
      onSubmit: vi.fn(),
    };
    const canvasElement = await mount(() => page("Button focus", ...variants(spied(args), () => ({ class: "is-focus" }))), {
      motion: {},
    });
    // The forced ring (`is-focus`) is the same as the real one: both are checked.
    const buttons = await Promise.all(VARIANTS.map(([, label]) => findButton(canvasElement, label)));
    for (const button of buttons)
      expectHalo(button);
    // A clay button's ring takes its lip in, so it reaches further down than up; a ghost button has no lip.
    expect(haloOf(buttons[0]!)!.reach.bottom).toBeGreaterThan(6);
    expect(haloOf(buttons.at(-1)!)!.reach.bottom).toBe(6);

    const first = buttons[0]!;
    first.classList.remove("is-focus");
    const before = first.getBoundingClientRect();
    // Tab, so the focus is keyboard-driven and `:focus-visible` matches.
    await userEvent.tab();
    expect(first).toHaveFocus();
    expect(first.matches(":focus-visible")).toBe(true);
    expectHalo(first);
    // The ring is drawn outside the flow: focusing moves nothing.
    expect(first.getBoundingClientRect().toJSON()).toEqual(before.toJSON());
    // R32: the ring is never animated, so neither `outline` nor `all` is a transitioned property.
    expect(getComputedStyle(first).transitionProperty).not.toMatch(/outline|\ball\b/);
    await finish(canvasElement);
  });

  it("disabled", async () => {
    const args = {
      onClick: vi.fn(),
      onSave: vi.fn(),
      onSubmit: vi.fn(),
    };
    const canvasElement = await mount(() => page("Button disabled", ...variants(spied(args), () => ({ disabled: true }))), {
      motion: {},
    });
    const spy = spied(args).onClick;
    spy.mockClear();
    const buttons = await Promise.all(VARIANTS.map(([, label]) => findButton(canvasElement, label)));
    for (const button of buttons) {
      expect(button).toBeDisabled();
      expect(getComputedStyle(button).opacity).toBe("0.45");
      // Off with no line to say why: the clay arrow, and the not-allowed is only for one that does (#726).
      expect(getComputedStyle(button).cursor).toMatch(/cursor-arrow\.png.* auto$/);
      expect(getComputedStyle(button).translate).toBe("none");
      await userEvent.click(button);
    }
    await userEvent.keyboard(" ");
    await userEvent.tab();
    expect(buttons.includes(document.activeElement as HTMLElement)).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  it("busy", async () => {
    const args = {
      onClick: vi.fn(),
      onSave: vi.fn(),
      onSubmit: vi.fn(),
    };
    const canvasElement = await mount(() => page(
      "Button busy",
      ...variants(spied(args), () => ({ busy: true })),
      // Without a busy word the normal label stays.
      labelled("busy, no busyLabel", h(UiButton, { variant: "secondary", icon: "share", busy: true }, () => "Save changes")),
    ), {
      motion: {},
    });
    const spy = spied(args).onClick;
    spy.mockClear();

    // Reduced first: the end state is the still icon and the word, and nothing is started.
    await expectQuietAfter(async () => {
      for (const [, , , busyLabel] of VARIANTS) {
        const button = await findButton(canvasElement, busyLabel);
        expect(iconOf(button)).not.toBeNull();
      }
    });

    for (const [, label, , busyLabel] of VARIANTS) {
      const button = await findButton(canvasElement, busyLabel);
      expect(button).toHaveAttribute("aria-busy", "true");
      // A busy button stays focusable: it is not `disabled`.
      expect(button).not.toBeDisabled();
      expect(button).toHaveAccessibleName(busyLabel);
      expect(within(canvasElement).queryByRole("button", { name: label })).toBeNull();
      expect(getComputedStyle(button).cursor).toMatch(/cursor-progress\.png.* progress$/);
      expect(getComputedStyle(button).translate).toBe("none");
    }
    // No busy word: the label stays.
    const plain = await findButton(canvasElement, "Save changes");
    expect(plain).toHaveAttribute("aria-busy", "true");
    expect(plain).toHaveAccessibleName("Save changes");

    await withMotion("full", async () => {
      // R35: the spinner turns on the engine's `spin` loop, one animation on the icon.
      await waitFor(() => expect(iconOf(plain)!.getAnimations().filter(a => a.playState === "running")).toHaveLength(1));
      expect(iconOf(plain)!.getAnimations()).toHaveLength(1);
      freezeSpinners(canvasElement);
    });
    expect(spy).not.toHaveBeenCalled();
    await finish(canvasElement);
  });

  it("longest", async () => {
    const args = {
      onClick: vi.fn(),
      onSave: vi.fn(),
      onSubmit: vi.fn(),
    };
    const canvasElement = await mount(() => h("section", {
      "aria-label": "Button longest label",
      "style": "display:flex;flex-direction:column;align-items:flex-start;gap:16px;padding:24px",
    }, [
      h("h1", { style: `${headingCss};font-size:var(--text-4xl)` }, "Button longest"),
      h("div", {
        "data-narrow": "",
        "style": "box-sizing:border-box;width:390px;max-width:100%;display:flex;flex-direction:column;align-items:flex-start;"
          + "gap:12px;padding:16px;background:var(--color-surface);border-radius:var(--radius-xl)",
      }, (["sm", "md", "lg"] as const).flatMap(size => [
        h(UiButton, { variant: "primary", size, onClick: spied(args).onClick }, () => LONGEST),
        h(UiButton, {
          variant: "primary",
          size,
          busy: true,
          busyLabel: "Signing in…",
        }, () => LONGEST),
      ])),
    ]), {
      motion: {},
    });
    const narrow = canvasElement.querySelector<HTMLElement>("[data-narrow]")!;
    await within(canvasElement).findAllByRole("button", { name: LONGEST });
    await withDialect(null, async () => {
      for (const button of within(narrow).getAllByRole("button")) {
        // One line: the height is the token's and the label is not wider than the box that holds it.
        expect([38, 50, 62]).toContain(button.getBoundingClientRect().height);
        expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
      }
      expect(narrow.scrollWidth).toBeLessThanOrEqual(narrow.clientWidth);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
    });
    await finish(canvasElement);
  });

  it("pressing", async () => {
    const args = {
      onClick: vi.fn(),
      onSave: vi.fn(),
      onSubmit: vi.fn(),
    };
    const canvasElement = await mount({
      setup() {
        const busy = ref(false);
        const spy = spied(args);
        return () => page(
          "Button pressing",
          labelled("idle", h(UiButton, {
            variant: "primary",
            icon: "play_arrow",
            onClick: spy.onClick,
          }, () => "Press")),
          // Stateful: a press makes it busy for a moment, as a save does.
          labelled("stateful", h(UiButton, {
            variant: "secondary",
            icon: "share",
            busy: busy.value,
            busyLabel: "Saving…",
            onClick: (e: MouseEvent) => {
              spy.onSave(e);
              busy.value = true;
              setTimeout(() => {
                busy.value = false;
              }, 2500);
            },
          }, () => "Save")),
          labelled("submit", h("form", {
            style: "display:flex;gap:16px",
            onSubmit: (e: Event) => {
              e.preventDefault();
              spy.onSubmit(e);
            },
          }, [
            h(UiButton, { variant: "primary", type: "submit" }, () => "Send"),
            h(UiButton, {
              variant: "primary",
              type: "submit",
              busy: true,
              busyLabel: "Sending…",
            }, () => "Send again"),
          ])),
          labelled("href", row(
            h(UiButton, {
              variant: "secondary",
              href: "#busy-link",
              busy: true,
              busyLabel: "Opening…",
            }, () => "Open"),
            h(UiButton, { variant: "secondary", href: "#disabled-link", disabled: true }, () => "Closed"),
          )),
        );
      },
    }, {
      motion: {},
    });
    const { onClick, onSave, onSubmit } = spied(args);
    onClick.mockClear();
    onSave.mockClear();
    onSubmit.mockClear();

    const press = await findButton(canvasElement, "Press");
    const save = await findButton(canvasElement, "Save");

    // A hover lifts it where the device hovers, and a tap on a phone leaves no lift.
    await step("a hover lifts it only on a device that can hover", () => expectHoverGuarded(press));

    // The animations that act on one button or its icon, whatever the rest of the page runs.
    const on = (el: HTMLElement) => animations().filter(a => el.contains((a.effect as KeyframeEffect | null)?.target ?? null));

    // Reduced first: a finished full-motion animation stays in the document and would fail the quiet check.
    await step("reduced: a click, a hover and a busy render start nothing", async () => {
      await expectQuietAfter(async () => {
        await userEvent.click(press);
        press.classList.add("is-hover");
        await frames();
        press.classList.remove("is-hover");
        await userEvent.click(save);
        await waitFor(() => expect(save).toHaveAttribute("aria-busy", "true"));
        // Static: the icon and the word, no loop.
        expect(save).toHaveAccessibleName("Saving…");
        expect(iconOf(save)).not.toBeNull();
      });
      expect(onClick).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(save).not.toHaveAttribute("aria-busy", "true"), { timeout: 5000 });
      expect(save).toHaveAccessibleName("Save");
    });

    await step("full motion: a click plays the jelly on the button", () => withMotion("full", async () => {
      onClick.mockClear();
      expect(on(press)).toHaveLength(0);
      await userEvent.click(press);
      await waitFor(() => expect(on(press)).toHaveLength(1));
      expect((on(press)[0]!.effect as KeyframeEffect).target).toBe(press);
      expect(onClick).toHaveBeenCalledTimes(1);
      await on(press)[0]!.finished;
      await frames();
    }));

    await step("busy ignores clicks, Enter, Space and submit, and stays focusable", () => withMotion("full", async () => {
      onSave.mockClear();
      await userEvent.click(save);
      await waitFor(() => expect(save).toHaveAttribute("aria-busy", "true"));
      expect(onSave).toHaveBeenCalledTimes(1);
      // R35: the spinner is one running animation, the engine's `spin` loop.
      await waitFor(() => expect(iconOf(save)!.getAnimations().filter(a => a.playState === "running")).toHaveLength(1));
      await waitFor(() => expect(on(save).filter(a => a.playState === "running")).toHaveLength(1));
      expect(save).not.toBeDisabled();
      expect(save).toHaveAccessibleName("Saving…");

      save.focus();
      expect(save).toHaveFocus();
      await userEvent.click(save);
      await userEvent.keyboard("{Enter}");
      await userEvent.keyboard(" ");
      expect(onSave).toHaveBeenCalledTimes(1);
      // No press, no jelly: only the spinner runs.
      expect(on(save)).toHaveLength(1);

      // A busy submit button does not submit its form; an idle one does.
      const submit = await findButton(canvasElement, "Sending…");
      expect(submit).toHaveAttribute("aria-busy", "true");
      await userEvent.click(submit);
      submit.focus();
      await userEvent.keyboard("{Enter}");
      expect(onSubmit).not.toHaveBeenCalled();
      await userEvent.click(await findButton(canvasElement, "Send"));
      expect(onSubmit).toHaveBeenCalledTimes(1);

      await waitFor(() => expect(save).not.toHaveAttribute("aria-busy", "true"), { timeout: 5000 });
      expect(save).toHaveAccessibleName("Save");
    }));

    // A busy or disabled `href` button is a link that goes nowhere.
    const before = location.hash;
    const busyLink = await within(canvasElement).findByRole("link", { name: "Opening…" });
    const closedLink = await within(canvasElement).findByRole("link", { name: "Closed" });
    for (const link of [busyLink, closedLink]) {
      expect(link).toHaveAttribute("aria-disabled", "true");
      await userEvent.click(link);
      link.focus();
      await userEvent.keyboard("{Enter}");
      expect(location.hash).toBe(before);
    }
    expect(busyLink).toHaveAttribute("aria-busy", "true");

    await finish(canvasElement);
  });
});
