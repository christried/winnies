// The edit card as the run's stories render it (#419): the product's form (`editChallengeForm`) drawn by the product's
// `ChallengeEditCard`, with a fixture for the request. The container in the app is `WorkspaceChallengeEditCard`; this is
// its stand-in for a story, which has no store. A row draws it in its `editor` slot (`RowListeners.editor`).

import type { VNode } from "vue";
import type { Catalog } from "../../../app/composables/use-catalog";
import type { EditChallengeBody, EditFocus } from "../../../app/utils/edit-challenge-form";
import type { FaceMood } from "../../../shared/utils/mood";
import type { FixtureChallenge } from "./run-fixtures";
import { waitFor } from "@testing-library/dom";
import { expect } from "vitest";
import { defineComponent, h } from "vue";
import { useI18n } from "vue-i18n";
import ChallengeEditCard from "../../../app/components/challenge/challenge-edit-card.vue";
import { provideCatalog } from "../../../app/composables/use-catalog";
import { editChallengeForm } from "../../../app/utils/edit-challenge-form";
import { browserPrefersReduced } from "./motion-play";

/** What a story hears of the card, and how its request answers. */
export interface EditCardOptions {
  /** The field that takes the focus on opening */
  focus?: EditFocus;
  /** The server's answer to Save; by default the Challenge with what was sent */
  save?: (body: EditChallengeBody) => Promise<FixtureChallenge>;
  /** The server saved the Challenge: its answer */
  onSaved?: (saved: FixtureChallenge) => void;
  /** Saved, or nothing to save: the card closes */
  onClose?: () => void;
  /** Cancel or Esc */
  onCancel?: () => void;
  /** A failure that is not a field's */
  onFailed?: (thrown: unknown) => void;
  /** Where the game field's suggestions come from (spec #213); none without one */
  catalog?: Catalog;
}

/**
 * The card of one Challenge, with a fresh form on each mount, as the Workspace opens it.
 * @param challenge the Challenge being edited
 * @param options the focus, the request and what the story hears
 * @returns the component; its `mood` prop is the row's Face
 */
export function editCardHarness(challenge: FixtureChallenge, options: EditCardOptions = {}) {
  return defineComponent({
    name: "EditCardHarness",
    props: {
      /** The row's Face */
      mood: { type: String as () => FaceMood, required: true },
    },
    setup(props) {
      if (options.catalog)
        provideCatalog(options.catalog);
      const form = editChallengeForm<FixtureChallenge>(challenge, {
        save: options.save ?? (async body => ({
          ...challenge,
          ...body,
          target: body.target ?? 0,
        })),
        onSaved: saved => options.onSaved?.(saved),
        failed: thrown => options.onFailed?.(thrown),
        t: useI18n().t,
      });
      return () => h(ChallengeEditCard, {
        form,
        mood: props.mood,
        focus: options.focus ?? "game",
        onSaved: () => options.onClose?.(),
        onCancel: () => options.onCancel?.(),
      });
    },
  });
}

/**
 * A row's `editor` slot that draws the edit card.
 * @param challenge the Challenge being edited
 * @param options the focus, the request and what the story hears
 * @returns the slot
 */
export function editCardSlot(challenge: FixtureChallenge, options: EditCardOptions = {}): (props: { mood: FaceMood }) => VNode {
  const Card = editCardHarness(challenge, options);
  return ({ mood }) => h(Card, { mood });
}

/**
 * Waits until the card's Face has started its accents' loops (Snooze's zzz). `v-loop` starts a loop once an observer has
 * seen its element on screen, a frame or more after the card opened: a story stilled before that would catch the loop
 * starting. Under reduced motion, the browser's or the page's (`<html data-motion="reduce">`), no loop starts, and there is
 * nothing to wait for.
 * @param canvasElement the story's canvas
 */
export async function cardAccentsStarted(canvasElement: HTMLElement) {
  if (browserPrefersReduced() || document.documentElement.dataset.motion === "reduce")
    return;
  await waitFor(() => {
    for (const accent of canvasElement.querySelectorAll("[data-editcard] [data-face-accent]"))
      expect(accent.getAnimations()).not.toHaveLength(0);
  });
}
