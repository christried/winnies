import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import AppNav from "../../app/components/app-nav.vue";
import { addRowHarness } from "../support/add-row-harness";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { added, FULL_RUN_WINNIES, FULL_WINNIE } from "../support/run-fixtures";
import { OWNER, VERSION } from "../support/shell-fixtures";

// Frame 09, a full Winnie (#415, `09-limit-reached-*.jpg`): the nav, the locked add row and the list's heading, then the
// footer, as `app/pages/index.vue` lays them out. The summary above the add row (#412) and the 50 rows under the heading
// (#416, `FULL_CHALLENGES`) read the store today and are not drawn until their tickets build them from props.

const meta = {
  title: "Run/Limit reached",
  decorators: [withMotionSurface],
  args: {
    onCreate: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

interface Spied { onCreate: ReturnType<typeof fn> }

const SHARE_URL = `https://winnies.example/shared/${FULL_WINNIE.shareSlug}`;

/**
 * The Workspace of a Winnie with 50 Challenges.
 * @param args the story's args, whose `onCreate` records "start a new Winnie"
 * @returns the render function
 */
function frame(args: unknown) {
  const List = addRowHarness(added, { full: true, onCreate: (args as Spied).onCreate });
  return () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "owner",
          version: VERSION,
          themePreference: "system",
          user: OWNER,
          winnies: FULL_RUN_WINNIES,
          currentWinnie: FULL_WINNIE,
          shareUrl: SHARE_URL,
        }),
      ]),
      h("main", { class: "flex flex-col gap-2" }, [
        h(List),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
  ]);
}

export const Frame09LimitReached: Story = {
  name: "09 Limit reached",
  render: args => frame(args),
  async play({ canvasElement, args }) {
    const spy = (args as unknown as Spied).onCreate;
    const canvas = within(canvasElement);
    const form = canvas.getByRole("form", { name: "Add Challenge" });
    const row = within(form);

    // Locked: its fields and Add Challenge take nothing, and no Counter switch is drawn.
    for (const name of ["Game", "Win Condition"]) {
      const field = row.getByRole("textbox", { name });
      expect(field).toBeDisabled();
      expect(field).toHaveAttribute("aria-disabled", "true");
    }
    expect(row.getByRole("button", { name: "Add Challenge" })).toBeDisabled();
    expect(row.queryByRole("switch", { name: "Counter" })).toBeNull();
    expect(form).toHaveTextContent("This Winnie is full: 50 / 50 Challenges. Delete one to add another, or start a new Winnie.");
    // The empty state is not drawn.
    expect(canvas.queryByRole("heading", { name: "Create your first Challenge" })).toBeNull();

    // The link is the row's one stop for Tab, and it asks for Create Winnie.
    const link = row.getByRole("button", { name: "start a new Winnie" });
    link.focus();
    await userEvent.tab({ shift: true });
    expect(form.contains(document.activeElement)).toBe(false);
    await userEvent.tab();
    expect(link).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(spy).toHaveBeenCalledTimes(1);
    await userEvent.click(link);
    expect(spy).toHaveBeenCalledTimes(2);

    link.blur();
    await parkPointer();
    await finish(canvasElement);
  },
};
