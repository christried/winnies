// The add row as the run's stories render it (#414): the product's form (`addChallengeForm`) drawn by the product's
// `ChallengeAddRow`, with a fixture for the request. The container in the app is `ChallengeList`; this is its stand-in
// for a story, which has no store. A story that needs the empty state as well renders `ChallengeEmpty` beside it.

import type { AddChallengeBody } from "../../app/utils/add-challenge-form";
import type { FixtureChallenge } from "./run-fixtures";
import { defineComponent, h, ref } from "vue";
import ChallengeAddRow from "../../app/components/challenge/challenge-add-row.vue";
import ChallengeEmpty from "../../app/components/challenge/challenge-empty.vue";
import ChallengeHeading from "../../app/components/challenge/challenge-heading.vue";
import { addChallengeForm } from "../../app/utils/add-challenge-form";

/** What the add row's container hands out: the focus with the row's nudge. */
interface AddRowApi { focus: () => void }

/**
 * The add row with the product's form, the list's heading under it and, while nothing was added, the empty state, whose
 * button asks the row for the focus as `ChallengeList` does.
 * @param add the server's answer to an add
 * @param options `empty: false` leaves out the heading and the empty state
 * @param options.empty whether the heading and the empty state are drawn
 * @returns the component
 */
export function addRowHarness(add: (body: AddChallengeBody) => Promise<FixtureChallenge>, options: { empty?: boolean } = {}) {
  return defineComponent({
    name: "AddRowHarness",
    setup() {
      const rows = ref<FixtureChallenge[]>([]);
      const form = addChallengeForm<FixtureChallenge>({
        add,
        onAdded: created => rows.value.push(created),
        failed: () => {},
      });
      const addRow = ref<AddRowApi | null>(null);
      return () => [
        h(ChallengeAddRow, {
          ref: (instance: unknown) => {
            addRow.value = instance as AddRowApi | null;
          },
          form,
        }),
        ...options.empty === false
          ? []
          : [
              h(ChallengeHeading),
              ...rows.value.length === 0
                ? [
                    h(ChallengeEmpty, {
                      onAdd: () => addRow.value?.focus(),
                    }),
                  ]
                : [],
            ],
      ];
    },
  });
}
