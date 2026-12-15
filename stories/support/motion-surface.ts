import type { Decorator } from "@storybook/vue3-vite";
import type { MotionParameters } from "../../tests/components/support/motion-surface";
import { defineComponent, h, resolveComponent } from "vue";
import { MotionSurface } from "../../tests/components/support/motion-surface";

export * from "../../tests/components/support/motion-surface";

/** Wraps a story in a surface: an engine, a clock on a fake source, and a particle layer. Opt-in, per story file. */
export const withMotionSurface: Decorator = (_story, context) => defineComponent({
  name: "WithMotionSurface",
  setup() {
    const params = (context.parameters.motion ?? {}) as MotionParameters;
    // `prepare()` in @storybook/vue3 registers the inner story as the component `story`. Resolve it here, in this
    // component's render, and never call `story()` in a render function: that would rebuild the decorator chain on
    // every render.
    return () => {
      const story = resolveComponent("story");
      return h(MotionSurface, { params }, () => h(story));
    };
  },
});
