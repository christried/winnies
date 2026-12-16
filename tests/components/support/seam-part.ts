import type { VNodeChild } from "vue";
import { defineComponent } from "vue";

/**
 * A part made for a seam test (`tests/components/seam/`): what the component run does with a part, shown on the
 * smallest part that shows it.
 * @param render what the part renders
 * @returns the part
 */
export function seamPart(render: () => VNodeChild) {
  return defineComponent({
    name: "SeamPart",
    setup: () => render,
  });
}
