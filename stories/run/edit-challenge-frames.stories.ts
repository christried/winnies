import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FixtureRunWinnie } from "../support/run-fixtures";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { finish, openMenu, parkPointer, settled } from "../support/component-checks";
import { cardAccentsStarted, editCardSlot } from "../support/edit-card-harness";
import { withMotionSurface } from "../support/motion-surface";
import { realPointer } from "../support/real-pointer";
import { SAMPLE_WINNIE } from "../support/run-fixtures";
import { workspaceFrame } from "../support/run-frame";
import { pointerOnHeading, rowOf, sample } from "../support/run-rows";
import { holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

// Frames 06b and 06c of the Workspace (`06b-inline-edit-challenge-*.jpg`, `06c-inline-edit-field-error-*.jpg`): the
// sample Winnie with one row turned into the edit card (#419). In 06b Cuphead's card is open; in 06c Celeste's, its game
// emptied and refused on Save. Frame 09a (`09a-editing-a-note-light.jpg`, #581) has Notes on two rows and Celeste's card open
// at its note field; its preview story rests the mouse on a note button. The clock stands still at the fixtures' start.

const meta = {
  title: "Run/Edit challenge frames",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The Workspace of the sample Winnie with one Challenge's card open. The card is made once, so a new render keeps it.
 * @param game the game whose card is open
 * @returns the render function
 */
function frameEditing(game: string, winnie: FixtureRunWinnie = SAMPLE_WINNIE, focus: "game" | "note" = "game") {
  const challenge = winnie.challenges.find(c => c.game === game) ?? sample(game);
  const card = editCardSlot(challenge, { focus });
  return workspaceFrame(winnie, {
    editor: c => c.id === challenge.id
      ? card
      : undefined,
  });
}

function cardOf(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("group", {
    name: t("workspace.edit.label"),
  });
}

export const Frame06bEditChallenge: Story = {
  name: "06b Edit Challenge",
  render: () => frameEditing("Cuphead"),
  async play({ canvasElement }) {
    const card = within(cardOf(canvasElement));
    await waitFor(() => expect(card.getByRole("combobox", {
      name: t("workspace.fields.game"),
    })).toHaveFocus());
    expect(card.getByRole("combobox", {
      name: t("workspace.fields.game"),
    })).toHaveValue("Cuphead");
    expect(card.getByRole("spinbutton", {
      name: t("workspace.fields.target"),
    })).toHaveValue(19);
    expect(within(canvasElement).getAllByRole("listitem")).toHaveLength(SAMPLE_WINNIE.challenges.length);
    await pointerOnHeading(canvasElement);
    await cardAccentsStarted(canvasElement);
    holdStill(canvasElement);
    await settled();
    await finish(canvasElement);
  },
};

export const Frame06cFieldError: Story = {
  name: "06c Field error",
  render: () => frameEditing("Celeste"),
  async play({ canvasElement }) {
    const card = within(cardOf(canvasElement));
    const game = card.getByRole("combobox", {
      name: t("workspace.fields.game"),
    });
    await waitFor(() => expect(game).toHaveFocus());
    await userEvent.clear(game);
    await userEvent.click(card.getByRole("button", {
      name: t("workspace.edit.save"),
    }));
    expect(await card.findByRole("alert")).toHaveTextContent(t("workspace.edit.emptyGame"));
    await pointerOnHeading(canvasElement);
    await cardAccentsStarted(canvasElement);
    holdStill(canvasElement);
    await settled();
    await finish(canvasElement);
  },
};

// The Owner's notes are their own words, never translated (spec #566).
const NOTES: Record<string, string> = {
  "Hollow Knight": "Pantheon of Hallownest counts.\nNo charm swaps between bosses.",
  "Hades": "Heat 32, any weapon. Chat picks the aspect.",
};

/** The sample Winnie with Notes on Hollow Knight and Hades. */
const NOTED_WINNIE: FixtureRunWinnie = {
  ...SAMPLE_WINNIE,
  challenges: SAMPLE_WINNIE.challenges.map(c => ({ ...c, note: NOTES[c.game] ?? null })),
};

export const Frame09aEditingANote: Story = {
  name: "09a Editing a note",
  render: () => frameEditing("Celeste", NOTED_WINNIE, "note"),
  async play({ canvasElement }) {
    const card = within(cardOf(canvasElement));
    const note = card.getByRole("textbox", {
      name: t("workspace.fields.noteOptional"),
    });
    await waitFor(() => expect(note).toHaveFocus());
    // The Note's hint is the info popover beside its label (#664), not a line under the field; no placeholder.
    expect(note).not.toHaveAccessibleDescription();
    expect(card.getByRole("button", {
      name: t("common.aboutField", {
        name: t("workspace.fields.noteOptional"),
      }),
    })).toHaveAccessibleDescription(t("workspace.fields.noteHint"));
    expect(note).not.toHaveAttribute("placeholder");
    await userEvent.type(note, "Golden strawberries only.");
    // The rows with a note show its button, named after it; the others none.
    for (const [game, text] of Object.entries(NOTES)) {
      expect(within(rowOf(canvasElement, game)).getByRole("button", {
        name: t("workspace.row.note", { note: text }),
      })).toBeVisible();
    }
    expect(within(rowOf(canvasElement, "Cuphead")).queryByRole("button", {
      name: new RegExp(`^${t("workspace.row.note", { note: "" })}`),
    })).toBeNull();
    await pointerOnHeading(canvasElement);
    await cardAccentsStarted(canvasElement);
    holdStill(canvasElement);
    await settled();
    await finish(canvasElement);
  },
};

export const Frame09aNotePreview: Story = {
  name: "09a Note preview",
  render: () => workspaceFrame(NOTED_WINNIE),
  async play({ canvasElement }) {
    const button = within(rowOf(canvasElement, "Hollow Knight")).getByRole("button", {
      name: t("workspace.row.note", { note: NOTES["Hollow Knight"]! }),
    });
    // A resting mouse previews the note with its line break kept.
    const pointer = await realPointer();
    if (pointer)
      await pointer.hover(button);
    else
      await userEvent.hover(button);
    const preview = await waitFor(() => {
      const el = document.querySelector<HTMLElement>("[data-note-popover]");
      expect(el).not.toBeNull();
      return el!;
    });
    expect(preview.textContent).toBe(NOTES["Hollow Knight"]);
    holdStill(canvasElement);
    await settled();
    await finish(canvasElement);
  },
};

export const Frame09aNoteMenu: Story = {
  name: "09a Note in the menu",
  render: () => workspaceFrame(NOTED_WINNIE, {
    onMenu: () => {},
  }),
  async play({ canvasElement }) {
    // Celeste has no note: Add note. Hollow Knight has one: Edit note, after the Counter's item.
    const trigger = (game: string) => within(rowOf(canvasElement, game)).getByRole("button", {
      name: t("workspace.challengeMenu.trigger", { game }),
    });
    let menu = await openMenu(trigger("Celeste"));
    expect(within(menu).getByRole("menuitem", {
      name: t("workspace.challengeMenu.addNote"),
    })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
    menu = await openMenu(trigger("Hollow Knight"));
    const words = within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim());
    expect(words.slice(0, 3)).toEqual([
      t("workspace.challengeMenu.edit"),
      t("workspace.challengeMenu.addCounter"),
      t("workspace.challengeMenu.editNote"),
    ]);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};
