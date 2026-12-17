import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { finish, openMenu, parkPointer, repaint, settled } from "../support/component-checks";
import { mount } from "../support/mount";
import { expectDockedSheet, expectPhoneRowLines, expectPhoneWidth } from "../support/phone";
import { LOSSES_WINNIE, SAMPLE_WINNIE } from "../support/run-fixtures";
import { workspaceFrame } from "../support/run-frame";
import { OUTSIDE_BUBBLES } from "../support/tooltip";
import { holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

const summaryOf = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-hero]")!;
function addRowOf(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("form", {
    name: t("workspace.add.label"),
  });
}

// The Workspace's run on a phone (#673, spec #165): frames 04-phone, 04b-phone, 06a-phone and 08a-phone at 390 × 844,
// as `app/pages/index.vue` lays them out (`workspaceFrame`). The nav is one row of 44px controls with the picker's
// name; the summary one column; every row three lines; the add row one field under the other; the picker a sheet. From
// 640px up nothing changes, which the desktop frames (`workspace-frames.test.ts`) hold.

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Run/Phone frames", {
  tags: ["frame:workspace"],
}, () => {
  it("04-phone Mid-run", async () => {
    const canvasElement = await mount(workspaceFrame(LOSSES_WINNIE), { motion: MOTION, viewport: "phone" });
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(LOSSES_WINNIE.challenges.length));
    await document.fonts.ready;
    await settled();
    expectPhoneWidth();

    // The nav: one row 70px tall, no Create Winnie, the picker with the Winnie's name.
    const nav = canvas.getByRole("navigation", {
      name: t("nav.main"),
    });
    expect(nav.getBoundingClientRect().height).toBe(70);
    expect(within(nav).queryByRole("button", {
      name: t("nav.createWinnie"),
    })).toBeNull();
    expect(within(nav).getByText(LOSSES_WINNIE.name, OUTSIDE_BUBBLES)).toBeVisible();

    // The summary: one column, the Total Timer's well and Pause Winnie under the name, at the card's width.
    const summary = summaryOf(canvasElement);
    const card = summary.getBoundingClientRect();
    const timer = within(summary).getByRole("timer", {
      name: t("ui.timer.total"),
    }).getBoundingClientRect();
    const pause = within(summary).getByRole("button", {
      name: t("workspace.summary.pause"),
    }).getBoundingClientRect();
    expect(timer.width, "the Total Timer at the card's width").toBeGreaterThan(card.width - 40);
    expect(timer.height).toBe(84);
    expect(pause.top, "Pause Winnie under the Total Timer").toBeGreaterThan(timer.bottom);
    expect(pause.height).toBe(56);

    // Every row: three lines, the Loss button the broken heart and the count only.
    for (const row of canvas.getAllByRole("listitem")) {
      expectPhoneRowLines(row);
      const losses = row.querySelector<HTMLElement>("[data-row-losses] button")!;
      const word = [
        ...losses.querySelectorAll("span"),
      ].find(part => part.children.length === 0 && /\p{L}/u.test(part.textContent ?? ""));
      expect(word, "the word stays in the name only").not.toBeVisible();
    }

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("04b-phone Add row", async () => {
    const canvasElement = await mount(workspaceFrame(SAMPLE_WINNIE), { motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    const row = addRowOf(canvasElement);
    const form = row.getBoundingClientRect();
    const game = within(row).getByRole("combobox", {
      name: t("workspace.fields.game"),
    });
    const spec = within(row).getByRole("combobox", {
      name: t("workspace.fields.winCondition"),
    });
    const add = within(row).getByRole("button", {
      name: t("workspace.add.submit"),
    });
    const die = within(row).getByRole("button", {
      name: t("workspace.add.suggest"),
    }).getBoundingClientRect();
    expect(spec.getBoundingClientRect().top, "Variant under Game").toBeGreaterThan(game.getBoundingClientRect().bottom);
    expect(die.top, "the die beside Add").toBe(add.getBoundingClientRect().top);
    expect(die.right - add.getBoundingClientRect().left, "Add and the die at the full width").toBeGreaterThan(form.width - 40);

    // The keyboard's Next goes from Game to the Variant, and its Done adds.
    expect(game).toHaveAttribute("enterkeyhint", "next");
    expect(spec).toHaveAttribute("enterkeyhint", "done");
    await userEvent.click(game);
    await userEvent.keyboard("Hades{Enter}");
    await waitFor(() => expect(spec).toHaveFocus());
    await userEvent.keyboard("Heat 32{Enter}");
    await waitFor(() => expect(game).toHaveValue(""));

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("06a-phone Rename Winnie", async () => {
    const canvasElement = await mount(workspaceFrame(SAMPLE_WINNIE, {}, { renaming: true }), { motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    const summary = within(summaryOf(canvasElement));
    const input = summary.getByRole("textbox", {
      name: t("workspace.summary.nameLabel"),
    });
    await waitFor(() => expect(input).toHaveFocus());
    // No "Enter saves, Esc cancels" on a phone: Cancel and Save under the field, and the Total Timer steps aside.
    expect(summary.queryByText(t("ui.keys.saveCancel"))).toBeNull();
    expect(summary.getByRole("button", {
      name: t("ui.inlineEdit.cancel"),
    })).toBeVisible();
    expect(summary.getByRole("button", {
      name: t("ui.inlineEdit.save"),
    })).toBeVisible();
    expect(summary.queryByRole("timer", {
      name: t("ui.timer.total"),
    })).toBeNull();
    expect(input).toHaveAttribute("enterkeyhint", "done");

    await parkPointer();
    // The picture keeps the open rename: `finish` would blur it, and a blur saves. The caret is hidden, as its blink
    // would decide the picture.
    input.style.caretColor = "transparent";
    holdStill(canvasElement);
    await settled();
    await repaint(canvasElement);
  });

  it("08a-phone Winnie picker", async () => {
    const canvasElement = await mount(workspaceFrame(SAMPLE_WINNIE), { motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    const nav = within(canvasElement).getByRole("navigation", {
      name: t("nav.main"),
    });
    const picker = within(nav).getByRole("button", {
      name: t("workspace.picker.trigger", { name: SAMPLE_WINNIE.name }),
    });
    const menu = await openMenu(picker);
    await expectDockedSheet(menu);
    // The list, and Create Winnie under it at the sheet's width.
    expect(within(menu).getAllByRole("menuitem").length).toBeGreaterThan(1);
    const create = within(menu).getByRole("menuitem", {
      name: t("nav.createWinnie"),
    });
    expect(create.getBoundingClientRect().width).toBeGreaterThan(300);
    // The sheet is named after its title.
    const sheet = menu.closest<HTMLElement>("[data-sheet-dialog]")!;
    expect(sheet).toHaveAccessibleName(t("workspace.picker.heading"));

    await parkPointer();
    holdStill(canvasElement);
    await settled();
    await repaint(canvasElement);
  });
});
