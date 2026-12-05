import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { finish, settled } from "../support/component-checks";
import { cardAccentsStarted, editCardSlot } from "../support/edit-card-harness";
import { withMotionSurface } from "../support/motion-surface";
import { SAMPLE_WINNIE } from "../support/run-fixtures";
import { workspaceFrame } from "../support/run-frame";
import { pointerOnHeading, sample } from "../support/run-rows";
import { holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

// Frames 06b and 06c of the Workspace (`06b-inline-edit-challenge-*.jpg`, `06c-inline-edit-field-error-*.jpg`): the
// sample Winnie with one row turned into the edit card (#419). In 06b Cuphead's card is open; in 06c Celeste's, its game
// emptied and refused on Save. The clock stands still at the fixtures' start.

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
function frameEditing(game: string) {
  const challenge = sample(game);
  const card = editCardSlot(challenge);
  return workspaceFrame(SAMPLE_WINNIE, {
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
    await waitFor(() => expect(card.getByRole("textbox", {
      name: t("workspace.fields.game"),
    })).toHaveFocus());
    expect(card.getByRole("textbox", {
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
    const game = card.getByRole("textbox", {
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
