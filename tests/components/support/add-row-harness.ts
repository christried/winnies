// The add row as the component tests render it (#414): the product's form (`addChallengeForm`) drawn by the product's
// `ChallengeAddRow`, with a fixture for the request. The container in the app is `ChallengeList`; this is its stand-in
// for a test, which has no store. A test that needs the empty state as well renders `ChallengeEmpty` beside it.

import type { Catalog } from "../../../app/composables/use-catalog";
import type { AddChallengeBody } from "../../../app/utils/add-challenge-form";
import type { FixtureChallenge } from "./run-fixtures";
import { defineComponent, h, inject, ref } from "vue";
import { useI18n } from "vue-i18n";
import ChallengeAddRow from "../../../app/components/challenge/challenge-add-row.vue";
import ChallengeEmpty from "../../../app/components/challenge/challenge-empty.vue";
import ChallengeHeading from "../../../app/components/challenge/challenge-heading.vue";
import UiEmptyIcon from "../../../app/components/ui/empty-icon.vue";
import UiFace from "../../../app/components/ui/face.vue";
import { provideCatalog } from "../../../app/composables/use-catalog";
import { addChallengeForm } from "../../../app/utils/add-challenge-form";
import { LOOK_IN_FORCE } from "../../../app/utils/look-in-force";
import { QUOTA_NOW } from "./run-fixtures";

/** What the add row's container hands out: the focus with the row's nudge. */
interface AddRowApi { focus: () => void }

/**
 * The add row with the product's form, the list's heading under it and, while nothing was added, the empty state, whose
 * button asks the row for the focus as `ChallengeList` does.
 * @param add the server's answer to an add
 * @param options what differs from frame 03's row
 * @param options.empty whether the heading and the empty state are drawn
 * @param options.full the Winnie holds 50 Challenges: the row is locked and the empty state is not drawn
 * @param options.onCreate what "start a new Winnie" of the full row does
 * @param options.givenUp the Winnie is Given up: the row is locked and says why (spec #165)
 * @param options.catalog where the game field's suggestions come from (spec #213); none without one
 * @param options.onSuggest what the row's die does (#860): the caller opens the Suggestion dialog
 * @returns the component
 */
export function addRowHarness(add: (body: AddChallengeBody) => Promise<FixtureChallenge>, options: { empty?: boolean; full?: boolean; onCreate?: () => void; givenUp?: boolean; catalog?: Catalog; onSuggest?: () => void } = {}) {
  return defineComponent({
    name: "AddRowHarness",
    setup() {
      // As `ChallengeList` fills the empty state: the Face in Kawaii, the empty state's icon in Minimal (spec #653).
      const look = inject(LOOK_IN_FORCE, ref("kawaii" as const));
      if (options.catalog)
        provideCatalog(options.catalog);
      const rows = ref<FixtureChallenge[]>([]);
      const form = addChallengeForm<FixtureChallenge>({
        add,
        onAdded: created => rows.value.push(created),
        failed: () => {},
        now: () => QUOTA_NOW,
        t: useI18n().t,
      });
      const addRow = ref<AddRowApi | null>(null);
      return () => [
        h(ChallengeAddRow, {
          ref: (instance: unknown) => {
            addRow.value = instance as AddRowApi | null;
          },
          form,
          full: options.full ?? false,
          givenUp: options.givenUp ?? false,
          onCreate: options.onCreate ?? (() => {}),
          onSuggest: options.onSuggest ?? (() => {}),
        }),
        ...options.empty === false
          ? []
          : [
              h(ChallengeHeading),
              ...rows.value.length === 0 && !options.full
                ? [
                    h(ChallengeEmpty, {
                      onAdd: () => addRow.value?.focus(),
                    }, {
                      face: () => look.value === "kawaii"
                        ? h(UiFace, { mood: "ready", size: 72 })
                        : h(UiEmptyIcon, { icon: "playlist_add" }),
                    }),
                  ]
                : [],
            ],
      ];
    },
  });
}
