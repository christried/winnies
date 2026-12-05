import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { Language, ThemePreference } from "../../shared/constants";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h, ref } from "vue";
import { i18n } from "../../.storybook/i18n";
import AppNav from "../../app/components/app-nav.vue";
import { expectPopoverClosed, finish, parkPointer, settled } from "../support/component-checks";
import { revealMark, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { CURRENT_WINNIE, OWNER, SHARE_URL, WINNIES } from "../support/shell-fixtures";

// The settings popover (spec #483; the theme popover of #397, #171, #186 item 7 and #326 decision 2 before it): the nav's
// cog, named "Settings", opens the Preference's three groups: R2's three-way theme switch, the Reduce motion switch and
// the language, each language named in itself. A theme pick plays the reveal and the page swaps inside it (the nav
// reports the theme then); a language pick turns the page's words in place; the popover stays open through both. It closes on a press outside, on Esc with the focus back
// on the button, when the focus leaves it, and on a page change, which the container (`app-header.vue`) signals through
// the nav's exposed `closePopovers()`. The page is the nav as the top of the Workspace, its state held here as the
// container holds `usePreference()` in the app; the page's own theme stays the variant's, so the pictures do not move.

const meta = {
  title: "Shell/Settings popover",
  decorators: [withMotionSurface],
  args: {
    onTheme: fn(),
    onMotion: fn(),
    onLanguage: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Spy = ReturnType<typeof fn>;
interface Spied { onTheme: Spy; onMotion: Spy; onLanguage: Spy }
const spied = (args: unknown) => args as Spied;

/** What the page starts with, and what a story's state is put back to. */
interface Start {
  theme?: ThemePreference;
  reduceMotion?: boolean;
  deviceReducesMotion?: boolean;
  language?: Language;
  /** The nav's form. */
  form?: "owner" | "signed-out";
}

/** The nav the last render drew, for the page change. */
let nav: { closePopovers: () => void } | null = null;

/**
 * The top of the Workspace: the nav, holding the Preference the way its container does.
 *
 * @param title the landmark's name
 * @param args the story's spies
 * @param start the Preference and the form
 * @returns the page
 */
function workspaceTop(title: string, args: unknown, start: Start = {}) {
  const theme = ref<ThemePreference>(start.theme ?? "system");
  const reduceMotion = ref(start.reduceMotion ?? false);
  // The page's language is vue-i18n's locale, as in the app, where the Preference tells the i18n module. The toolbar's
  // decorator puts it back to the variant's before the next story renders.
  const language = ref<Language>(start.language ?? "en");
  i18n.global.locale.value = language.value;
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
    }),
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

export const Open: Story = {
  render: args => workspaceTop("Settings popover", args),
  async play({ args, canvasElement }) {
    const trigger = triggerOf(canvasElement);
    // A cog named "Settings"; a disclosure, not a menu or a dialog.
    expect(trigger).toHaveAccessibleName("Settings");
    expect(trigger).not.toHaveAttribute("aria-haspopup");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    // Open: the three groups. The theme's three choices with the focus on the checked one, Reduce motion off below
    // them, and the language, each named in itself.
    const group = await openSettings(canvasElement);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const themes = within(group).getByRole("radiogroup", { name: "Theme" });
    const radios = within(themes).getAllByRole("radio");
    expect(radios.map(r => r.textContent?.trim())).toEqual(["Light", "Dark", "Match system"]);
    const languages = within(group).getByRole("radiogroup", { name: "Language" });
    expect(within(languages).getAllByRole("radio").map(r => r.textContent?.trim())).toEqual(["English", "Deutsch"]);
    expect(checkedOf(group)).toEqual(["Match system", "English"]);
    expect(within(group).getByRole("radio", { name: "Match system" })).toHaveFocus();
    const motion = switchOf(group);
    expect(motion).toHaveAttribute("aria-checked", "false");
    expect(motion).toBeEnabled();
    expect(within(group).queryByText("Your device asks for reduced motion.")).toBeNull();

    // A pick (here without the reveal) is reported and leaves the popover open.
    await withMotion("reduce", async () => {
      await userEvent.click(within(group).getByRole("radio", { name: "Dark" }));
      expect(spied(args).onTheme).toHaveBeenLastCalledWith("dark");
      expect(popoverOf(canvasElement)).not.toBeNull();
      await waitFor(() => expect(checkedOf(group)).toEqual(["Dark", "English"]));

      // Arrow keys pick too.
      await userEvent.keyboard("{ArrowRight}");
      expect(spied(args).onTheme).toHaveBeenLastCalledWith("system");
      await waitFor(() => expect(checkedOf(group)).toEqual(["Match system", "English"]));
    });

    // Esc closes it, and the focus is back on the button.
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
    expect(trigger).toHaveFocus();

    // The picture is the open popover.
    await openSettings(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Reveal: Story = {
  render: args => workspaceTop("Settings popover, a pick with the reveal", args, { theme: "light" }),
  async play({ args, canvasElement }) {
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
  },
};

export const ReduceMotion: Story = {
  render: args => workspaceTop("Settings popover, Reduce motion", args),
  async play({ args, canvasElement }) {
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
  },
};

export const DeviceReducesMotion: Story = {
  render: args => workspaceTop("Settings popover, the device asks for reduced motion", args, { deviceReducesMotion: true }),
  async play({ canvasElement }) {
    const group = await openSettings(canvasElement);
    // On and locked, whatever the Preference says, with the line that says why (#326 decision 2).
    const motion = switchOf(group);
    expect(motion).toHaveAttribute("aria-checked", "true");
    expect(motion).toBeDisabled();
    expect(within(group).getByText("Your device asks for reduced motion.")).toBeVisible();
    expect(motion).toHaveAccessibleDescription("Your device asks for reduced motion.");

    await parkPointer();
    await finish(canvasElement);
  },
};

export const ChoosingLanguage: Story = {
  render: args => workspaceTop("Settings popover, the language", args),
  async play({ args, canvasElement }) {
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
    expect(within(group).getByRole("radiogroup", { name: "Design" })).toBeVisible();
    expect(within(group).getAllByRole("radio").map(r => r.textContent?.trim()))
      .toEqual([
        "Hell",
        "Dunkel",
        "Wie das System",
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
  },
};

export const Deutsch: Story = {
  render: args => workspaceTop("Einstellungen, Deutsch von Anfang an", args, { language: "de", deviceReducesMotion: true }),
  async play({ canvasElement }) {
    const group = await openSettings(canvasElement);
    expect(checkedOf(group)).toEqual(["Wie das System", "Deutsch"]);
    const motion = within(group).getByRole("switch", { name: "Weniger Bewegung" });
    expect(motion).toHaveAccessibleDescription("Dein Gerät bittet um weniger Bewegung.");

    await parkPointer();
    await finish(canvasElement);
  },
};

export const Closing: Story = {
  render: args => workspaceTop("Settings popover, closing", args),
  async play({ canvasElement }) {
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
    within(group).getByRole("radio", { name: "Match system" }).focus();
    nav?.closePopovers();
    await expectClosed(canvasElement);
    expect(trigger).not.toHaveFocus();
  },
};

export const SignedOut: Story = {
  render: args => workspaceTop("Settings popover, signed out", args, { form: "signed-out", theme: "light" }),
  async play({ args, canvasElement }) {
    // A visitor gets the same cog and popover.
    expect(triggerOf(canvasElement)).toHaveAccessibleName("Settings");
    const group = await openSettings(canvasElement);
    expect(checkedOf(group)).toEqual(["Light", "English"]);
    await withMotion("reduce", async () => {
      await userEvent.click(within(group).getByRole("radio", { name: "Dark" }));
      expect(spied(args).onTheme).toHaveBeenLastCalledWith("dark");
    });
    await userEvent.keyboard("{Escape}");
    await expectClosed(canvasElement);
  },
};

// Frame 08c as specs #384 and #483 have it: the theme and the language are the nav's cog, and the account menu holds
// only "Signed in as {name}" and Sign out (#186 item 7; the handoff's 08c puts the theme and Language in the menu).
export const Frame08c: Story = {
  render: args => workspaceTop("Frame 08c, the account menu with the settings in the nav", args, { theme: "dark" }),
  async play({ canvasElement }) {
    const avatar = within(canvasElement).getByRole("button", { name: `Account, ${OWNER.name}` });
    await userEvent.click(avatar);
    const menu = await within(document.body).findByRole("menu", { name: `Account, ${OWNER.name}` });
    await settled();
    expect(within(menu).getByText(`Signed in as ${OWNER.name}`)).toBeInTheDocument();
    expect(within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim())).toEqual(["Sign out"]);
    expect(within(menu).queryByRole("radiogroup")).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  },
};
