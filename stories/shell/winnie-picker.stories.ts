import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import AppNav from "../../app/components/app-nav.vue";
import WinniePicker from "../../app/components/winnie-picker.vue";
import { finish, parkPointer, settled } from "../support/component-checks";
import { withDialect } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { CURRENT_WINNIE, LONG_NAME_WINNIE, OWNER, SHARE_URL, VERSION, WINNIES } from "../support/shell-fixtures";

// The Winnie picker of #395, frame 08a: the nav's menu of the Owner's Winnies, headed "Your Winnies", each with its
// creation date, a marker when it is Running and a check on the current one, and Create Winnie at the bottom. It only
// draws: the nav's container switches on `update:currentWinnie` and opens the Create Winnie modal on `create`.

const meta = {
  title: "Shell/Winnie Picker",
  decorators: [withMotionSurface],
  args: {
    "onUpdate:currentWinnie": fn(),
    "onCreate": fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Spy = ReturnType<typeof fn>;
interface Spied { "onUpdate:currentWinnie": Spy; "onCreate": Spy }
const spied = (args: unknown) => args as Spied;

const TRIGGER = `Switch Winnie, ${CURRENT_WINNIE.name}`;

/**
 * The picker on a page: a landmark with a heading, the picker at its top left as in the nav.
 *
 * @param title the landmark's name
 * @param args the story's args, the emit spies
 * @returns the page
 */
function page(title: string, args: Record<string, unknown>) {
  return h("div", {
    "role": "region",
    "aria-label": title,
    "style": "box-sizing:border-box;width:100%;min-height:520px;padding:24px 32px",
  }, [
    h("h1", { class: "sr-only" }, title),
    h(WinniePicker, {
      ...args,
      winnies: [...WINNIES],
      currentWinnie: CURRENT_WINNIE,
    }),
  ]);
}

/**
 * Opens the picker with its trigger and waits for its entrance to end.
 *
 * @param canvasElement the story's canvas
 * @returns the trigger and the open menu
 */
async function openPicker(canvasElement: HTMLElement) {
  const trigger = within(canvasElement).getByRole("button", { name: TRIGGER });
  await userEvent.click(trigger);
  const menu = await within(document.body).findByRole("menu", { name: TRIGGER });
  await settled();
  return { trigger, menu };
}

/** The date the picker shows for an ISO timestamp: dd.mm.yy, as the fixtures' dates are 18:00 UTC on the day. */
const created = (iso: string) => `created ${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(2, 4)}`;

export const Open: Story = {
  render: args => () => page("The Winnie picker", args),
  async play({ args, canvasElement }) {
    const { menu } = await openPicker(canvasElement);

    // Headed "Your Winnies", with no count.
    expect(within(menu).getByText("Your Winnies")).toBeInTheDocument();
    expect(menu.textContent).not.toMatch(/Your Winnies\s*·/);

    // Every Winnie, in the store's order, then Create Winnie at the bottom.
    const items = within(menu).getAllByRole("menuitem");
    expect(items).toHaveLength(WINNIES.length + 1);
    WINNIES.forEach((winnie, i) => {
      expect(items[i]).toHaveTextContent(winnie.name);
      expect(items[i]).toHaveTextContent(created(winnie.createdAt));
      // The Running marker, named for a screen reader, only on a Winnie whose Total runs.
      if (winnie.totalRunningSince)
        expect(within(items[i]!).getByText("Running")).toBeInTheDocument();
      else
        expect(within(items[i]!).queryByText("Running")).toBeNull();
    });
    expect(items.at(-1)).toHaveTextContent("Create Winnie");

    // The current one is marked and takes the focus when the menu opens.
    expect(items[0]).toHaveAttribute("aria-current", "true");
    expect(items.filter(item => item.getAttribute("aria-current") === "true")).toHaveLength(1);
    expect(items[0]).toHaveFocus();

    await parkPointer();
    await finish(canvasElement);
    expect(spied(args)["onUpdate:currentWinnie"]).not.toHaveBeenCalled();
  },
};

export const Keys: Story = {
  render: args => () => page("The Winnie picker, by keyboard", args),
  async play({ args, canvasElement }) {
    let { trigger, menu } = await openPicker(canvasElement);
    const items = () => within(menu).getAllByRole("menuitem");

    // Arrows, Home, End and type-ahead.
    await userEvent.keyboard("{ArrowDown}");
    expect(items()[1]).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(items().at(-1)).toHaveFocus();
    await userEvent.keyboard("{Home}");
    expect(items()[0]).toHaveFocus();
    await userEvent.keyboard("c");
    expect(items()[3]).toHaveTextContent("Cozy Sunday");
    expect(items()[3]).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(items()[2]).toHaveFocus();

    // Esc closes it and the focus is back on the trigger; nothing was picked.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    expect(trigger).toHaveFocus();
    expect(spied(args)["onUpdate:currentWinnie"]).not.toHaveBeenCalled();

    // A pick switches to that Winnie.
    ({ trigger, menu } = await openPicker(canvasElement));
    await userEvent.click(within(menu).getByRole("menuitem", { name: /Soulslike marathon/ }));
    expect(spied(args)["onUpdate:currentWinnie"]).toHaveBeenCalledOnce();
    expect(spied(args)["onUpdate:currentWinnie"]).toHaveBeenCalledWith(WINNIES[1]);
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    expect(trigger).toHaveFocus();

    // Picking the current one switches nothing.
    ({ menu } = await openPicker(canvasElement));
    await userEvent.keyboard("{Enter}");
    expect(spied(args)["onUpdate:currentWinnie"]).toHaveBeenCalledOnce();

    // Create Winnie asks for the Create Winnie modal.
    ({ menu } = await openPicker(canvasElement));
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Create Winnie" }));
    expect(spied(args).onCreate).toHaveBeenCalledOnce();
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());

    await parkPointer();
    await finish(canvasElement);
  },
};

export const CutName: Story = {
  render: args => () => page("The Winnie picker, a cut name", args),
  async play({ canvasElement }) {
    const { menu } = await openPicker(canvasElement);
    const tooltips = () => [
      ...document.querySelectorAll<HTMLElement>("[role=\"tooltip\"]"),
    ]
      .filter(tip => tip.matches(":popover-open"));

    // The keyboard's focus on a short name shows no tooltip.
    await userEvent.keyboard("{ArrowDown}");
    expect(within(menu).getByRole("menuitem", { name: /Soulslike marathon/ })).toHaveFocus();
    await settled();
    expect(tooltips()).toHaveLength(0);

    // The 30-character name is cut, and the focus shows it whole. In the Workspace's dialect: under Broadcast no tooltip
    // ever shows (the Overlay has none, R10).
    await withDialect(null, async () => {
      await userEvent.keyboard("{End}{ArrowUp}");
      const long = within(menu).getByRole("menuitem", {
        name: new RegExp(LONG_NAME_WINNIE.name),
      });
      expect(long).toHaveFocus();
      await waitFor(() => expect(tooltips()).toHaveLength(1));
      expect(tooltips()[0]).toHaveTextContent(LONG_NAME_WINNIE.name);

      // Leaving it hides the tooltip.
      await userEvent.keyboard("{ArrowUp}");
      await waitFor(() => expect(tooltips()).toHaveLength(0));
    });

    await userEvent.keyboard("{Escape}");
    await parkPointer();
    await finish(canvasElement);
  },
};

/** Frame 08a: the Workspace's nav across a full page, the picker open on its Winnies. */
export const Frame08a: Story = {
  name: "08a picker",
  parameters: { layout: "fullscreen" },
  args: {
    onSelect: fn(),
    onTheme: fn(),
    onSignIn: fn(),
    onSignOut: fn(),
  },
  render: args => () => h("main", {
    style: "box-sizing:border-box;min-height:100vh;width:100%;padding:24px 32px",
  }, [
    h("h1", { class: "sr-only" }, "Frame 08a, the Winnie picker"),
    h(AppNav, {
      ...args,
      form: "owner",
      version: VERSION,
      themePreference: "system",
      user: OWNER,
      winnies: WINNIES,
      currentWinnie: CURRENT_WINNIE,
      shareUrl: SHARE_URL,
    }),
  ]),
  async play({ args, canvasElement }) {
    const { menu } = await openPicker(canvasElement);
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Create Winnie" }));
    // The nav hands the picker's Create Winnie on as its own `create`.
    expect(spied(args).onCreate).toHaveBeenCalledOnce();
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());

    // The picture is the open picker.
    await openPicker(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};
