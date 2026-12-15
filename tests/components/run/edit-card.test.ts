import type { Mock } from "vitest";
import type { VNode } from "vue";
import type { EditFocus } from "../../../app/utils/edit-challenge-form";
import type { FaceMood } from "../../../shared/utils/mood";
import type { EditCardOptions } from "../support/edit-card-harness";
import type { FixtureChallenge } from "../support/run-fixtures";
import type { MenuChoice } from "../support/run-rows";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, shallowRef } from "vue";
import { fakeFetchError } from "../../../tests/support/fetch-error";
import { finish, parkPointer, settled } from "../support/component-checks";
import { cardAccentsStarted, editCardSlot } from "../support/edit-card-harness";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { challengeList, sample } from "../support/run-rows";
import { pageWithoutCaret } from "../support/ui-kit";
import { HoldClock, holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

// The edit card (#419, frames 06b and 06c; 03-components.md `challenge-row` editing): a few rows of the sample Winnie
// that open the card as the Workspace does, by a click on the game, by the menu's Edit, and by Add counter with the
// Target focused. One card at a time: opening another closes the first without saving it. The form is the product's
// (`editChallengeForm`); its request is a fixture that records what was sent, and the test applies the answer to its
// rows as the store does. The clock stands still at the fixtures' start.

interface Spied { onSave: Mock<(...args: unknown[]) => void>; onFailed: Mock<(...args: unknown[]) => void> }
const spied = (args: unknown) => args as Spied;
const GAMES = ["Super Mario 64", "Cuphead", "Celeste"];
/**
 * Rows that open the edit card, with one card at a time as the Workspace's store keeps it.
 * @param title the page's heading
 * @param args the test's props: `onSave` records each request, `onFailed` each failure that is not a field's
 * @param save the server's answer to a Save, by default the Challenge with what was sent
 * @param rows the Challenges on the page, by default three of the sample Winnie
 * @returns the render function
 */
function editablePage(title: string, args: unknown, save?: EditCardOptions["save"], rows: readonly FixtureChallenge[] = GAMES.map(sample)) {
  const spy = spied(args);
  const Rows = defineComponent({
    name: "EditableRows",
    setup() {
      const challenges = ref<FixtureChallenge[]>([...rows]);
      // The open card: its Challenge and its slot, made once per opening so the form lives as long as the card.
      const open = shallowRef<{ id: string; slot: (props: { mood: FaceMood }) => VNode } | null>(null);
      const close = () => (open.value = null);
      const startEdit = (id: string, focus: EditFocus = "game") => {
        const challenge = challenges.value.find(c => c.id === id)!;
        open.value = {
          id,
          slot: editCardSlot(challenge, {
            focus,
            save: async (body) => {
              spy.onSave(body);
              return save
                ? save(body)
                : {
                    ...challenge,
                    ...body,
                    target: body.target ?? 0,
                  };
            },
            onSaved: saved => (challenges.value = challenges.value.map(c => c.id === saved.id
              ? saved
              : c)),
            onClose: close,
            onCancel: close,
            onFailed: spy.onFailed,
          }),
        };
      };
      const onMenu = (id: string, choice: MenuChoice) => {
        if (choice === "edit")
          startEdit(id);
        else if (choice === "addCounter")
          startEdit(id, "target");
        else if (choice === "editNote")
          startEdit(id, "note");
      };
      return () => challengeList(challenges.value, "running", {
        onMenu,
        onEdit: id => startEdit(id),
        editor: c => open.value?.id === c.id
          ? open.value.slot
          : undefined,
      });
    },
  });
  return () => h(HoldClock, null, () => pageWithoutCaret(title, h("div", { style: "box-sizing:border-box;width:100%;max-width:1080px" }, [
    h(Rows),
  ])));
}
const cardOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole("group", { name: "Edit Challenge" });
/**
 * The card's fields and buttons.
 * @param canvasElement the part's container
 * @returns each of them
 */
function fieldsOf(canvasElement: HTMLElement) {
  const card = cardOf(canvasElement);
  const scope = within(card);
  return {
    card,
    game: scope.getByRole("combobox", { name: "Game" }),
    spec: scope.getByRole("combobox", {
      name: t("workspace.fields.winConditionOptional"),
    }),
    target: scope.getByRole("spinbutton", { name: "Target" }),
    targetInfo: scope.getByRole("button", {
      name: t("common.aboutField", {
        name: t("workspace.fields.target"),
      }),
    }),
    note: scope.getByRole("textbox", { name: "Note (optional)" }) as HTMLTextAreaElement,
    noteInfo: scope.getByRole("button", {
      name: t("common.aboutField", {
        name: t("workspace.fields.noteOptional"),
      }),
    }),
    save: scope.getByRole("button", { name: "Save" }),
    cancel: scope.getByRole("button", { name: "Cancel" }),
  };
}
/**
 * Opens a row's menu and picks a choice.
 * @param canvasElement the part's container
 * @param game the row's game
 * @param item the menu item's words
 */
async function choose(canvasElement: HTMLElement, game: string, item: string) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: `More options for ${game}` }));
  const menu = await within(document.body).findByRole("menu", { name: `More options for ${game}` });
  await userEvent.click(within(menu).getByRole("menuitem", { name: item }));
}
/** Leaves the picture with nothing moving: the clock and the loops still, no focus, nothing half-run. */
async function picture(canvasElement: HTMLElement) {
  await parkPointer();
  await cardAccentsStarted(canvasElement);
  holdStill(canvasElement);
  await settled();
  await finish(canvasElement);
}
// The Note (#581, frame 09a): Hollow Knight has one, Celeste and Cuphead none.
const HOLLOW_NOTE = "Pantheon of Hallownest counts.\nNo charm swaps between bosses.";
const NOTED_ROWS = [
  sample("Cuphead"),
  sample("Celeste"),
  {
    ...sample("Hollow Knight"),
    note: HOLLOW_NOTE,
  },
];
/**
 * The note button of a row, if it has one.
 * @param canvasElement the part's container
 * @param note the note the button is named after
 * @returns the button, or null
 */
const noteButton = (canvasElement: HTMLElement, note: string) => within(canvasElement).queryByRole("button", { name: `Note: ${note}` });
/**
 * The edit card in Minimal (spec #653, frame 26c): no Face, so the fields start at the card's edge; a 2px focus ring.
 * @param canvasElement the part's container
 */
async function checkMinimalCard(canvasElement: HTMLElement) {
  expectMinimal(canvasElement);
  await userEvent.click(within(canvasElement).getByText("Cuphead"));
  const f = fieldsOf(canvasElement);
  await waitFor(() => expect(f.game).toHaveFocus());
  expectMinimal(canvasElement);
  expect(f.game.getBoundingClientRect().left - f.card.getBoundingClientRect().left).toBeLessThan(50);
  expect(getComputedStyle(f.card).boxShadow).toMatch(/0px 0px 0px 2px$/);
}

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Run/Edit card", () => {
  it("open", async () => {
    const args = {
      onSave: vi.fn(),
      onFailed: vi.fn(),
    };
    const canvasElement = await mount(editablePage("Edit card", args), { motion: MOTION });
    const canvas = within(canvasElement);
    // A click on the game turns the row into the card, the game selected for typing over.
    await userEvent.click(canvas.getByText("Cuphead"));
    let f = fieldsOf(canvasElement);
    await waitFor(() => expect(f.game).toHaveFocus());
    const typed = f.game as HTMLInputElement;
    expect([typed.selectionStart, typed.selectionEnd]).toEqual([0, "Cuphead".length]);
    expect(f.game).toHaveValue("Cuphead");
    expect(f.spec).toHaveValue("Expert, every boss");
    expect(f.spec).toHaveAttribute("placeholder", t("workspace.fields.winConditionExample"));
    expect(f.target).toHaveValue(19);
    // The Target's explanation lives in the info popover beside its label, not under the field (spec #629).
    expect(f.target).not.toHaveAccessibleDescription();
    expect(f.targetInfo).toHaveAccessibleDescription(t("workspace.fields.counterHint"));
    expect(within(f.card).getByText("Enter saves, Esc cancels")).toBeVisible();
    // The row being edited has no grip, no toggles and no menu.
    expect(within(f.card).queryByRole("switch")).toBeNull();
    expect(canvas.queryByRole("button", { name: "More options for Cuphead" })).toBeNull();

    // Opening another card closes this one without saving what was typed.
    await userEvent.type(f.game, "Cuphead DLC");
    await userEvent.click(canvas.getByText("Celeste"));
    await waitFor(() => expect(fieldsOf(canvasElement).game).toHaveValue("Celeste"));
    expect(canvas.getAllByRole("group", { name: "Edit Challenge" })).toHaveLength(1);
    expect(canvas.getByText("Cuphead")).toBeVisible();

    // Esc cancels; so does Cancel. Nothing was sent.
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Edit Challenge" })).toBeNull());
    await choose(canvasElement, "Cuphead", "Edit");
    f = fieldsOf(canvasElement);
    await waitFor(() => expect(f.game).toHaveFocus());
    await userEvent.click(f.cancel);
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Edit Challenge" })).toBeNull());
    expect(spied(args).onSave).not.toHaveBeenCalled();

    // The picture: Cuphead's card, opened by the menu's Edit.
    await choose(canvasElement, "Cuphead", "Edit");
    await waitFor(() => expect(fieldsOf(canvasElement).game).toHaveFocus());
    await picture(canvasElement);
  });

  // On a phone (#673, frame 06b-phone): the fields one under the other, no "Enter saves, Esc cancels", the keyboard's Next
  // walking Game, Variant and Target, and Cancel and Save a thumb's size at the card's foot.
  it("open, on a phone", async () => {
    const args = {
      onSave: vi.fn(),
      onFailed: vi.fn(),
    };
    const canvasElement = await mount(editablePage("Edit card on a phone", args), { motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    await userEvent.click(within(canvasElement).getByText("Cuphead"));
    const f = fieldsOf(canvasElement);
    await waitFor(() => expect(f.game).toHaveFocus());
    expect(within(f.card).getByText(t("ui.keys.saveCancel"))).not.toBeVisible();
    expect(f.spec.getBoundingClientRect().top, "Variant under Game").toBeGreaterThan(f.game.getBoundingClientRect().bottom);
    for (const field of [f.game, f.spec, f.target])
      expect(field).toHaveAttribute("enterkeyhint", "next");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(f.spec).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(f.target).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(f.note).toHaveFocus());
    await settled();
    for (const button of [f.cancel, f.save])
      expect(Math.round(button.getBoundingClientRect().height), "a thumb's 44px").toBe(44);
    expect(spied(args).onSave).not.toHaveBeenCalled();
    expectPhoneWidth();
    await picture(canvasElement);
  });

  it("add counter", async () => {
    const args = {
      onSave: vi.fn(),
      onFailed: vi.fn(),
    };
    const canvasElement = await mount(editablePage("Edit card, Add counter", args), { motion: MOTION });
    const canvas = within(canvasElement);
    // Add counter opens the card with the Target focused and empty: no Target of 1 is set.
    await choose(canvasElement, "Celeste", "Add counter");
    const f = fieldsOf(canvasElement);
    await waitFor(() => expect(f.target).toHaveFocus());
    expect(f.target).toHaveValue(null);
    expect(f.target).not.toHaveAttribute("placeholder");
    expect(f.target).not.toHaveAccessibleDescription();
    expect(f.targetInfo).toHaveAccessibleDescription(t("workspace.fields.counterHint"));
    expect(spied(args).onSave).not.toHaveBeenCalled();

    // The Target takes digits only, four at most: a letter, a sign, a point and a fifth digit change nothing.
    await userEvent.type(f.target, "12a-3.45");
    expect(f.target).toHaveValue(1234);
    await userEvent.clear(f.target);

    // Enter saves all three fields in one request; the row comes back with its Counter.
    await userEvent.type(f.target, "5{Enter}");
    await waitFor(() => expect(spied(args).onSave).toHaveBeenCalledWith({
      game: "Celeste",
      spec: "Farewell, golden strawberry",
      note: null,
      target: 5,
    }));
    expect(spied(args).onSave).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Edit Challenge" })).toBeNull());
    expect(canvas.getByRole("textbox", { name: "Celeste count" })).toHaveValue("0");

    await picture(canvasElement);
  });

  it("game required", async () => {
    const args = {
      onSave: vi.fn(),
      onFailed: vi.fn(),
    };
    const canvasElement = await mount(editablePage("Edit card, game required", args), { motion: MOTION });
    // Frame 06c: Save with an empty game is refused on Game, which takes the focus.
    await userEvent.click(within(canvasElement).getByText("Celeste"));
    const f = fieldsOf(canvasElement);
    await waitFor(() => expect(f.game).toHaveFocus());
    await userEvent.clear(f.game);
    await userEvent.click(f.save);
    const alert = await within(f.card).findByRole("alert");
    expect(alert).toHaveTextContent("Add a game name to save this Challenge.");
    expect(f.game).toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(f.game).toHaveFocus());
    // Enter is refused the same way; nothing is sent and the card stays open.
    await userEvent.keyboard("{Enter}");
    expect(spied(args).onSave).not.toHaveBeenCalled();
    expect(cardOf(canvasElement)).toBeVisible();

    await picture(canvasElement);
  });

  it("save fails", async () => {
    const args = {
      onSave: vi.fn(),
      onFailed: vi.fn(),
    };
    const canvasElement = await mount(editablePage("Edit card, save fails", args, async () => {
      throw fakeFetchError({
        cause: new TypeError("Failed to fetch"),
      });
    }), { motion: MOTION });
    // A failed save leaves the card open with what was typed; the failure is the Workspace's toast.
    await userEvent.click(within(canvasElement).getByText("Cuphead"));
    const f = fieldsOf(canvasElement);
    await waitFor(() => expect(f.game).toHaveFocus());
    await userEvent.clear(f.spec);
    await userEvent.type(f.spec, "Expert, no parry{Enter}");
    await waitFor(() => expect(spied(args).onFailed).toHaveBeenCalledTimes(1));
    expect(cardOf(canvasElement)).toBeVisible();
    expect(f.spec).toHaveValue("Expert, no parry");
    await waitFor(() => expect(f.save).not.toHaveAttribute("aria-busy", "true"));

    await picture(canvasElement);
  });

  it("add note", async () => {
    const args = {
      onSave: vi.fn(),
      onFailed: vi.fn(),
    };
    const canvasElement = await mount(editablePage("Edit card, Add note", args, undefined, NOTED_ROWS), { motion: MOTION });
    const canvas = within(canvasElement);
    expect(canvas.getAllByRole("button", { name: /^Note: / })).toHaveLength(1);

    // Add note opens the card at the empty note field, with no placeholder; its hint is the info popover beside its
    // label, like the Target's, not a line under it (#664).
    await choose(canvasElement, "Celeste", "Add note");
    const f = fieldsOf(canvasElement);
    await waitFor(() => expect(f.note).toHaveFocus());
    expect(f.note).toHaveValue("");
    expect(f.note).not.toHaveAttribute("placeholder");
    expect(f.note).not.toHaveAccessibleDescription();
    expect(f.noteInfo).toHaveAccessibleDescription(t("workspace.fields.noteHint"));
    expect(within(f.card).getByText("Enter saves, Esc cancels")).toBeVisible();

    // Shift+Enter starts a new line; Enter saves every field in one request, the note trimmed.
    await userEvent.type(f.note, "  Golden strawberries only.{Shift>}{Enter}{/Shift}Farewell counts.  ");
    expect(f.note).toHaveValue("  Golden strawberries only.\nFarewell counts.  ");
    expect(spied(args).onSave).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    const note = "Golden strawberries only.\nFarewell counts.";
    await waitFor(() => expect(spied(args).onSave).toHaveBeenCalledWith({
      game: "Celeste",
      spec: "Farewell, golden strawberry",
      note,
      target: null,
    }));
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Edit Challenge" })).toBeNull());

    // The row now has its note button; its menu says Edit note, which opens the card at the note.
    expect(noteButton(canvasElement, note)).not.toBeNull();
    await choose(canvasElement, "Celeste", "Edit note");
    await waitFor(() => expect(fieldsOf(canvasElement).note).toHaveFocus());
    expect(fieldsOf(canvasElement).note).toHaveValue(note);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Edit Challenge" })).toBeNull());

    await picture(canvasElement);
  });

  it("remove note", async () => {
    const args = {
      onSave: vi.fn(),
      onFailed: vi.fn(),
    };
    const canvasElement = await mount(editablePage("Edit card, remove a note", args, undefined, NOTED_ROWS), { motion: MOTION });
    const canvas = within(canvasElement);
    expect(noteButton(canvasElement, HOLLOW_NOTE)).not.toBeNull();

    // Clearing the note and saving removes it, and its button with it.
    await choose(canvasElement, "Hollow Knight", "Edit note");
    const f = fieldsOf(canvasElement);
    await waitFor(() => expect(f.note).toHaveFocus());
    expect(f.note).toHaveValue(HOLLOW_NOTE);
    await userEvent.clear(f.note);
    await userEvent.type(f.note, "   ");
    await userEvent.click(f.save);
    await waitFor(() => expect(spied(args).onSave).toHaveBeenCalledWith(expect.objectContaining({ game: "Hollow Knight", note: null })));
    await waitFor(() => expect(canvas.queryByRole("group", { name: "Edit Challenge" })).toBeNull());
    expect(noteButton(canvasElement, HOLLOW_NOTE)).toBeNull();
    expect(canvas.queryAllByRole("button", { name: /^Note: / })).toHaveLength(0);

    await picture(canvasElement);
  });

  it("note too long", async () => {
    const args = {
      onSave: vi.fn(),
      onFailed: vi.fn(),
    };
    const canvasElement = await mount(editablePage("Edit card, note too long", args, undefined, NOTED_ROWS), { motion: MOTION });
    await choose(canvasElement, "Cuphead", "Add note");
    const f = fieldsOf(canvasElement);
    await waitFor(() => expect(f.note).toHaveFocus());

    // The counter shows from 190 characters; past 200 the field still takes text and Save is refused on the note.
    await userEvent.paste("x".repeat(189));
    expect(within(f.card).queryByText("189 / 200")).toBeNull();
    await userEvent.paste("x".repeat(16));
    expect(within(f.card).getByText("205 / 200")).toBeVisible();
    await userEvent.keyboard("{Enter}");
    const alert = await within(f.card).findByRole("alert");
    expect(alert).toHaveTextContent("Keep it to 200 characters. This one has 205.");
    expect(f.note).toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(f.note).toHaveFocus());
    expect(spied(args).onSave).not.toHaveBeenCalled();

    await picture(canvasElement);
  });

  it("minimal open", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      onSave: vi.fn(),
      onFailed: vi.fn(),
    };
    const canvasElement = await mount(editablePage("Edit card in Minimal", args), { globals: MINIMAL_GLOBALS, motion: MOTION });
    await checkMinimalCard(canvasElement);
    await picture(canvasElement);
  });

  it("minimal open, phone", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      onSave: vi.fn(),
      onFailed: vi.fn(),
    };
    const canvasElement = await mount(editablePage("Edit card in Minimal on a phone", args), { globals: MINIMAL_GLOBALS, motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    await checkMinimalCard(canvasElement);
    await picture(canvasElement);
  });
});
