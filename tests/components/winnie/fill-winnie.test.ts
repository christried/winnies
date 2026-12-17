import type { SurpriseChoice } from "../../../app/utils/surprise-form";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, inject, ref } from "vue";
import { useI18n } from "vue-i18n";
import ChallengeEmpty from "../../../app/components/challenge/challenge-empty.vue";
import UiEmptyIcon from "../../../app/components/ui/empty-icon.vue";
import UiFace from "../../../app/components/ui/face.vue";
import FillWinnieModal from "../../../app/components/winnie/fill-winnie-modal.vue";
import { apiErrorMessage } from "../../../app/utils/api-error";
import { fillWinnieForm } from "../../../app/utils/fill-winnie-form";
import { LOOK_IN_FORCE } from "../../../app/utils/look-in-force";
import { surpriseForm } from "../../../app/utils/surprise-form";
import { apiError } from "../../support/fetch-error";
import { countedGenreList } from "../../support/genres";
import { finish, parkPointer, settled } from "../support/component-checks";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { mount } from "../support/mount";
import { expectPhoneWidth, expectSheet } from "../support/phone";
import { surpriseMe } from "../support/surprise-checks";
import { draws, rerolls, SIX } from "../support/surprise-fixtures";
import { cutMarkup, page } from "../support/ui-kit";
import { t } from "../support/words";

// An empty Winnie's Surprise (spec #849 stories 30–32, #859): under "Add your first Challenge" the empty state offers
// "Or let Winnies surprise you" with the die. It opens the Surprise of Create Winnie without the name field, open at
// once, whose last button is "Add to Winnie". Once the Winnie has Challenges the empty state, and the offer, are gone.
// The form is the product's (`fillWinnieForm`); its request is a fixture.

/** What the last fill sent. */
let sent: SurpriseChoice | null = null;

/** The server fills the Winnie. */
async function filled(choice: SurpriseChoice): Promise<number> {
  sent = choice;
  return choice.winConditionIds.length;
}

/**
 * The empty state and the dialog, as `ChallengeList` draws them: the offer opens the dialog, and a filled Winnie has no
 * empty state.
 * @param fill the server's answer
 * @returns the component
 */
function harness(fill: (choice: SurpriseChoice) => Promise<number> = filled) {
  return defineComponent({
    name: "FillWinnieHarness",
    setup() {
      const look = inject(LOOK_IN_FORCE, ref("kawaii" as const));
      const { t: translate } = useI18n();
      const challenges = ref(0);
      let modal: { open: () => void; close: () => void } | null = null;
      const form = fillWinnieForm<number>({
        surprise: surpriseForm({
          list: ref(countedGenreList()),
          draw: draws(SIX),
          reroll: rerolls(),
          failureMessage: () => "(a failure no test reaches)",
          t: translate,
        }),
        fill,
        onFilled: (count) => {
          challenges.value = count;
          modal?.close();
        },
        failureMessage: thrown => apiErrorMessage(thrown, translate),
        t: translate,
      });
      // The list's heading above the empty state, as on the Workspace.
      return () => page("An empty Winnie", ...[
        h("h2", "Challenges"),
        ...challenges.value === 0
          ? [
              h(ChallengeEmpty, {
                onAdd: () => {},
                onSurprise: () => {
                  form.reset();
                  modal?.open();
                },
              }, {
                face: () => look.value === "kawaii"
                  ? h(UiFace, { mood: "ready", size: 72 })
                  : h(UiEmptyIcon, { icon: "playlist_add" }),
              }),
            ]
          : [
              h("p", `${challenges.value} Challenges`),
            ],
        h(FillWinnieModal, {
          ref: (instance: unknown) => {
            modal = instance as typeof modal;
          },
          form,
        }),
      ]);
    },
  });
}

/**
 * Opens the dialog from the empty state's offer.
 * @param canvasElement the part's container
 * @returns the dialog and the Surprise's panel in it
 */
async function openFill(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", {
    name: t("common.letWinniesSurprise"),
  }));
  const dialog = await within(canvasElement).findByRole("dialog", {
    name: t("workspace.fillModal.title"),
  });
  await settled();
  const panel = within(dialog).getByRole("region", {
    name: t("common.letWinniesSurprise"),
  });
  return { dialog, panel };
}

describe("Winnie/Fill an empty Winnie", {
  tags: ["look:minimal"],
}, () => {
  it("offers the Surprise under Add your first Challenge, without a name, and fills the Winnie", async () => {
    sent = null;
    const canvasElement = await mount(harness(), { motion: {} });
    const canvas = within(canvasElement);
    const first = canvas.getByRole("button", {
      name: t("workspace.empty.add"),
    });
    const offer = canvas.getByRole("button", {
      name: t("common.letWinniesSurprise"),
    });
    expect(offer).toBeVisible();
    expect(offer.getBoundingClientRect().top).toBeGreaterThan(first.getBoundingClientRect().bottom);
    // The die of Surprise me.
    const die = ([
      "w500",
      "w500-fill",
      "w600",
      "w700-fill",
    ] as const).map(cut => cutMarkup("casino", cut));
    expect(die).toContain(offer.querySelector("svg")!.innerHTML);

    const { dialog, panel } = await openFill(canvasElement);
    // No name field, and the Surprise open at once: no disclosure to open it.
    expect(within(dialog).queryByRole("textbox")).toBeNull();
    expect(within(dialog).queryByRole("button", {
      expanded: false,
      name: t("common.letWinniesSurprise"),
    })).toBeNull();
    expect(within(panel).getByRole("spinbutton", {
      name: t("workspace.createModal.surprise.hoursName"),
    })).toBeVisible();

    // Add to Winnie before a draw adds nothing, and says why.
    const action = within(dialog).getByRole("button", {
      name: t("common.addToWinnie"),
    });
    await userEvent.click(action);
    await waitFor(() => expect(within(dialog).getByText(t("workspace.fillModal.drawFirst"))).toBeVisible());
    expect(sent).toBeNull();

    await surpriseMe(panel);
    await userEvent.click(action);
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull());
    expect(sent).toEqual({
      hours: 6,
      winConditionIds: SIX.map(entry => entry.id),
      targets: SIX.map(() => 1),
    });
    // The Winnie has Challenges: the offer is gone.
    expect(canvas.queryByRole("button", {
      name: t("common.letWinniesSurprise"),
    })).toBeNull();
    await parkPointer();
    await finish(canvasElement);
  });

  it("says why when the Winnie got a Challenge meanwhile", async () => {
    const canvasElement = await mount(harness(async () => {
      throw apiError("winnie-not-empty");
    }), { motion: {} });
    const { dialog, panel } = await openFill(canvasElement);
    await surpriseMe(panel);
    await userEvent.click(within(dialog).getByRole("button", {
      name: t("common.addToWinnie"),
    }));
    await waitFor(() => expect(within(dialog).getByText(t("errors.winnieNotEmpty"))).toBeVisible());
    await parkPointer();
    await finish(canvasElement);
  });

  it("offers it in Minimal too", async () => {
    const canvasElement = await mount(harness(), { globals: MINIMAL_GLOBALS, motion: {} });
    expectMinimal(canvasElement);
    expect(within(canvasElement).getByRole("button", {
      name: t("common.letWinniesSurprise"),
    })).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  });

  it("reads Add to Winnie in German", async () => {
    const canvasElement = await mount(harness(), {
      globals: { locale: "de" },
      motion: {},
    });
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Oder lass dich von Winnies überraschen" }));
    const dialog = await within(canvasElement).findByRole("dialog", { name: "Lass dich von Winnies überraschen" });
    await settled();
    expect(within(dialog).getByRole("button", { name: "In die Winnie übernehmen" })).toBeVisible();
    await settled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("opens as a sheet on a phone, nothing sideways", async () => {
    const canvasElement = await mount(harness(), { motion: {}, viewport: "phone" });
    const { dialog, panel } = await openFill(canvasElement);
    await expectSheet(dialog);
    await surpriseMe(panel);
    expectPhoneWidth();
    await parkPointer();
    await finish(canvasElement);
  });

  // In German the offer is wider than a phone on one line: it wraps inside the empty state instead.
  it("fits a phone in German, nothing sideways", async () => {
    const canvasElement = await mount(harness(), {
      globals: { locale: "de" },
      motion: {},
      viewport: "phone",
    });
    const buttons = [
      t("workspace.empty.add"),
      t("common.letWinniesSurprise"),
    ].map(name => within(canvasElement).getByRole("button", { name }));
    await document.fonts.ready;
    for (const button of buttons) {
      const box = button.getBoundingClientRect();
      expect(box.left, button.textContent ?? "").toBeGreaterThanOrEqual(0);
      expect(box.right, button.textContent ?? "").toBeLessThanOrEqual(390);
    }
    expectPhoneWidth();
    const { dialog, panel } = await openFill(canvasElement);
    await expectSheet(dialog);
    await surpriseMe(panel);
    expectPhoneWidth();
    await parkPointer();
    await finish(canvasElement);
  });
});
