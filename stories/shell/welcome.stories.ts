import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { CreatedRow } from "../support/create-winnie-fixtures";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h } from "vue";
import { useI18n } from "vue-i18n";
import AppFooter from "../../app/components/app-footer.vue";
import AppNav from "../../app/components/app-nav.vue";
import WelcomeCard from "../../app/components/welcome-card.vue";
import { createWinnieForm } from "../../app/utils/create-winnie-form";
import { parkPointer, settled } from "../support/component-checks";
import { atQuota, created, FAILURE, LONG_NAME, NAME, NOW } from "../support/create-winnie-fixtures";
import { withMotionSurface } from "../support/motion-surface";
import { OWNER, VERSION } from "../support/shell-fixtures";
import { HoldClock, innerOf, stillForThePicture, winniebertsIn } from "../support/winniebert-picture";

// The welcome, frame 02 (#399): an Owner with no Winnies, the nav's no-winnies form, the welcome card and the footer, as
// `app/pages/index.vue` lays them out. The card's form is the product's (`createWinnieForm`, the same as Create
// Winnie's); its request is a fixture. Winniebert stands above the title, Ready, as in the handoff.

/**
 * The Workspace with no Winnies: the card holds the product's form, with a fixture for its request.
 * @param create the server's answer
 * @returns the render function
 */
function frame(create: (name: string) => Promise<CreatedRow>) {
  const Welcome = defineComponent({
    name: "WelcomeHarness",
    setup() {
      const form = createWinnieForm<CreatedRow>({
        create,
        onCreated: () => {},
        now: () => NOW,
        failureMessage: () => FAILURE,
        t: useI18n().t,
      });
      return () => h(WelcomeCard, {
        ownerName: OWNER.name,
        form,
      });
    },
  });
  return () => () => h(HoldClock, null, () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "no-winnies",
          themePreference: "system",
          user: OWNER,
        }),
      ]),
      h("main", [
        h(Welcome),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
  ]));
}

const meta = {
  title: "Shell/Welcome",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const TITLE = `Welcome, ${OWNER.name}!`;
const BODY = "A Winnie is your list of gaming Challenges, with one Total Timer that runs while you play. Name your first one.";

const cardOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole("region", { name: TITLE });
const fieldOf = (card: HTMLElement) => within(card).getByRole("textbox", { name: "Winnie name" });
const createOf = (card: HTMLElement) => within(card).getByRole("button", { name: "Create Winnie" });

export const Default: Story = {
  name: "02 Welcome",
  render: frame(created),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(TITLE);
    const card = cardOf(canvasElement);
    expect(within(card).getByText(BODY)).toBeVisible();

    // Winniebert, Ready and 180 wide, above the title. He is decorative, so the card keeps its name.
    const [winniebert, ...others] = winniebertsIn(canvasElement);
    expect(others).toHaveLength(0);
    expect(winniebert).toHaveAttribute("data-mood", "ready");
    expect(winniebert).toHaveAttribute("aria-hidden", "true");
    expect(winniebert!.querySelector("[data-winniebert-band]")).toBeNull();
    expect(innerOf(winniebert!).offsetWidth).toBe(180);
    expect(card.contains(winniebert!)).toBe(true);
    expect(winniebert!.compareDocumentPosition(canvas.getByRole("heading", { level: 1 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(card.textContent).not.toMatch(/up to 50|Overlay/);

    // The three steps, in order.
    const steps = within(card).getByRole("list");
    expect(within(steps).getAllByRole("listitem").map(item => item.textContent?.trim())).toEqual([
      "1Name your Winnie",
      "2Add your Challenges",
      "3Share your Winnie",
    ]);

    // The nav has no picker, no Share and no Create Winnie of its own: the card's is the one.
    const nav = canvas.getByRole("navigation", { name: "Main" });
    expect(within(nav).queryByRole("button", { name: /Create Winnie|Share|Switch Winnie/ })).toBeNull();
    expect(within(nav).getByRole("button", { name: `Account, ${OWNER.name}` })).toBeVisible();

    // The field: the handoff's placeholder, no counter, no message.
    const field = fieldOf(card);
    expect(field).toHaveAttribute("placeholder", "Name your Winnie, e.g. Kitty vs. the world");
    expect(field).not.toHaveAttribute("aria-describedby");

    // Enter in the field sends it: the form takes the name and clears nothing on its own.
    await userEvent.type(field, `${NAME}{Enter}`);
    await settled();
    expect(within(card).queryByRole("alert")).toBeNull();
    await userEvent.clear(field);

    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};

export const NameRequired: Story = {
  name: "02 Welcome, name required",
  render: frame(created),
  async play({ canvasElement }) {
    const card = cardOf(canvasElement);
    const field = fieldOf(card);

    await userEvent.click(createOf(card));
    const alert = await within(card).findByRole("alert");
    expect(alert).toHaveTextContent("Give your Winnie a name.");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("Give your Winnie a name.");

    // Spaces only, by Enter, are no name either.
    await userEvent.type(field, "   {Enter}");
    expect(await within(card).findByRole("alert")).toHaveTextContent("Give your Winnie a name.");

    await userEvent.clear(field);
    await userEvent.click(createOf(card));
    await within(card).findByRole("alert");
    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};

export const NameTooLong: Story = {
  name: "02 Welcome, name too long",
  render: frame(created),
  async play({ canvasElement }) {
    const card = cardOf(canvasElement);
    const field = fieldOf(card);

    await userEvent.type(field, "a".repeat(19));
    expect(within(card).queryByText(/\/ 30/)).toBeNull();
    await userEvent.clear(field);
    await userEvent.type(field, LONG_NAME);
    expect(field).toHaveValue(LONG_NAME);
    expect(within(card).getByText("39 / 30")).toBeVisible();
    await userEvent.keyboard("{Enter}");
    expect(await within(card).findByRole("alert")).toHaveTextContent("Keep it to 30 characters. This one has 39.");

    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};

export const Quota: Story = {
  name: "02 Welcome, Quota reached",
  render: frame(atQuota),
  async play({ canvasElement }) {
    const card = cardOf(canvasElement);
    await userEvent.type(fieldOf(card), NAME);
    await userEvent.click(createOf(card));

    // The field and the button are replaced by the notice, which takes the focus so it is not lost.
    const status = await within(card).findByRole("status");
    expect(status).toHaveTextContent("You can create 10 Winnies per day. Try again in 3 h 12 min.");
    expect(within(card).queryByRole("textbox")).toBeNull();
    expect(within(card).queryByRole("button", { name: "Create Winnie" })).toBeNull();
    await waitFor(() => expect(card.contains(document.activeElement)).toBe(true));

    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};
