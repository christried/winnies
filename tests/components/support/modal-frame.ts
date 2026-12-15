import type { Component, VNode } from "vue";
import type { MaterialIconName } from "../../../app/utils/material-icons";
import { h } from "vue";
import UiButton from "../../../app/components/ui/button.vue";
import { pageWithoutCaret } from "./ui-kit";

// The frame of a dialog's stories (Create Winnie, the Winnie settings, the Discord notifications): the page with the
// button that opens the dialog, as the nav's or the menu's entry does, over a harness of the story's own that draws the
// dialog. The harness exposes `ModalApi`.

/** What a story's dialog harness hands out. */
export interface ModalApi {
  open: () => void;
  close: () => void;
}

/** The page's button that opens the dialog. */
export interface ModalTrigger {
  /** Its words, in the story's language: read when the page renders, once the story's language is set. */
  label: () => string;
  icon: MaterialIconName;
  /** The kit's variant; the secondary button without one. */
  variant?: "pinned";
}

/**
 * A full-screen frame: the page with the button that opens the harness's dialog.
 * @param title the page's heading
 * @param trigger the page's button
 * @param harness the component that draws the dialog and exposes `ModalApi`
 * @returns the render function
 */
export function modalFrame(title: string, trigger: ModalTrigger, harness: Component): () => () => VNode {
  let current: ModalApi | null = null;
  return () => () => pageWithoutCaret(
    title,
    h(UiButton, {
      variant: trigger.variant,
      icon: trigger.icon,
      onClick: () => current?.open(),
    }, trigger.label),
    h(harness, {
      ref: (instance: unknown) => {
        current = instance as ModalApi | null;
      },
    }),
  );
}
