import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { CreatedRow } from "../support/create-winnie-fixtures";
import type { ModalApi } from "../support/modal-frame";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import AppFooter from "../../app/components/app-footer.vue";
import AppNav from "../../app/components/app-nav.vue";
import WelcomeCard from "../../app/components/welcome-card.vue";
import CreateWinnieModal from "../../app/components/winnie/create-winnie-modal.vue";
import { createWinnieForm } from "../../app/utils/create-winnie-form";
import { surpriseForm } from "../../app/utils/surprise-form";
import { parkPointer, settled } from "../support/component-checks";
import { created, FAILURE, LONG_NAME, NAME, NOW } from "../support/create-winnie-fixtures";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, expectSheet, PHONE } from "../support/phone";
import { OWNER, VERSION } from "../support/shell-fixtures";
import { draws, HADES, rerolls, SIX } from "../support/surprise-fixtures";
import { HoldClock, innerOf, stillForThePicture, winniebertsIn } from "../support/winniebert-picture";
import { escapeRegExp, t } from "../support/words";

// The welcome, frame 02 (#399, spec #791): an Owner with no Winnies, the nav's no-winnies form, the welcome card and the
// footer, as `app/pages/index.vue` lays them out. Its Create Winnie opens the Create Winnie dialog with the field's name
// (#793), wired as `WorkspaceWelcome` and `WorkspaceCreateWinnieModal` wire it: the dialog's form is the product's
// (`createWinnieForm`), its request a fixture, and a cancel gives the dialog's last name back to the field. Winniebert
// stands above the title, Ready, and can be booped.

/** What the stories record of the product's request: the names Create sent. */
const sent: string[] = [];

/**
 * The Workspace with no Winnies: the card, and the Create Winnie dialog it opens, holding the product's form.
 * @returns the render function
 */
function frame() {
  const Welcome = defineComponent({
    name: "WelcomeHarness",
    setup() {
      const { t: translate } = useI18n();
      const name = ref("");
      let modal: ModalApi | null = null;
      // Created, the dialog closes and gives nothing back: the Workspace shows the Winnie in the welcome's place.
      let createdIt = false;
      const form = createWinnieForm<CreatedRow>({
        create: async (typed) => {
          sent.push(typed);
          return created(typed);
        },
        surprise: surpriseForm({
          draw: draws(SIX),
          reroll: rerolls(HADES),
          failureMessage: () => FAILURE,
          t: translate,
        }),
        testWebhook: async () => ({
          delivery: { delivered: true },
        }),
        onCreated: () => {
          createdIt = true;
          modal?.close();
        },
        now: () => NOW,
        failureMessage: () => FAILURE,
        t: translate,
      });
      return () => [
        h(WelcomeCard, {
          "ownerName": OWNER.name,
          "name": name.value,
          "onUpdate:name": (value: string) => {
            name.value = value;
          },
          "onCreate": () => {
            createdIt = false;
            form.reset(name.value);
            modal?.open();
          },
        }),
        h(CreateWinnieModal, {
          ref: (instance: unknown) => {
            modal = instance as ModalApi | null;
          },
          form,
          onClosed: () => {
            if (!createdIt)
              name.value = form.name.value;
          },
        }),
      ];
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

// The card's words in the story's language: read inside a play function, never at the top level (`support/words.ts`).
const title = () => t("workspace.welcome.title", { name: OWNER.name });

function cardOf(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("region", {
    name: title(),
  });
}
function fieldOf(card: HTMLElement) {
  return within(card).getByRole("textbox", {
    name: t("workspace.winnieName.label"),
  });
}
function createOf(card: HTMLElement) {
  return within(card).getByRole("button", {
    name: t("nav.createWinnie"),
  });
}

/**
 * Waits for the Create Winnie dialog the welcome opened, with the focus in its name field.
 * @param canvasElement the story's canvas
 * @returns the dialog and its field
 */
async function dialogOf(canvasElement: HTMLElement) {
  const dialog = await within(canvasElement.ownerDocument.body).findByRole("dialog", {
    name: t("workspace.createModal.title"),
  });
  const field = within(dialog).getByRole("textbox", {
    name: t("workspace.winnieName.label"),
  });
  await waitFor(() => expect(field).toHaveFocus());
  return { dialog, field };
}

/**
 * Waits until the dialog has closed and its leave has played.
 * @param canvasElement the story's canvas
 */
async function closedDialog(canvasElement: HTMLElement) {
  await waitFor(() => expect(within(canvasElement.ownerDocument.body).queryByRole("dialog")).toBeNull());
  await settled();
}

/**
 * The card as frame 02 draws it: the title, the lead's one sentence, Winniebert above the title as the boopable one, the
 * field and Create Winnie, and nothing more.
 * @param canvasElement the story's canvas
 * @returns the card
 */
function checkCard(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(title());
  const card = cardOf(canvasElement);
  expect(within(card).getByText(t("workspace.welcome.lead"))).toBeVisible();
  // No steps under the form, and no "Name your first one." after the lead's sentence (#793).
  expect(within(card).queryByRole("list")).toBeNull();
  expect(card.querySelector("p")?.textContent?.trim()).toBe(t("workspace.welcome.lead"));

  // Winniebert, Ready and 180 wide, above the title, inside the button that boops him.
  const [winniebert, ...others] = winniebertsIn(canvasElement);
  expect(others).toHaveLength(0);
  expect(winniebert).toHaveAttribute("data-mood", "ready");
  expect(winniebert!.querySelector("[data-winniebert-band]")).toBeNull();
  expect(innerOf(winniebert!).offsetWidth).toBe(180);
  const boop = within(card).getByRole("button", {
    name: t("common.boopWinniebert"),
  });
  expect(boop.contains(winniebert!)).toBe(true);
  expect(boop.compareDocumentPosition(canvas.getByRole("heading", { level: 1 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  // The field: the handoff's placeholder, no counter, no message.
  const field = fieldOf(card);
  expect(field).toHaveAttribute("placeholder", t("workspace.welcome.placeholder"));
  expect(field).not.toHaveAttribute("aria-describedby");
  expect(createOf(card)).toBeVisible();
  return card;
}

export const Default: Story = {
  name: "02 Welcome",
  render: frame(),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const card = checkCard(canvasElement);
    expect(card.textContent).not.toMatch(/up to 50|Overlay/);

    // The nav has no picker, no Share and no Create Winnie of its own: the card's is the one.
    const nav = canvas.getByRole("navigation", {
      name: t("nav.main"),
    });
    expect(within(nav).queryByRole("button", {
      name: new RegExp([
        t("nav.createWinnie"),
        t("workspace.share.button"),
        t("workspace.picker.trigger", { name: "" }),
      ].map(escapeRegExp).join("|")),
    })).toBeNull();
    expect(within(nav).getByRole("button", {
      name: t("account.label", { name: OWNER.name }),
    })).toBeVisible();

    // A press boops Winniebert: he cheers, as on every other surface.
    const boop = within(card).getByRole("button", {
      name: t("common.boopWinniebert"),
    });
    await userEvent.click(boop);
    expect(boop.querySelector("[data-winniebert]")).toHaveAttribute("data-mood", "cheer");

    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};

export const OpensCreateWinnie: Story = {
  name: "02 Welcome, opens Create Winnie with its name",
  render: frame(),
  async play({ canvasElement }) {
    const card = cardOf(canvasElement);
    const field = fieldOf(card);

    // The name typed here is the dialog's, and nothing is created by the press.
    sent.length = 0;
    await userEvent.type(field, NAME);
    await userEvent.click(createOf(card));
    let { field: dialogField } = await dialogOf(canvasElement);
    expect(dialogField).toHaveValue(NAME);
    expect(sent).toEqual([]);

    // Cancelled, the dialog gives its last name back to the field.
    await userEvent.clear(dialogField);
    await userEvent.type(dialogField, LONG_NAME);
    await userEvent.keyboard("{Escape}");
    await closedDialog(canvasElement);
    expect(field).toHaveValue(LONG_NAME);

    // Enter in the field opens it too, with that name; the dialog creates.
    await userEvent.clear(field);
    await userEvent.type(field, `${NAME}{Enter}`);
    ({ field: dialogField } = await dialogOf(canvasElement));
    expect(dialogField).toHaveValue(NAME);
    await userEvent.keyboard("{Enter}");
    await closedDialog(canvasElement);
    expect(sent).toEqual([NAME]);

    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};

export const OpensCreateWinnieEmpty: Story = {
  name: "02 Welcome, opens Create Winnie without a name",
  render: frame(),
  async play({ canvasElement }) {
    const card = cardOf(canvasElement);

    // With the field empty the dialog opens empty, and the dialog is what refuses no name.
    await userEvent.click(createOf(card));
    const { dialog, field } = await dialogOf(canvasElement);
    expect(field).toHaveValue("");
    expect(within(card).queryByRole("alert")).toBeNull();
    await userEvent.keyboard("{Enter}");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(t("workspace.winnieName.empty"));

    // Named in the dialog and cancelled, the name comes back to the welcome.
    await userEvent.type(field, NAME);
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    }));
    await closedDialog(canvasElement);
    expect(fieldOf(card)).toHaveValue(NAME);

    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};

export const Phone: Story = {
  name: "02-phone Welcome",
  parameters: PHONE,
  render: frame(),
  async play({ canvasElement }) {
    expectPhoneWidth();
    const card = checkCard(canvasElement);

    // On a phone the dialog is the sheet, with the welcome's name; closed, the name comes back.
    await userEvent.type(fieldOf(card), NAME);
    await userEvent.click(createOf(card));
    const { dialog, field } = await dialogOf(canvasElement);
    await expectSheet(dialog);
    expect(field).toHaveValue(NAME);
    await userEvent.type(field, "!");
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("common.close"),
    }));
    await closedDialog(canvasElement);
    expect(fieldOf(card)).toHaveValue(`${NAME}!`);
    expectPhoneWidth();

    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};

/**
 * The welcome in Minimal (spec #653, frame 26b "No Winnies yet"): no Winniebert, so the card starts with its heading.
 * @param canvasElement the story's canvas
 */
function checkMinimalWelcome(canvasElement: HTMLElement) {
  expectMinimal(canvasElement);
  const card = cardOf(canvasElement);
  const heading = within(card).getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent(title());
  expect(heading.getBoundingClientRect().top - card.getBoundingClientRect().top).toBeLessThan(80);
  expect(fieldOf(card)).toBeVisible();
}

export const MinimalDefault: Story = {
  tags: ["look:minimal"],
  globals: MINIMAL_GLOBALS,
  name: "02 Welcome, Minimal",
  render: frame(),
  async play({ canvasElement }) {
    checkMinimalWelcome(canvasElement);
    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};

export const MinimalDefaultPhone: Story = {
  tags: ["look:minimal"],
  globals: MINIMAL_GLOBALS,
  name: "02-phone Welcome, Minimal",
  parameters: PHONE,
  render: frame(),
  async play({ canvasElement }) {
    expectPhoneWidth();
    checkMinimalWelcome(canvasElement);
    await parkPointer();
    await stillForThePicture(canvasElement);
  },
};
