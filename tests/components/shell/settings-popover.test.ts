import type { Mock } from "vitest";
import type { Language, Look, ThemePreference } from "../../../shared/constants";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import AppNav from "../../../app/components/app-nav.vue";
import LandingNav from "../../../app/components/landing/landing-nav.vue";
import { expectPopoverClosed, finish, parkPointer, settled } from "../support/component-checks";
import { i18n } from "../support/i18n";
import { revealMark, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { CURRENT_WINNIE, OWNER, SHARE_URL, WINNIES } from "../support/shell-fixtures";
import { expectInfoPopover } from "../support/tooltip";

// The settings popover (spec #483; the theme popover of #397, #171, #186 item 7 and #326 decision 2 before it): the nav's
// cog, named "Settings", opens the Preference's four groups: R2's three-way theme switch, the Look (spec #653, frame
// 26h: Kawaii or Minimal, under the theme), the Reduce motion switch and the language, each language named in itself.
// On a Showcase page the Look's word carries an ⓘ that says the page stays Kawaii (#796). The tests run in both Looks (`look:minimal`). A theme pick plays the reveal and the page swaps inside it (the nav
// reports the theme then); a language pick turns the page's words in place; the popover stays open through both. It closes on a press outside, on Esc with the focus back
// on the button, when the focus leaves it, and on a page change, which the container (`app-header.vue`) signals through
// the nav's exposed `closePopovers()`. The page is the nav as the top of the Workspace, its state held here as the
// container holds `usePreference()` in the app; the page's own theme stays the variant's, so the pictures do not move.

type Spy = Mock<(...args: unknown[]) => unknown>;
interface Spied { onTheme: Spy; onMotion: Spy; onLanguage: Spy; onLook: Spy }
const spied = (args: unknown) => args as Spied;

/** What the page starts with, and what a test's state is put back to. */
interface Start {
  theme?: ThemePreference;
  reduceMotion?: boolean;
  deviceReducesMotion?: boolean;
  language?: Language;
  /** The Look chosen. */
  look?: Look;
  /** The nav's form. */
  form?: "owner" | "signed-out";
}

/** The nav the last render drew, for the page change. */
let nav: { closePopovers: () => void } | null = null;

/**
 * The top of the Workspace: the nav, holding the Preference the way its container does.
 *
 * @param title the landmark's name
 * @param args the test's spies
 * @param start the Preference and the form
 * @returns the page
 */
function workspaceTop(title: string, args: unknown, start: Start = {}) {
  const theme = ref<ThemePreference>(start.theme ?? "system");
  const reduceMotion = ref(start.reduceMotion ?? false);
  // The page's language is vue-i18n's locale, as in the app, where the Preference tells the i18n module. `mount` puts it
  // back to the variant's before the next part.
  const language = ref<Language>(start.language ?? "en");
  i18n.global.locale.value = language.value;
  const look = ref<Look>(start.look ?? "kawaii");
  const owner = (start.form ?? "owner") === "owner";
  return () => h("div", {
    "role": "region",
    "aria-label": title,
    "style": "box-sizing:border-box;width:100%;min-height:420px;padding:24px 32px",
  }, [
    h("h1", { class: "sr-only" }, title),
    h(AppNav, {
      ref: (el: unknown) => (nav = el as typeof nav),
      form: start.form ?? "owner",
      themePreference: theme.value,
      systemTheme: "dark",
      reduceMotion: reduceMotion.value,
      deviceReducesMotion: start.deviceReducesMotion ?? false,
      language: language.value,
      look: look.value,
      ...(owner
        ? {
            user: OWNER,
            winnies: WINNIES,
            currentWinnie: CURRENT_WINNIE,
            shareUrl: SHARE_URL,
          }
        : {}),
      onTheme: (next: ThemePreference) => {
        theme.value = next;
        spied(args).onTheme(next);
      },
      onMotion: (next: boolean) => {
        reduceMotion.value = next;
        spied(args).onMotion(next);
      },
      onLanguage: (next: Language) => {
        language.value = next;
        i18n.global.locale.value = next;
        spied(args).onLanguage(next);
      },
      onLook: (next: Look) => {
        look.value = next;
        spied(args).onLook(next);
      },
    }),
  ]);
}

/**
 * The top of the Landing, a Showcase page: its nav, holding the Preference as the Landing's container does. The page
 * stays Kawaii whatever the Look chosen (the test pins the Look in force).
 *
 * @param title the landmark's name
 * @param args the test's spies
 * @param start the Look chosen
 * @returns the page
 */
function landingTop(title: string, args: unknown, start: Pick<Start, "look"> = {}) {
  const look = ref<Look>(start.look ?? "kawaii");
  // The nav is the page's banner, so it stands at the top level, as on the Landing, with the page's heading after it.
  return () => h("div", {
    style: "box-sizing:border-box;width:100%;min-height:520px;padding:24px 32px",
  }, [
    h(LandingNav, {
      path: "/",
      current: null,
      themePreference: "light",
      systemTheme: "light",
      reduceMotion: false,
      deviceReducesMotion: false,
      language: "en",
      look: look.value,
      onLook: (next: Look) => {
        look.value = next;
        spied(args).onLook(next);
      },
    }),
    h("main", [
      h("h1", { class: "sr-only" }, title),
    ]),
  ]);
}

const NAME = /^(?:Settings|Einstellungen)$/;
const triggerOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole("button", { name: NAME });
const popoverOf = (canvasElement: HTMLElement) => within(canvasElement).queryByRole("group", { name: NAME });
const switchOf = (scope: HTMLElement) => within(scope).getByRole("switch", { name: "Reduce motion" });
function checkedOf(group: HTMLElement) {
  return within(group).getAllByRole("radio", { checked: true }).map(radio => radio.textContent?.trim());
}

/** Opens the settings popover with its cog and waits for R04 to end. */
async function openSettings(canvasElement: HTMLElement) {
  await userEvent.click(triggerOf(canvasElement));
  const group = await within(canvasElement).findByRole("group", { name: NAME });
  await settled();
  return group;
}

function expectClosed(canvasElement: HTMLElement) {
  return expectPopoverClosed(
    triggerOf(canvasElement),
    () => popoverOf(canvasElement),
  );
}

describe("Shell/Settings popover", {
  tags: ["look:minimal"],
}, () => {
  it("open", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    const canvasElement = await mount(workspaceTop("Settings popover", args), { motion: {} });
    const trigger = triggerOf(canvasElement);
    // A cog named "Settings"; a disclosure, not a menu or a dialog.
    expect(trigger).toHaveAccessibleName("Settings");
    expect(trigger).not.toHaveAttribute("aria-haspopup");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    // Open: the four groups in the hand-off's order (26h): the theme's three choices with the focus on the checked one,
    // the Look under it, Kawaii by default, Reduce motion off, and the language, each named in itself.
    const group = await openSettings(canvasElement);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(within(group).getAllByRole("radiogroup").map(radiogroup => radiogroup.getAttribute("aria-label")))
      .toEqual(["Theme", "Look", "Language"]);
    const themes = within(group).getByRole("radiogroup", { name: "Theme" });
    const radios = within(themes).getAllByRole("radio");
    expect(radios.map(r => r.textContent?.trim())).toEqual(["Light", "Dark", "System"]);
    // "Theme" stands above Light, Dark and System, as "Look" does above its two, so the two choices don't blur.
    const themeLabel = within(group).getByText("Theme");
    expect(themeLabel).toBeVisible();
    expect(themeLabel.getBoundingClientRect().bottom).toBeLessThanOrEqual(themes.getBoundingClientRect().top);
    const lookLabel = within(group).getByText("Look");
    expect(lookLabel.getBoundingClientRect().top).toBeGreaterThanOrEqual(themes.getBoundingClientRect().bottom);
    const looks = within(group).getByRole("radiogroup", { name: "Look" });
    expect(within(looks).getAllByRole("radio").map(r => r.textContent?.trim())).toEqual(["Kawaii", "Minimal"]);
    // Winniebert with his headband for Kawaii, the outlined circle for Minimal (#822).
    const [kawaiiRadio, minimalRadio] = within(looks).getAllByRole("radio");
    expect(kawaiiRadio!.querySelector("[data-look-picture] svg[data-figure=\"locked-in\"]")).not.toBeNull();
    expect(minimalRadio!.querySelector("[data-look-picture] svg:not([data-figure])")).not.toBeNull();
    // In the app the Look holds on the page, so no line says otherwise.
    expect(looks).not.toHaveAccessibleDescription();
    const languages = within(group).getByRole("radiogroup", { name: "Language" });
    expect(within(languages).getAllByRole("radio").map(r => r.textContent?.trim())).toEqual(["English", "Deutsch"]);
    expect(checkedOf(group)).toEqual(["System", "Kawaii", "English"]);
    expect(within(group).getByRole("radio", { name: "System" })).toHaveFocus();
    const motion = switchOf(group);
    expect(motion).toHaveAttribute("aria-checked", "false");
    expect(motion).toBeEnabled();
    expect(within(group).queryByText("Your device asks for reduced motion.")).toBeNull();

    // A pick (here without the reveal) is reported and leaves the popover open.
    await withMotion("reduce", async () => {
      await userEvent.click(within(group).getByRole("radio", { name: "Dark" }));
      expect(spied(args).onTheme).toHaveBeenLastCalledWith("dark");
      expect(popoverOf(canvasElement)).not.toBeNull();
      await waitFor(() => expect(checkedOf(group)).toEqual(["Dark", "Kawaii", "English"]));

      // Arrow keys pick too.
      await userEvent.keyboard("{ArrowRight}");
      expect(spied(args).onTheme).toHaveBeenLastCalledWith("system");
      await waitFor(() => expect(checkedOf(group)).toEqual(["System", "Kawaii", "English"]));
    });

    // Esc closes it, and the focus is back on the button.
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
    expect(trigger).toHaveFocus();

    // The picture is the open popover.
    await openSettings(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  });

  // On a phone the popover is a sheet; "Theme" stands over its switch there too (#819).
  it("the Theme label above its switch, phone", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    const canvasElement = await mount(workspaceTop("Settings popover, on a phone", args), { motion: {}, viewport: "phone" });
    await userEvent.click(triggerOf(canvasElement));
    const group = await within(document.body).findByRole("group", { name: NAME });
    await settled();
    const themes = within(group).getByRole("radiogroup", { name: "Theme" });
    const themeLabel = within(group).getByText("Theme");
    expect(themeLabel).toBeVisible();
    expect(themeLabel.getBoundingClientRect().bottom).toBeLessThanOrEqual(themes.getBoundingClientRect().top);
    expect(within(group).getByText("Look").getBoundingClientRect().top).toBeGreaterThanOrEqual(themes.getBoundingClientRect().bottom);
    await userEvent.keyboard("{Escape}");
    await parkPointer();
    await finish(canvasElement);
  });

  it("reveal", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    const canvasElement = await mount(workspaceTop("Settings popover, a pick with the reveal", args, { theme: "light" }), { motion: {} });
    await withMotion("full", async () => {
      const group = await openSettings(canvasElement);
      await userEvent.click(within(group).getByRole("radio", { name: "Dark" }));
      // The reveal plays, and the theme is reported a frame later, inside it; the radio and the button show it at once.
      expect(revealMark()).toBe("spread");
      expect(spied(args).onTheme).not.toHaveBeenCalled();
      expect(within(group).getByRole("radio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
      await waitFor(() => expect(spied(args).onTheme).toHaveBeenCalledWith("dark"), { timeout: 3000 });
      await waitFor(() => expect(revealMark()).toBeUndefined(), { timeout: 3000 });
      expect(spied(args).onTheme).toHaveBeenCalledTimes(1);
      // The popover is still open.
      expect(popoverOf(canvasElement)).not.toBeNull();
    });
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
  });

  it("reduce motion", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    const canvasElement = await mount(workspaceTop("Settings popover, Reduce motion", args), { motion: {} });
    const group = await openSettings(canvasElement);
    const motion = switchOf(group);
    await userEvent.click(motion);
    expect(spied(args).onMotion).toHaveBeenLastCalledWith(true);
    await waitFor(() => expect(motion).toHaveAttribute("aria-checked", "true"));
    expect(popoverOf(canvasElement)).not.toBeNull();
    await userEvent.click(motion);
    expect(spied(args).onMotion).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(motion).toHaveAttribute("aria-checked", "false"));
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
  });

  it("device reduces motion", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    const canvasElement = await mount(workspaceTop("Settings popover, the device asks for reduced motion", args, { deviceReducesMotion: true }), { motion: {} });
    const group = await openSettings(canvasElement);
    // On and locked, whatever the Preference says, with the line that says why (#326 decision 2).
    const motion = switchOf(group);
    expect(motion).toHaveAttribute("aria-checked", "true");
    expect(motion).toBeDisabled();
    expect(within(group).getByText("Your device asks for reduced motion.")).toBeVisible();
    expect(motion).toHaveAccessibleDescription("Your device asks for reduced motion.");

    await parkPointer();
    await finish(canvasElement);
  });

  it("choosing language", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    const canvasElement = await mount(workspaceTop("Settings popover, the language", args), { motion: {} });
    const group = await openSettings(canvasElement);
    const languages = within(group).getByRole("radiogroup", { name: "Language" });
    const english = within(languages).getByRole("radio", { name: "English" });
    const deutsch = within(languages).getByRole("radio", { name: "Deutsch" });
    // Each language declares itself, so a screen reader says "Deutsch" as German on an English page.
    expect(english).toHaveAttribute("lang", "en");
    expect(deutsch).toHaveAttribute("lang", "de");
    // The checked one does nothing.
    await userEvent.click(english);
    expect(spied(args).onLanguage).not.toHaveBeenCalled();

    // Deutsch: reported, and the page's words turn German in place, the popover's own and the nav's around it. The
    // popover stays open, and the languages keep their names.
    await userEvent.click(deutsch);
    expect(spied(args).onLanguage).toHaveBeenLastCalledWith("de");
    await waitFor(() => expect(deutsch).toHaveAttribute("aria-checked", "true"));
    expect(popoverOf(canvasElement)).toHaveAccessibleName("Einstellungen");
    expect(triggerOf(canvasElement)).toHaveAccessibleName("Einstellungen");
    expect(within(group).getByRole("radiogroup", { name: "Theme" })).toBeVisible();
    // The label above the switch is „Theme“ in German too, as the Look's is „Look“.
    expect(within(group).getByText("Theme")).toBeVisible();
    expect(within(group).getAllByRole("radio").map(r => r.textContent?.trim()))
      .toEqual([
        "Hell",
        "Dunkel",
        "System",
        "Kawaii",
        "Minimal",
        "English",
        "Deutsch",
      ]);
    expect(within(group).getByRole("switch", { name: "Weniger Bewegung" })).toBeVisible();
    expect(within(group).getByRole("radiogroup", { name: "Sprache" })).toBeVisible();
    expect(within(canvasElement).getByRole("navigation", { name: "Hauptnavigation" })).toBeVisible();
    expect(within(canvasElement).getByRole("button", { name: "Winnie erstellen" })).toBeVisible();
    expect(within(canvasElement).getByRole("button", { name: `Konto, ${OWNER.name}` })).toBeVisible();

    // The picture is the open popover in German.
    await parkPointer();
    await finish(canvasElement);

    // Arrow keys pick too: back to English.
    deutsch.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(spied(args).onLanguage).toHaveBeenLastCalledWith("en");
    await waitFor(() => expect(english).toHaveAttribute("aria-checked", "true"));
    expect(english).toHaveFocus();
    expect(popoverOf(canvasElement)).toHaveAccessibleName("Settings");
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
  });

  it("auf Deutsch from the start", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    // Built as the part mounts, after `mount` has set the variant's language: the page's own Preference has the last word.
    const canvasElement = await mount(defineComponent({
      setup: () => workspaceTop("Einstellungen, Deutsch von Anfang an", args, { language: "de", deviceReducesMotion: true }),
    }), { motion: {} });
    const group = await openSettings(canvasElement);
    expect(checkedOf(group)).toEqual(["System", "Kawaii", "Deutsch"]);
    expect(within(group).getByRole("radiogroup", { name: "Look" })).toBeVisible();
    expect(within(group).getByText("Theme")).toBeVisible();
    const motion = within(group).getByRole("switch", { name: "Weniger Bewegung" });
    expect(motion).toHaveAccessibleDescription("Dein Gerät bittet um weniger Bewegung.");

    await parkPointer();
    await finish(canvasElement);
  });

  it("choosing look", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    const canvasElement = await mount(workspaceTop("Settings popover, the Look", args), { motion: {} });
    const group = await openSettings(canvasElement);
    const looks = within(group).getByRole("radiogroup", { name: "Look" });
    const kawaii = within(looks).getByRole("radio", { name: "Kawaii" });
    const minimal = within(looks).getByRole("radio", { name: "Minimal" });
    // The checked one does nothing.
    await userEvent.click(kawaii);
    expect(spied(args).onLook).not.toHaveBeenCalled();

    // Minimal: reported at once, and the popover stays open.
    await userEvent.click(minimal);
    expect(spied(args).onLook).toHaveBeenLastCalledWith("minimal");
    await waitFor(() => expect(minimal).toHaveAttribute("aria-checked", "true"));
    expect(popoverOf(canvasElement)).not.toBeNull();
    expect(checkedOf(group)).toEqual(["System", "Minimal", "English"]);

    // Arrow keys pick too: back to Kawaii.
    minimal.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(spied(args).onLook).toHaveBeenLastCalledWith("kawaii");
    await waitFor(() => expect(kawaii).toHaveAttribute("aria-checked", "true"));
    expect(kawaii).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
  });

  // Frame 26h: Minimal chosen, the page in Minimal, the popover open.
  it("with Minimal chosen", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    const canvasElement = await mount(workspaceTop("Settings popover, Minimal chosen", args, { look: "minimal", theme: "light" }), {
      motion: {},
      globals: { look: "minimal" },
    });
    const group = await openSettings(canvasElement);
    expect(checkedOf(group)).toEqual(["Light", "Minimal", "English"]);
    expect(within(group).getByRole("radiogroup", { name: "Look" })).not.toHaveAccessibleDescription();
    // Inside the app the Look needs no note, so it has no ⓘ (#796).
    expect(within(group).queryByRole("button", { name: "About Look" })).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  });

  // Frame 26h, on the Landing: the Look is in the cog as everywhere, with an ⓘ beside its word that says the page stays
  // Kawaii, tied to the group (#796). The page itself is Kawaii whatever the variant's Look, as the Showcase layout holds it.
  it("on Showcase page", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    const canvasElement = await mount(landingTop("Settings popover on the Landing, Minimal chosen", args, { look: "minimal" }), {
      motion: {},
      globals: { look: "kawaii" },
    });
    const group = await openSettings(canvasElement);
    const looks = within(group).getByRole("radiogroup", { name: "Look" });
    expect(within(looks).getByRole("radio", { name: "Minimal" })).toHaveAttribute("aria-checked", "true");
    const note = "The Look applies inside the app. This page stays Kawaii.";
    // The note is no line in the menu but the ⓘ beside the Look's word (#796), which still describes the choice.
    const info = within(group).getByRole("button", { name: "About Look" });
    expect(looks).toHaveAccessibleDescription(note);
    await expectInfoPopover(info, note);

    // A choice is reported, as anywhere; the ⓘ stays.
    await userEvent.click(within(looks).getByRole("radio", { name: "Kawaii" }));
    expect(spied(args).onLook).toHaveBeenLastCalledWith("kawaii");
    await waitFor(() => expect(within(looks).getByRole("radio", { name: "Kawaii" })).toHaveAttribute("aria-checked", "true"));
    expect(within(group).getByRole("button", { name: "About Look" })).toBeVisible();
    await userEvent.click(within(looks).getByRole("radio", { name: "Minimal" }));
    await waitFor(() => expect(within(looks).getByRole("radio", { name: "Minimal" })).toHaveAttribute("aria-checked", "true"));

    await parkPointer();
    await finish(canvasElement);
  });

  it("closing", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    const canvasElement = await mount(workspaceTop("Settings popover, closing", args), { motion: {} });
    const trigger = triggerOf(canvasElement);

    // The focus leaving it closes it, and stays where it went: Tab from its last control, the language, goes on to the
    // avatar.
    let group = await openSettings(canvasElement);
    within(group).getByRole("radio", { name: "English" }).focus();
    await userEvent.tab();
    await expectClosed(canvasElement);
    expect(within(canvasElement).getByRole("button", { name: `Account, ${OWNER.name}` })).toHaveFocus();

    // A press outside closes it.
    await openSettings(canvasElement);
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Create Winnie" }));
    await expectClosed(canvasElement);

    // A page change closes it and leaves the focus alone.
    group = await openSettings(canvasElement);
    within(group).getByRole("radio", { name: "System" }).focus();
    nav?.closePopovers();
    await expectClosed(canvasElement);
    expect(trigger).not.toHaveFocus();
  });

  it("signed out", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    const canvasElement = await mount(workspaceTop("Settings popover, signed out", args, { form: "signed-out", theme: "light" }), { motion: {} });
    // A visitor gets the same cog and popover.
    expect(triggerOf(canvasElement)).toHaveAccessibleName("Settings");
    const group = await openSettings(canvasElement);
    expect(checkedOf(group)).toEqual(["Light", "Kawaii", "English"]);
    await withMotion("reduce", async () => {
      await userEvent.click(within(group).getByRole("radio", { name: "Dark" }));
      expect(spied(args).onTheme).toHaveBeenLastCalledWith("dark");
    });
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
  });

  // Frame 08c as specs #384 and #483 have it: the theme and the language are the nav's cog, and the account menu holds
  // only "Signed in as {name}", Profile (#612), Overlay settings (#819) and Sign out (#186 item 7; the handoff's 08c puts the theme and Language in the menu).
  it("frame 08c", async () => {
    const args = {
      onTheme: vi.fn(),
      onMotion: vi.fn(),
      onLanguage: vi.fn(),
      onLook: vi.fn(),
    };
    const canvasElement = await mount(workspaceTop("Frame 08c, the account menu with the settings in the nav", args, { theme: "dark" }), { motion: {} });
    const avatar = within(canvasElement).getByRole("button", { name: `Account, ${OWNER.name}` });
    await userEvent.click(avatar);
    const menu = await within(document.body).findByRole("menu", { name: `Account, ${OWNER.name}` });
    await settled();
    expect(within(menu).getByText(`Signed in as ${OWNER.name}`)).toBeInTheDocument();
    expect(within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim())).toEqual(["Profile", "Overlay settings", "Sign out"]);
    expect(within(menu).queryByRole("radiogroup")).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  });
});
