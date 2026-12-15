import type { ProfileSort as Sort } from "../../../app/utils/profile-view";
import type { MessageKey } from "../../../app/utils/translate";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import ProfileSort from "../../../app/components/profile/profile-sort.vue";
import { finish, openMenu, parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { t } from "../support/words";

// The Profile's sort button and its menu (#725; #823, spec #806 story 22): sized to the longest sort, in English and in
// German, so every sort reads in full on the button and in the menu, „Zuletzt gespielt, älteste zuerst“ included. On a
// phone the button runs the part's full width and the menu is a sheet. The part holds the sort as the Profile does.

/** The four sorts in the menu's order, each with its words. */
const SORTS: readonly [Sort, MessageKey][] = [
  ["played-newest", "profile.winnies.sort.playedNewest"],
  ["played-oldest", "profile.winnies.sort.playedOldest"],
  ["created-newest", "profile.winnies.sort.createdNewest"],
  ["created-oldest", "profile.winnies.sort.createdOldest"],
];

/** The sort button in a part of the Profile's width, holding the sort it chooses. */
const part = defineComponent({
  setup() {
    const sort = ref<Sort>("played-newest");
    return () => h("main", { style: "box-sizing:border-box;width:100%;max-width:1080px;padding:16px" }, [
      h("h1", { class: "sr-only" }, t("profile.heading")),
      h(ProfileSort, {
        "modelValue": sort.value,
        "onUpdate:modelValue": (next: Sort) => {
          sort.value = next;
        },
      }),
    ]);
  },
});

/**
 * Expects a line to show its text in full: no part of it cut.
 * @param line the line
 * @param words what it says
 */
function expectWhole(line: HTMLElement | null, words: string) {
  expect(line).not.toBeNull();
  expect(line).toHaveTextContent(words);
  expect(line!.scrollWidth, `"${words}" is cut`).toBeLessThanOrEqual(line!.clientWidth);
}

describe("Profile/Sort", () => {
  for (const viewport of ["desktop", "phone"] as const) {
    for (const locale of ["en", "de"] as const) {
      it(`every sort in full, ${viewport}, ${locale}`, async () => {
        const canvasElement = await mount(part, {
          motion: {},
          viewport,
          globals: { locale },
        });
        await document.fonts.ready;
        const widths: number[] = [];

        for (const [index, [, key]] of SORTS.entries()) {
          const button = within(canvasElement).getByRole("button", {
            name: t("profile.winnies.sort.name", {
              sort: t(key),
            }),
          });
          expectWhole(button.querySelector("[data-sort-label]"), t(key));
          widths.push(button.getBoundingClientRect().width);

          // The menu holds every sort in full too; the next one is chosen.
          const menu = await openMenu(button);
          const items = within(menu).getAllByRole("menuitemradio");
          expect(items).toHaveLength(SORTS.length);
          for (const [i, item] of items.entries())
            expectWhole(item.querySelector("[data-menu-label]"), t(SORTS[i]![1]));
          await userEvent.click(items[(index + 1) % SORTS.length]!);
          await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
        }

        // Sized to the longest sort, the button keeps its width whichever is chosen.
        expect(new Set(widths).size, "the button's widths").toBe(1);

        await parkPointer();
        await finish(canvasElement);
      });
    }
  }
});
