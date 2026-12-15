import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import AppNav from "../../../app/components/app-nav.vue";
import LiveRegion from "../../../app/components/live-region.vue";
import { finish, parkPointer, settled, withClipboard } from "../support/component-checks";
import { frames } from "../support/motion-play";
import { mount } from "../support/mount";
import { CURRENT_WINNIE, OWNER, SHARE_URL, WINNIES } from "../support/shell-fixtures";
import { drawnText, expectHidden, expectShown } from "../support/tooltip";

// The Share menu (#396, frame 08b; copy from #187 as #189 amends it): a popover dialog under the nav's Share button with
// the Shared View's and the Overlay's address, each with Copy and Open in a new tab. Copy reads "Copied!" for 2 seconds
// and says so in the Workspace's live region; a blocked clipboard selects the address and says the toast's text there. The
// page is the nav as the top of the Workspace, with the live region the default layout renders. The toast itself, and
// that a copy that worked shows none, are checked in the built app (`tests/e2e/share-menu.spec.ts`): `useToast` needs
// the Nuxt globals, which a test file cannot import.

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

describe("Shell/Share menu", () => {
  it("open", async () => {
    const canvasElement = await mount(workspaceTop, { motion: {} });
    const trigger = triggerOf(canvasElement);
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");

    const dialog = await openShare(canvasElement);
    expect(within(dialog).getByText("Both links update live while you play.")).toBeInTheDocument();
    expect(within(dialog).getByText("A read-only page anyone with the link can open.")).toBeInTheDocument();
    expect(within(dialog).getByText("Add it to OBS as a Browser Source at 1920 × 1080.")).toBeInTheDocument();
    expect(drawnText(dialog, SHARE_URL)).toBeInTheDocument();
    expect(drawnText(dialog, OVERLAY_URL)).toBeInTheDocument();

    const [viewOpen, overlayOpen] = within(dialog).getAllByRole("link", { name: "Open in a new tab" });
    expect(viewOpen).toHaveAttribute("href", SHARE_URL);
    expect(overlayOpen).toHaveAttribute("href", OVERLAY_URL);
    expect(viewOpen).toHaveAttribute("target", "_blank");
    expect(overlayOpen).toHaveAttribute("target", "_blank");

    // Under the Overlay's address, its Owner's Overlay settings (#688), in the same tab.
    const settings = within(dialog).getByRole("link", { name: "Overlay settings" });
    expect(settings).toHaveAttribute("href", "/overlay");
    expect(settings).not.toHaveAttribute("target");

    // The focus is held inside, in 07-accessibility.md's order: Copy, Open, Copy, Open, then Overlay settings (#688), and
    // round again. An address that its field cuts is a stop of its own before its Copy, and its focus shows it whole (#823);
    // the first focus passes it by.
    const [viewCopy, overlayCopy] = within(dialog).getAllByRole("button", { name: "Copy" });
    const viewField = drawnText(dialog, SHARE_URL);
    const overlayField = drawnText(dialog, OVERLAY_URL);
    for (const field of [viewField, overlayField])
      expect(field.scrollWidth, "the address is cut").toBeGreaterThan(field.clientWidth);
    expect(viewCopy).toHaveFocus();
    await userEvent.tab();
    expect(viewOpen).toHaveFocus();
    await userEvent.tab();
    expect(overlayField).toHaveFocus();
    await expectShown(overlayField);
    await userEvent.tab();
    expect(overlayCopy).toHaveFocus();
    await expectHidden(overlayField);
    await userEvent.tab();
    expect(overlayOpen).toHaveFocus();
    await userEvent.tab();
    expect(settings).toHaveFocus();
    await userEvent.tab();
    expect(viewField).toHaveFocus();
    await expectShown(viewField);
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
  });

  it("copy", async () => {
    const canvasElement = await mount(workspaceTop, { motion: {} });
    const writeText = vi.fn(async (_text: string) => undefined);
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
  });

  it("clipboard blocked", async () => {
    const canvasElement = await mount(workspaceTop, { motion: {} });
    await withClipboard(undefined, async () => {
      const dialog = await openShare(canvasElement);
      const [, overlayCopy] = within(dialog).getAllByRole("button", { name: "Copy" });
      await userEvent.click(overlayCopy!);

      // The address is selected. The sticky toast (an alert, the container's) says why; the live region stays silent, so
      // it is announced once.
      await waitFor(() => expect(window.getSelection()?.toString()).toBe(OVERLAY_URL));
      await frames(6);
      expect(regionOf(canvasElement).textContent).not.toContain("Couldn’t copy");
      expect(overlayCopy).toHaveTextContent(/^\s*Copy\s*$/);
    });

    await userEvent.keyboard("{Escape}");
    await parkPointer();
    await finish(canvasElement);
  });
});
