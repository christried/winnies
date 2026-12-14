import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { AdminChallengeBody } from "../../app/utils/admin-challenge-form";
import type { AdminWinnieActions } from "../../app/utils/admin-winnie-actions";
import type { AdminWinnieDetail } from "../../shared/utils/admin-winnie";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import AdminWinnieRepair from "../../app/components/admin/admin-winnie-repair.vue";
import { adminPage } from "../support/admin-page";
import { expectInsideTheLayout } from "../support/admin-table";
import { finish, parkPointer } from "../support/component-checks";
import { holdButton } from "../support/hold";
import { withMotionSurface } from "../support/motion-surface";
import { t } from "../support/words";

// The admin panel's Winnie (#585, spec #566 stories 35 to 43, 49): any Owner's Winnie with its Challenges, to rename,
// delete, and edit or delete a Challenge, each delete asked first in the Workspace's own dialogs. A small harness plays
// the page: it records each write and applies the fields as the server would store them. The hand-off has no admin
// panel (`docs/design-deviations.md`). Every name here is made up.

const meta = {
  title: "Admin/Winnie",
  tags: ["frame:workspace", "look:minimal"],
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const WINNIE: AdminWinnieDetail = {
  id: "00000000-0000-4000-8000-0000000000a1",
  name: "Kitty vs. the world",
  owner: { id: "00000000-0000-4000-8000-000000000001", name: "kittyspeedruns" },
  state: "paused",
  // A Gauntlet names its Run (spec #698)
  gameMode: "gauntlet",
  runNumber: 4,
  challenges: [
    {
      id: "00000000-0000-4000-8000-0000000000c1",
      game: "Tunic",
      spec: "",
      note: null,
      count: 0,
      target: 0,
      won: true,
    },
    {
      id: "00000000-0000-4000-8000-0000000000c2",
      game: "Celeste",
      spec: "All B-sides",
      note: "No assist mode.\nChat decides what counts.",
      count: 0,
      target: 0,
      won: false,
    },
    {
      id: "00000000-0000-4000-8000-0000000000c3",
      game: "Hades",
      spec: "Heat 8",
      note: null,
      count: 2,
      target: 5,
      won: false,
    },
  ],
};

// The longest a name, a game, a Win Condition and a Note can be, some of them one word.
const LONG: AdminWinnieDetail = {
  ...WINNIE,
  name: "W".repeat(30),
  owner: { id: WINNIE.owner.id, name: "an-owner-with-a-name-that-goes-on-and-on-and-on-and-on-and-on-and-on" },
  challenges: [
    {
      ...WINNIE.challenges[1]!,
      game: "G".repeat(80),
      spec: "A Win Condition that somebody typed until the field said stop, and then they stopped",
      note: `${"N".repeat(120)}\nand a second line with ordinary words in it, long enough to wrap twice over`,
    },
    WINNIE.challenges[2]!,
  ],
};

/** One write the harness was asked for. */
type Write = { action: "rename"; name: string } | { action: "deleteWinnie" } | { action: "edit"; id: string; body: AdminChallengeBody } | { action: "deleteChallenge"; id: string };

let writes: Write[] = [];

const Harness = defineComponent({
  name: "AdminWinnieHarness",
  props: {
    winnie: { type: Object as () => AdminWinnieDetail, required: true },
  },
  setup(props) {
    const shown = ref<AdminWinnieDetail>(structuredClone(props.winnie));
    writes = [];
    const actions: AdminWinnieActions = {
      async rename(name) {
        writes.push({ action: "rename", name });
        shown.value = { ...shown.value, name };
      },
      async deleteWinnie() {
        writes.push({ action: "deleteWinnie" });
      },
      async editChallenge(id, body) {
        writes.push({ action: "edit", id, body });
        shown.value = {
          ...shown.value,
          challenges: shown.value.challenges.map(c => c.id === id
            ? {
                ...c,
                ...body,
                target: body.target ?? 0,
                won: body.won ?? c.won,
              }
            : c),
        };
      },
      async deleteChallenge(id) {
        writes.push({ action: "deleteChallenge", id });
        shown.value = {
          ...shown.value,
          challenges: shown.value.challenges.filter(c => c.id !== id),
        };
      },
    };
    return () => h(AdminWinnieRepair, { winnie: shown.value, actions });
  },
});

/**
 * The Winnie as the admin layout shows it.
 * @param winnie what the admin API answered
 * @param width the page's width
 * @returns the page
 */
function page(winnie: AdminWinnieDetail, width?: string) {
  return adminPage(h(Harness, { winnie }), width);
}

const rowsOf = (canvasElement: HTMLElement) => within(canvasElement).getAllByRole("row").slice(1);

/** The confirm's accessible name when it is held. */
const held = (label: string) => t("ui.hold.label", { label });

export const Default: Story = {
  render: () => () => page(WINNIE),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", { level: 1, name: "Kitty vs. the world" })).toBeVisible();
    expect(canvas.getByText(t("admin.winnie.owner", { name: "kittyspeedruns" }))).toBeVisible();
    expect(canvas.getByText(t("admin.winnie.gameMode", {
      mode: t("admin.winnies.gameMode.gauntlet", { run: 4 }),
    }))).toBeVisible();
    expect(canvas.getByRole("link", {
      name: t("admin.winnie.back"),
    })).toHaveAttribute("href", "/admin");

    // The Challenges in the Owner's order: game, Win Condition, Note with its line break, Counter and Won.
    const rows = rowsOf(canvasElement);
    expect(rows).toHaveLength(3);
    const cells = (row: HTMLElement) => [
      ...row.querySelectorAll("th, td"),
    ].slice(0, 5).map(cell => cell.textContent?.trim());
    expect(cells(rows[0]!)).toEqual([
      "Tunic",
      "",
      "",
      t("admin.winnie.noCounter"),
      t("admin.winnie.won"),
    ]);
    expect(cells(rows[1]!)[2]).toBe("No assist mode.\nChat decides what counts.");
    expect(cells(rows[2]!).slice(3)).toEqual([
      t("admin.winnie.counter", { count: 2, target: 5 }),
      t("admin.winnie.open"),
    ]);

    // Rename: the name's field, Enter saves.
    await userEvent.click(canvas.getByRole("button", {
      name: t("admin.winnie.rename"),
    }));
    const field = await canvas.findByRole("textbox", {
      name: t("admin.winnie.nameLabel"),
    });
    await userEvent.clear(field);
    await userEvent.type(field, "Kitty vs. everyone{Enter}");
    expect(await canvas.findByRole("heading", { level: 1, name: "Kitty vs. everyone" })).toBeVisible();
    expect(writes).toEqual([
      { action: "rename", name: "Kitty vs. everyone" },
    ]);

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const EditChallenge: Story = {
  render: () => () => page(WINNIE),
  async play({ canvasElement }) {
    await userEvent.click(within(canvasElement).getByRole("button", {
      name: t("admin.winnie.editChallenge", { game: "Hades" }),
    }));
    const dialog = await within(canvasElement).findByRole("dialog", {
      name: t("admin.winnie.edit.title", { game: "Hades" }),
    });
    const fields = within(dialog);
    const game = fields.getByRole("textbox", {
      name: t("workspace.fields.game"),
    });
    await waitFor(() => expect(game).toHaveFocus());
    expect(game).toHaveValue("Hades");
    expect(fields.getByRole("textbox", {
      name: t("workspace.fields.winConditionOptional"),
    })).toHaveValue("Heat 8");
    expect(fields.getByRole("spinbutton", {
      name: t("workspace.fields.target"),
    })).toHaveValue(5);
    const won = fields.getByRole("switch", {
      name: t("admin.winnie.edit.won"),
    });
    expect(won).not.toBeChecked();

    // A Note and Won in one save.
    await userEvent.type(fields.getByRole("textbox", {
      name: t("workspace.fields.noteOptional"),
    }), "Any weapon");
    await userEvent.click(won);
    await userEvent.click(fields.getByRole("button", {
      name: t("admin.winnie.edit.action"),
    }));

    await waitFor(() => expect(writes).toEqual([
      {
        action: "edit",
        id: WINNIE.challenges[2]!.id,
        body: {
          game: "Hades",
          spec: "Heat 8",
          note: "Any weapon",
          target: 5,
          won: true,
        },
      },
    ]));
    await waitFor(() => expect(rowsOf(canvasElement)[2]).toHaveTextContent(t("admin.winnie.won")));

    await parkPointer();
    await finish(canvasElement);
  },
};

export const EditRefused: Story = {
  render: () => () => page(WINNIE),
  async play({ canvasElement }) {
    await userEvent.click(within(canvasElement).getByRole("button", {
      name: t("admin.winnie.editChallenge", { game: "Celeste" }),
    }));
    const dialog = await within(canvasElement).findByRole("dialog", {
      name: t("admin.winnie.edit.title", { game: "Celeste" }),
    });
    const game = within(dialog).getByRole("textbox", {
      name: t("workspace.fields.game"),
    });
    await userEvent.clear(game);
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("admin.winnie.edit.action"),
    }));

    // Nothing is sent: the field says why (once its message has come in) and has the focus.
    const message = await within(dialog).findByText(t("workspace.edit.emptyGame"));
    await waitFor(() => expect(message).toBeVisible());
    await waitFor(() => expect(game).toHaveFocus());
    expect(writes).toEqual([]);

    await parkPointer();
    await finish(canvasElement);
  },
};

export const DeleteWinnie: Story = {
  render: () => () => page(WINNIE),
  async play({ canvasElement }) {
    await userEvent.click(within(canvasElement).getByRole("button", {
      name: t("admin.winnie.delete"),
    }));
    const dialog = await within(canvasElement).findByRole("dialog", {
      name: t("workspace.deleteWinnie.title", { name: "Kitty vs. the world" }),
    });
    // It names what goes: the Winnie and its three Challenges. A click deletes nothing: the delete is held.
    expect(dialog).toHaveTextContent(t("workspace.deleteWinnie.body", { count: 3 }, 3));
    await userEvent.click(within(dialog).getByRole("button", {
      name: held(t("workspace.deleteWinnie.action")),
    }));
    expect(writes).toEqual([]);

    await parkPointer();
    await finish(canvasElement);
  },
};

export const DeleteChallengeCompletes: Story = {
  render: () => () => page({
    ...WINNIE,
    challenges: WINNIE.challenges.slice(0, 2),
  }),
  async play({ canvasElement }) {
    await userEvent.click(within(canvasElement).getByRole("button", {
      name: t("admin.winnie.deleteChallenge", { game: "Celeste" }),
    }));
    const dialog = await within(canvasElement).findByRole("dialog", {
      name: t("workspace.deleteChallenge.title", { game: "Celeste" }),
    });
    // The last Open Challenge: deleting it completes the Winnie, and the dialog says so. The confirm is held for a
    // second (spec #165, D45): a click deletes nothing.
    expect(dialog).toHaveTextContent(t("workspace.deleteChallenge.completes", { name: "Kitty vs. the world" }));
    const confirm = within(dialog).getByRole("button", {
      name: held(t("workspace.deleteChallenge.actionCompletes")),
    });
    await userEvent.click(confirm);
    expect(writes).toEqual([]);
    await holdButton(confirm);

    await waitFor(() => expect(writes).toEqual([
      { action: "deleteChallenge", id: WINNIE.challenges[1]!.id },
    ]));
    await waitFor(() => expect(rowsOf(canvasElement)).toHaveLength(1));

    await parkPointer();
    await finish(canvasElement);
  },
};

export const LongNames: Story = {
  render: () => () => page(LONG),
  async play({ canvasElement }) {
    expect(rowsOf(canvasElement)).toHaveLength(2);
    expect(within(canvasElement).getByRole("rowheader", {
      name: "G".repeat(80),
    })).toBeVisible();

    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

// 1280px is the width the panel has to be usable at (spec #566, story 51); below it the table scrolls inside its card.
export const LongNamesNarrow: Story = {
  render: () => () => page(LONG, "640px"),
  async play({ canvasElement }) {
    await expectInsideTheLayout(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const NoChallenges: Story = {
  render: () => () => page({ ...WINNIE, challenges: [], state: "not-started" }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByText(t("admin.winnie.empty"))).toBeVisible();
    expect(canvas.queryByRole("table")).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  },
};
