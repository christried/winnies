import type { Mock } from "vitest";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import ProfileDisplayNameField from "../../../app/components/profile/profile-display-name-field.vue";
import { finish, parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { inLanguage, t } from "../support/words";

// The Profile's Display name part (#613, spec #602 stories 54 to 58): the field with the counter and the over-limit
// message of the other fields, saved with Enter or Save, and the save said under the field. The page's own wiring
// (`profile-display-name.vue`) is stood in for by a save that always goes through. Every name here is made up.

/** A name from a first sign-in, past the 30 characters a chosen one may have. */
const LONG = "A name from the first sign-in, past the limit";

/**
 * The test's spy on the part's `save`.
 * @param args the test's args
 * @returns the spy
 */
function saveSpy(args: unknown) {
  return (args as { onSave: Mock }).onSave;
}

/**
 * The part as the Profile shows it, with a save that goes through and stores the name it was sent.
 *
 * @param name the Display name as it is saved
 * @param args the test's spies
 * @param fields what the caller hands the part beside the name
 * @param fields.error a failed save's message
 * @returns the page
 */
function page(name: string, args: Record<string, unknown>, fields: { error?: string } = {}) {
  return defineComponent({
    setup() {
      const saved = ref(name);
      const saves = ref(0);
      return () => h("main", { style: "box-sizing:border-box;width:100%;max-width:1080px;padding:16px" }, [
        h("h1", { class: "sr-only" }, t("profile.heading")),
        h(ProfileDisplayNameField, {
          name: saved.value,
          saves: saves.value,
          error: fields.error,
          onSave: (next: string) => {
            saveSpy(args)(next);
            saved.value = next;
            saves.value++;
          },
        }),
      ]);
    },
  });
}

function fieldOf(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("textbox", {
    name: t("profile.displayName.label"),
  });
}

/** The motion surface's parameters for every test here. */
const MOTION = {};

/** What every test passes its part, with fresh spies each time. */
function metaArgs() {
  return {
    onSave: vi.fn(),
  };
}

describe("Profile/Display name", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("saved", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(page("Kitty", args), { motion: MOTION });
    const canvas = within(canvasElement);
    expect(canvas.getByText(inLanguage({
      en: "How Winnies calls you. Nobody else sees it (yet).",
      de: "So nennt dich Winnies. Sonst sieht ihn (noch) niemand.",
    }))).toBeVisible();
    expect(canvas.getByRole("heading", {
      level: 2,
      name: t("profile.displayName.heading"),
    })).toBeVisible();
    const field = fieldOf(canvasElement);
    expect(field).toHaveValue("Kitty");

    await userEvent.clear(field);
    await userEvent.type(field, "  Kitty vs. the world  {Enter}");

    expect(saveSpy(args)).toHaveBeenCalledWith("Kitty vs. the world");
    await waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent(t("profile.displayName.saved")));
    expect(field).toHaveValue("Kitty vs. the world");
    await parkPointer();
    await finish(canvasElement);
  });

  it("empty", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(page("Kitty", args), { motion: MOTION });
    const canvas = within(canvasElement);
    await userEvent.clear(fieldOf(canvasElement));
    await userEvent.click(canvas.getByRole("button", {
      name: t("profile.displayName.save"),
    }));

    await waitFor(() => expect(canvas.getByRole("alert")).toHaveTextContent(t("profile.displayName.empty")));
    expect(fieldOf(canvasElement)).toHaveAttribute("aria-invalid", "true");
    expect(saveSpy(args)).not.toHaveBeenCalled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("long from first sign in", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(page(LONG, args), { motion: MOTION });
    const canvas = within(canvasElement);
    // The field shows the name as it is, with the counter past the limit.
    expect(fieldOf(canvasElement)).toHaveValue(LONG);
    expect(canvas.getByText(`${LONG.length} / 30`, { exact: false })).toBeVisible();

    await userEvent.click(canvas.getByRole("button", {
      name: t("profile.displayName.save"),
    }));

    await waitFor(() => expect(canvas.getByRole("alert")).toHaveTextContent(t("profile.displayName.tooLong", { max: 30, count: LONG.length })));
    expect(saveSpy(args)).not.toHaveBeenCalled();
    await parkPointer();
    await finish(canvasElement);
  });

  it("save failed", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(page("Kitty", args, {
      error: t("profile.displayName.saveFailed"),
    }), { motion: MOTION });
    expect(within(canvasElement).getByRole("alert")).toHaveTextContent(t("profile.displayName.saveFailed"));
    await parkPointer();
    await finish(canvasElement);
  });
});
