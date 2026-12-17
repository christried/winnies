import type { Mock } from "vitest";
import type { AddChallengeBody } from "../../../app/utils/add-challenge-form";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import { addRowHarness } from "../support/add-row-harness";
import { finish, parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { added, atChallengeQuota } from "../support/run-fixtures";
import { pageWithoutCaret } from "../support/ui-kit";
import { t } from "../support/words";

interface Spied { onAdd: Mock<(...args: unknown[]) => void> }
/**
 * The row on a test page, as wide as the Workspace's column.
 * @param title the page's heading
 * @param args the test's props, whose `onAdd` records each request
 * @returns the render function
 */
function rowPage(title: string, args: unknown) {
  const spy = (args as Spied).onAdd;
  const Row = addRowHarness(async (body: AddChallengeBody) => {
    spy(body);
    return added(body);
  }, { empty: false });
  return () => pageWithoutCaret(title, h("div", { style: "box-sizing:border-box;width:100%;max-width:1080px" }, [
    h(Row),
  ]));
}
function fieldsOf(canvasElement: HTMLElement) {
  const form = within(canvasElement).getByRole("form", { name: "Add Challenge" });
  const scope = within(form);
  return {
    form,
    game: scope.getByRole("combobox", { name: "Game" }),
    spec: scope.getByRole("combobox", {
      name: t("workspace.fields.winCondition"),
    }),
    counter: scope.getByRole("switch", { name: "Counter" }),
    target: () => scope.queryByRole("spinbutton", { name: "Target" }),
    add: scope.getByRole("button", {
      name: t("workspace.add.submit"),
    }),
  };
}
/**
 * The width of a field's placeholder as drawn, in its own font.
 * @param input the field
 * @returns the placeholder's width in px
 */
function placeholderWidth(input: HTMLInputElement) {
  const style = getComputedStyle(input, "::placeholder");
  const context = document.createElement("canvas").getContext("2d")!;
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return context.measureText(input.placeholder).width;
}
const LONG_GAME = "The Legend of Zelda: Tears of the Kingdom, every shrine and every Korok seed, 100 %";
const LONG_SPEC = "No fast travel, no Zonai devices, three hearts only and every boss beaten in order";

// The add row (#414, 03-components.md `add-challenge-row`): each test ends in one of its states, reached the way an
// Owner reaches it. The form is the product's (`addChallengeForm`); its request is a fixture that records what was sent.
// The full row is frame 09's (`limit-reached.test.ts`); the Challenge Quota's refusal is here (#415).

describe("Run/Add row", () => {
  it("empty", async () => {
    const args = {
      onAdd: vi.fn(),
    };
    const canvasElement = await mount(rowPage("Add row", args), { motion: {} });
    const spy = (args as unknown as Spied).onAdd;
    const f = fieldsOf(canvasElement);
    expect(f.game).toHaveAttribute("placeholder", "Game");
    expect(f.spec).toHaveAttribute("placeholder", t("workspace.fields.winConditionOptional"));
    expect(f.counter).toHaveAttribute("aria-checked", "false");
    expect(f.target()).toBeNull();
    // With the Counter off no room is held for Target: Variant runs up to the switch, 12px from it.
    const gap = f.counter.getBoundingClientRect().left - f.spec.getBoundingClientRect().right;
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThanOrEqual(12);
    // No cap anywhere (#185).
    expect(f.form.textContent).not.toMatch(/50|Limit/);

    // Enter adds, clears the row and leaves the caret in Game for the next one.
    await userEvent.type(f.game, "Elden Ring");
    await userEvent.type(f.spec, "Malenia, no summons{Enter}");
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ game: "Elden Ring", spec: "Malenia, no summons" }));
    await waitFor(() => expect(f.game).toHaveValue(""));
    expect(f.spec).toHaveValue("");
    expect(f.game).toHaveFocus();

    // Add adds as well, and the focus goes back to Game.
    await userEvent.type(f.game, "Hades");
    await userEvent.click(f.add);
    await waitFor(() => expect(spy).toHaveBeenLastCalledWith({ game: "Hades", spec: "" }));
    await waitFor(() => expect(f.game).toHaveFocus());

    await parkPointer();
    await finish(canvasElement);
  });

  it("counter", async () => {
    const args = {
      onAdd: vi.fn(),
    };
    const canvasElement = await mount(rowPage("Add row, Counter on", args), { motion: {} });
    const spy = (args as unknown as Spied).onAdd;
    const f = fieldsOf(canvasElement);

    // The switch brings Target in between Variant and itself, taking its room from Game and Variant, and
    // stays where it was; the add sends it, and the row comes back with the switch off and the room given back.
    const off = f.counter.getBoundingClientRect();
    const gameOff = f.game.getBoundingClientRect().width;
    const specOff = f.spec.getBoundingClientRect().width;
    await userEvent.click(f.counter);
    expect(f.counter).toHaveAttribute("aria-checked", "true");
    const on = f.counter.getBoundingClientRect();
    expect([on.left, on.top]).toEqual([off.left, off.top]);
    const target = f.target()!;
    expect(target).toHaveAttribute("placeholder", "Target");
    expect(target.getBoundingClientRect().right).toBeLessThanOrEqual(on.left);
    expect(target.getBoundingClientRect().left).toBeGreaterThanOrEqual(f.spec.getBoundingClientRect().right);
    expect(f.game.getBoundingClientRect().width).toBeLessThan(gameOff);
    expect(f.spec.getBoundingClientRect().width).toBeLessThan(specOff);

    // About two digits wide, and wider with a longer number, which it never cuts.
    const empty = target.getBoundingClientRect().width;
    await userEvent.type(target, "19");
    expect(target.getBoundingClientRect().width).toBe(empty);
    expect(target.scrollWidth).toBeLessThanOrEqual(target.clientWidth);
    await userEvent.clear(target);
    await userEvent.type(target, "9999");
    expect(target.getBoundingClientRect().width).toBeGreaterThan(empty);
    expect(target.scrollWidth).toBeLessThanOrEqual(target.clientWidth);
    await userEvent.clear(target);
    await userEvent.type(f.game, "Super Mario 64");
    await userEvent.type(target, "120{Enter}");
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ game: "Super Mario 64", spec: "", target: 120 }));
    await waitFor(() => expect(f.counter).toHaveAttribute("aria-checked", "false"));
    expect(f.target()).toBeNull();
    expect([f.counter.getBoundingClientRect().left, f.counter.getBoundingClientRect().top]).toEqual([off.left, off.top]);
    expect(f.game.getBoundingClientRect().width).toBe(gameOff);
    expect(f.spec.getBoundingClientRect().width).toBe(specOff);

    // A Target outside 1 to 9999 is refused on its field.
    await userEvent.click(f.counter);
    await userEvent.type(f.game, "Cuphead");
    await userEvent.type(f.spec, "Expert, every boss");
    await userEvent.type(f.target()!, "0{Enter}");
    const alert = await within(f.form).findByRole("alert");
    expect(alert).toHaveTextContent("Use a whole number from 1 to 9999.");
    await waitFor(() => expect(f.target()).toHaveFocus());
    expect(spy).toHaveBeenCalledTimes(1);

    // The picture: the switch on and a Target that fits.
    await userEvent.clear(f.target()!);
    await userEvent.type(f.target()!, "19");
    expect(within(f.form).queryByRole("alert")).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  });

  it("target field", async () => {
    const args = {
      onAdd: vi.fn(),
    };
    const canvasElement = await mount(rowPage("Add row, Target field", args), { motion: {} });
    const f = fieldsOf(canvasElement);
    const off = f.counter.getBoundingClientRect();
    await userEvent.click(f.counter);
    const target = f.target()! as HTMLInputElement;

    // The placeholder fits inside the well, so it sits centred in it; it is gone as soon as the field has the focus.
    const pad = Number.parseFloat(getComputedStyle(target).paddingLeft) + Number.parseFloat(getComputedStyle(target).paddingRight);
    expect(placeholderWidth(target)).toBeLessThanOrEqual(target.clientWidth - pad);
    expect(getComputedStyle(target, "::placeholder").color).not.toMatch(/rgba\(.*, 0\)|transparent/);
    target.focus();
    expect(getComputedStyle(target, "::placeholder").color).toMatch(/rgba\(.*, 0\)|transparent/);

    // Digits only, four at most, as in the edit card: a letter, a sign, a point and a fifth digit change nothing.
    await userEvent.type(target, "12a-3.45");
    expect(target).toHaveValue(1234);
    await userEvent.clear(target);

    // At every length the field is as far from the Variant as from the switch, and the switch never moves: the
    // width the field gains comes from the fields to its left.
    const widths: number[] = [];
    for (const value of ["7", "19", "120", "9999"]) {
      await userEvent.clear(target);
      await userEvent.type(target, value);
      const spec = f.spec.getBoundingClientRect();
      const field = target.getBoundingClientRect();
      const toggle = f.counter.getBoundingClientRect();
      expect([toggle.left, toggle.top], value).toEqual([off.left, off.top]);
      expect(field.left - spec.right, value).toBeGreaterThan(0);
      expect(toggle.left - field.right, value).toBeCloseTo(field.left - spec.right, 1);
      widths.push(field.width);
    }
    expect(widths[3]).toBeGreaterThan(widths[0]!);

    await userEvent.click(f.counter);
    expect([f.counter.getBoundingClientRect().left, f.counter.getBoundingClientRect().top]).toEqual([off.left, off.top]);

    await parkPointer();
    await finish(canvasElement);
  });

  it("game required", async () => {
    const args = {
      onAdd: vi.fn(),
    };
    const canvasElement = await mount(rowPage("Add row, game required", args), { motion: {} });
    const spy = (args as unknown as Spied).onAdd;
    const f = fieldsOf(canvasElement);

    await userEvent.type(f.spec, "No deaths");
    await userEvent.click(f.add);
    const alert = await within(f.form).findByRole("alert");
    expect(alert).toHaveTextContent("Type a game first, then add it.");
    expect(f.game).toHaveAttribute("aria-invalid", "true");
    expect(f.game).toHaveAccessibleDescription("Type a game first, then add it.");
    await waitFor(() => expect(f.game).toHaveFocus());

    // Spaces only, by Enter, are no game either; the Variant stays.
    await userEvent.type(f.game, "   {Enter}");
    expect(await within(f.form).findByRole("alert")).toHaveTextContent("Type a game first, then add it.");
    expect(f.spec).toHaveValue("No deaths");
    expect(spy).not.toHaveBeenCalled();

    await userEvent.clear(f.game);
    await userEvent.click(f.add);
    await within(f.form).findByRole("alert");
    await parkPointer();
    await finish(canvasElement);
  });

  it("too long", async () => {
    const args = {
      onAdd: vi.fn(),
    };
    const canvasElement = await mount(rowPage("Add row, too long", args), { motion: {} });
    const spy = (args as unknown as Spied).onAdd;
    const f = fieldsOf(canvasElement);

    // The counter shows within 10 characters of 80, and the field takes any length.
    await userEvent.type(f.game, "a".repeat(69));
    expect(within(f.form).queryByText(/\/ 80/)).toBeNull();
    await userEvent.clear(f.game);
    await userEvent.type(f.game, LONG_GAME);
    await userEvent.type(f.spec, LONG_SPEC);
    expect(within(f.form).getByText(`${LONG_GAME.length} / 80`)).toBeVisible();
    expect(within(f.form).getByText(`${LONG_SPEC.length} / 80`)).toBeVisible();

    await userEvent.keyboard("{Enter}");
    const alerts = await within(f.form).findAllByRole("alert");
    expect(alerts.map(a => a.textContent?.trim())).toEqual([
      `Keep it to 80 characters. This one has ${LONG_GAME.length}.`,
      `Keep it to 80 characters. This one has ${LONG_SPEC.length}.`,
    ]);
    expect(spy).not.toHaveBeenCalled();
    await waitFor(() => expect(f.game).toHaveFocus());

    await parkPointer();
    await finish(canvasElement);
  });

  it("challenge Quota", async () => {
    const canvasElement = await mount({
      setup: () => {
        const Row = addRowHarness(atChallengeQuota, { empty: false });
        return () => pageWithoutCaret("Add row, Challenge Quota", h("div", { style: "box-sizing:border-box;width:100%;max-width:1080px" }, [
          h(Row),
        ]));
      },
    }, { motion: {} });
    const f = fieldsOf(canvasElement);

    // The Quota is never shown ahead: the row is open until an add is refused.
    expect(f.game).not.toHaveAttribute("aria-disabled");
    await userEvent.type(f.game, "Hades");
    await userEvent.type(f.spec, "Heat 16 clear{Enter}");

    // The refusal is the row's message, with the wait; what was typed stays, and the row stays enabled.
    const alert = await within(f.form).findByRole("alert");
    expect(alert).toHaveTextContent("You can create 200 Challenges per day. Try again in 3 h 12 min.");
    expect(f.game).toHaveValue("Hades");
    expect(f.spec).toHaveValue("Heat 16 clear");
    expect(f.game).toBeEnabled();
    expect(f.add).toBeEnabled();
    expect(f.game).not.toHaveAttribute("aria-invalid");

    // An edit takes the message away; trying again brings it back.
    await userEvent.type(f.spec, "!");
    expect(within(f.form).queryByRole("alert")).toBeNull();
    await userEvent.click(f.add);
    await within(f.form).findByRole("alert");

    await parkPointer();
    await finish(canvasElement);
  });
});
