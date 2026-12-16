import type { ProfileSort as Sort } from "../../../shared/utils/winnie-sorts";
import { waitFor, within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import ProfileSort from "../../../app/components/profile/profile-sort.vue";
import { PROFILE_SORTS } from "../../../shared/utils/winnie-sorts";
import { finish, openMenu, parkPointer, settled } from "../support/component-checks";
import { mount } from "../support/mount";
import { speaking } from "../support/words";

// The Profile's sort button and its menu (#823, spec #806 story 22): each sort reads in full, in English and in German,
// whose „Zuletzt gespielt, älteste zuerst“ is the longest, on the desktop beside the heading and on a phone at the
// part's full width, where it may wrap but is never cut.

const WORDS = {
  "played-newest": "profile.winnies.sort.playedNewest",
  "played-oldest": "profile.winnies.sort.playedOldest",
  "created-newest": "profile.winnies.sort.createdNewest",
  "created-oldest": "profile.winnies.sort.createdOldest",
} as const satisfies Record<Sort, string>;

/** The part's content width on a phone: 390px less the page's and the part's padding. */
const PHONE_PART = 322;

/**
 * Expects an element to show all of its text: nothing runs past its width, where an ellipsis would cut it. Its lines
 * wrap where they must, and its height grows with them.
 * @param el the element
 */
function expectWhole(el: HTMLElement) {
  expect(el.scrollWidth, el.textContent ?? "").toBeLessThanOrEqual(el.clientWidth);
}

for (const viewport of ["desktop", "phone"] as const) {
  describe(`Profile/Sort, ${viewport}`, () => {
    for (const locale of ["en", "de"] as const) {
      for (const sort of PROFILE_SORTS) {
        it(`${sort} in full, ${locale}`, async () => {
          const t = speaking(locale);
          const canvasElement = await mount(() => h("main", {
            style: viewport === "phone"
              ? `width:${PHONE_PART}px;display:flex;flex-wrap:wrap`
              : "display:flex;flex-wrap:wrap;justify-content:flex-end",
          }, [
            h(ProfileSort, {
              modelValue: sort,
              class: viewport === "phone"
                ? "basis-full"
                : "",
            }),
          ]), {
            motion: {},
            viewport,
            globals: { locale },
          });
          const button = within(canvasElement).getByRole("button", {
            name: t("profile.winnies.sort.name", {
              sort: t(WORDS[sort]),
            }),
          });
          const words = button.querySelector<HTMLElement>("[data-profile-sort-words]")!;
          const shown = [...words.children].find(word => !word.hasAttribute("aria-hidden")) as HTMLElement;
          expect(shown).toHaveTextContent(t(WORDS[sort]));
          expectWhole(shown);
          expectWhole(words);
          // The words stay inside the button, and the button inside its place.
          const box = button.getBoundingClientRect();
          const text = shown.getBoundingClientRect();
          expect(text.right).toBeLessThanOrEqual(box.right);
          expect(text.bottom).toBeLessThanOrEqual(box.bottom);
          expect(box.right).toBeLessThanOrEqual(canvasElement.getBoundingClientRect().right + 0.5);

          // The menu, or the phone's sheet: every sort whole, none cut.
          const menu = await openMenu(button);
          await settled();
          const items = within(menu).getAllByRole("menuitemradio");
          expect(items.map(item => item.textContent?.trim())).toEqual(PROFILE_SORTS.map(s => t(WORDS[s])));
          for (const item of items) {
            const label = item.querySelector<HTMLElement>("[data-menu-label]")!;
            await waitFor(() => expectWhole(label));
            expect(label).not.toHaveAttribute("data-cut");
          }
          await parkPointer();
          await finish(canvasElement);
        });
      }
    }
  });
}
