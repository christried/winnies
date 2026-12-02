import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import AppNav from "../../app/components/app-nav.vue";
import LiveRegion from "../../app/components/live-region.vue";
import { finish, parkPointer, settled } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { CURRENT_WINNIE, OWNER, SHARE_URL, VERSION, WINNIES } from "../support/shell-fixtures";

// The Share menu (#396, frame 08b; copy from #187 as #189 amends it): a popover dialog under the nav's Share button with
// the Shared View's and the Overlay's address, each with Copy and Open in a new tab. Copy reads "Copied!" for 2 seconds
// and says so in the Workspace's live region; a blocked clipboard selects the address and says the toast's text there. The
// page is the nav as the top of the Workspace, with the live region the default layout renders. The toast itself, and
// that a copy that worked shows none, are checked in the built app (`tests/e2e/share-menu.spec.ts`): `useToast` needs
// the Nuxt globals, which a story file cannot import.

const meta = {
  title: "Shell/Share menu",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const OVERLAY_URL = `${SHARE_URL}/overlay`;

/**
 * The top of the Workspace with the Share menu's trigger: the nav and the live region.
 *
 * @returns the page
 */
function workspaceTop() {
  return h("div", {
    "role": "region",
    "aria-label": "Share menu",
    "style": "box-sizing:border-box;width:100%;min-height:620px;padding:24px 32px",
  }, [
    h("h1", { class: "sr-only" }, "Share menu"),
    h(AppNav, {
      form: "owner",
      version: VERSION,
      themePreference: "system",
      user: OWNER,
      winnies: WINNIES,
      currentWinnie: CURRENT_WINNIE,
      shareUrl: SHARE_URL,
    }),
    h(LiveRegion),
  ]);
}

const triggerOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole("button", { name: "Share" });
const regionOf = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-live-region]")!;

/** Opens the Share menu with its trigger and waits for R04 to end. */
async function openShare(canvasElement: HTMLElement) {
  await userEvent.click(triggerOf(canvasElement));
  const dialog = await within(canvasElement).findByRole("dialog", { name: "Share this Winnie" });
  await settled();
  return dialog;
}

/**
 * Puts a clipboard in place of the browser's for the time of `run`, and the browser's back after.
 *
 * @param clipboard the stand-in, or `undefined` for a browser that has none
 * @param run what happens meanwhile
 */
async function withClipboard(clipboard: unknown, run: () => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
  try {
    await run();
  }
  finally {
    delete (navigator as { clipboard?: unknown }).clipboard;
  }
}

export const Open: Story = {
  render: () => workspaceTop,
  async play({ canvasElement }) {
    const trigger = triggerOf(canvasElement);
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");

    const dialog = await openShare(canvasElement);
    expect(within(dialog).getByText("Both links update live while you play.")).toBeInTheDocument();
    expect(within(dialog).getByText("A read-only page anyone with the link can open.")).toBeInTheDocument();
    expect(within(dialog).getByText("Add it to OBS as a Browser Source at 1920 × 1080.")).toBeInTheDocument();
    expect(within(dialog).getByText(SHARE_URL)).toBeInTheDocument();
    expect(within(dialog).getByText(OVERLAY_URL)).toBeInTheDocument();

    const [viewOpen, overlayOpen] = within(dialog).getAllByRole("link", { name: "Open in a new tab" });
    expect(viewOpen).toHaveAttribute("href", SHARE_URL);
    expect(overlayOpen).toHaveAttribute("href", OVERLAY_URL);
    expect(viewOpen).toHaveAttribute("target", "_blank");
    expect(overlayOpen).toHaveAttribute("target", "_blank");

    // The focus is held inside, in 07-accessibility.md's order: Copy, Open, Copy, Open, and round again.
    const [viewCopy, overlayCopy] = within(dialog).getAllByRole("button", { name: "Copy" });
    expect(viewCopy).toHaveFocus();
    await userEvent.tab();
    expect(viewOpen).toHaveFocus();
    await userEvent.tab();
    expect(overlayCopy).toHaveFocus();
    await userEvent.tab();
    expect(overlayOpen).toHaveFocus();
    await userEvent.tab();
    expect(viewCopy).toHaveFocus();

    // Esc closes it, and the focus is back on Share.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(canvasElement).queryByRole("dialog")).toBeNull());
    expect(trigger).toHaveFocus();

    // The picture is frame 08b: the open menu.
    await openShare(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Copy: Story = {
  render: () => workspaceTop,
  async play({ canvasElement }) {
    const writeText = fn(async (_text: string) => undefined);
    await withClipboard({ writeText }, async () => {
      const dialog = await openShare(canvasElement);
      const [viewCopy] = within(dialog).getAllByRole("button", { name: "Copy" });
      await userEvent.click(viewCopy!);

      // Copied, "Copied!" in place, and the result in the live region.
      expect(writeText).toHaveBeenCalledWith(SHARE_URL);
      await waitFor(() => expect(viewCopy).toHaveTextContent("Copied!"));
      await waitFor(() => expect(regionOf(canvasElement)).toHaveTextContent("Copied!"));

      // Two seconds later it reads Copy again.
      await waitFor(() => expect(viewCopy).toHaveTextContent(/^\s*Copy\s*$/), { timeout: 3000 });

      // The Overlay's Copy copies the Overlay's address.
      const [, overlayCopy] = within(dialog).getAllByRole("button", { name: /^Cop/ });
      await userEvent.click(overlayCopy!);
      expect(writeText).toHaveBeenLastCalledWith(OVERLAY_URL);
      await waitFor(() => expect(overlayCopy).toHaveTextContent("Copied!"));
    });

    await userEvent.keyboard("{Escape}");
    await parkPointer();
    await finish(canvasElement);
  },
};

export const ClipboardBlocked: Story = {
  render: () => workspaceTop,
  async play({ canvasElement }) {
    await withClipboard(undefined, async () => {
      const dialog = await openShare(canvasElement);
      const [, overlayCopy] = within(dialog).getAllByRole("button", { name: "Copy" });
      await userEvent.click(overlayCopy!);

      // The address is selected, and the live region says the toast's text, which names the key to press.
      await waitFor(() => expect(window.getSelection()?.toString()).toBe(OVERLAY_URL));
      const message = "Couldn’t copy, the link is selected, press (Ctrl\\+C|⌘C) yourself or don’t, whatever\\.";
      await waitFor(() => expect(regionOf(canvasElement).textContent?.trim()).toMatch(new RegExp(`^${message}$`)));
      expect(overlayCopy).toHaveTextContent(/^\s*Copy\s*$/);
    });

    await userEvent.keyboard("{Escape}");
    await parkPointer();
    await finish(canvasElement);
  },
};
