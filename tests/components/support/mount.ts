// The component seam (ADR 0015): `mount` puts a part of the app into the page as the app would show it in the test's
// variant, and checks it with axe when the test ends.
import type { VueWrapper } from "@vue/test-utils";
import type { Component } from "vue";
import type { A11yParameters } from "./axe";
import type { MotionParameters } from "./motion-surface";
import type { Variant } from "./variants";
import { config, mount as mountPart } from "@vue/test-utils";
import { inject, onTestFinished, TestRunner } from "vitest";
import { page } from "vitest/browser";
import { h, ref } from "vue";
import { LOOK_IN_FORCE } from "../../../app/utils/look-in-force";
import { NuxtLinkStub } from "../nuxt/nuxt-link";
import { expectNoAxeViolations } from "./axe";
import { attributesApplied } from "./html";
import { i18n } from "./i18n";
import { MotionSurface } from "./motion-surface";
import { frameOf } from "./variants";

/** A test's globals: the variant's theme, Dialect, motion, language and Look, which a test may pin. */
export type Globals = Variant["globals"];

/** The sizes a part is mounted at: the desktop the app is designed at, the phone (spec #165) and the Overlay's browser source (#184). */
export const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
  source: { width: 1920, height: 1080 },
} as const;

/** How a part is mounted. */
export interface MountOptions {
  /** The part's props. */
  props?: Record<string, unknown>;
  /**
   * What the test pins of the variant's globals: `{ locale: "de" }` mounts the part in German in every variant it runs
   * in. A frame's Dialect needs no pin: its tag pins it (`frameTag`).
   */
  globals?: Partial<Globals>;
  /** Mounts the part under a motion surface with these parameters: its clock, its rate and what it starts with. */
  motion?: MotionParameters;
  /** The viewport: one of `VIEWPORTS`, `desktop` by default, or a size of the test's own. */
  viewport?: keyof typeof VIEWPORTS | { width: number; height: number };
  /**
   * What the test changes of axe's check. axe runs once, on the whole page, when the test ends: with the change of the
   * test's latest mount that gives one.
   */
  a11y?: A11yParameters;
}

/** The Look in force, which every part reads through `useLook()`, as a page's components do in the app. */
const look = ref<Globals["look"]>("kawaii");

// A part renders without the Nuxt app, so a name nothing stands in for (NuxtLink aside, a module's component or
// directive) is not resolved, and Vue only warns. That would mount a part with a hole in it and pass, so those two
// warnings throw; every other warning goes to the console.
const UNRESOLVED = /^Failed to resolve (?:component|directive): /;

// Once for every mount of the run.
config.global.plugins = [i18n];
config.global.components = { NuxtLink: NuxtLinkStub };
config.global.provide = { [LOOK_IN_FORCE as symbol]: look };
// Test Utils stubs transitions by default; a part animates in the test as it does in the app.
config.global.stubs = { "transition": false, "transition-group": false };
config.global.config.warnHandler = (message, _instance, trace) => {
  if (UNRESOLVED.test(message))
    throw new Error(`${message}\nA part mounts without the Nuxt app: a component in it can use only what tests/components/nuxt/ resolves. Add a stub there, or take a prop instead of the Nuxt component.`);
  console.warn(`[Vue warn]: ${message}${trace}`);
};

/** The parts mounted in the running test, unmounted when it ends. */
const mounted: VueWrapper[] = [];

/** What the running test changes of axe's check: the latest mount's change. */
let a11yOfTest: A11yParameters | undefined;

/**
 * The variant the test runs in: the project's (`vitest.components.config.ts`).
 * @returns the variant
 */
export function variant(): Variant {
  return inject("variant");
}

/**
 * The globals a part of the running test is mounted with: the variant's, then the Dialect of the test's frame tag, then
 * what the test pins.
 * @param pinned what the test pins
 * @returns the globals
 */
function globalsOf(pinned: Partial<Globals> = {}): Globals {
  const frame = frameOf(TestRunner.getCurrentTest()?.tags ?? []);
  return {
    ...variant().globals,
    ...frame && { dialect: frame },
    ...pinned,
  };
}

/**
 * Sets the attributes the app sets, on the same elements: `data-theme`, `data-motion`, `data-look` and `lang` on <html>,
 * `data-dialect` on <body>, and tells vue-i18n the language, as the Preference tells the i18n module in the app. The
 * Workspace carries no dialect attribute, full motion no motion attribute and Kawaii no Look attribute, so those three
 * are removed, not set to a value. The real attribute is used, not `prefers-reduced-motion` emulation (one variant
 * emulates the preference: browser-prefers-reduced).
 * @param globals the globals to show
 */
function applyGlobals(globals: Globals) {
  const root = document.documentElement;
  // A short part would end the body, and with it the dialect backdrop (blobs, dots), partway down the page.
  document.body.style.minHeight = "100vh";
  root.dataset.theme = globals.theme;
  if (globals.motion === "reduce")
    root.dataset.motion = "reduce";
  else
    delete root.dataset.motion;
  look.value = globals.look;
  if (globals.look === "minimal")
    root.dataset.look = "minimal";
  else
    delete root.dataset.look;
  if (globals.dialect === "workspace")
    delete document.body.dataset.dialect;
  else
    document.body.dataset.dialect = globals.dialect;
  i18n.global.locale.value = globals.locale;
  root.lang = globals.locale;
  attributesApplied.value++;
}

/**
 * What Test Utils mounts for a part: the part with its props, or, with `motion`, a motion surface around it.
 * @param part the part
 * @param options how the part is mounted
 * @returns the component and its props
 */
function mountable(part: Component, options: MountOptions): { component: Component; props?: Record<string, unknown> } {
  if (!options.motion)
    return { component: part, props: options.props };
  const params = options.motion;
  return {
    component: () => h(MotionSurface, { params }, () => h(part, options.props)),
  };
}

/**
 * Mounts a part of the app in the page, in the variant's globals and the test's pins, and runs axe on the page when the
 * test has passed, before the part is unmounted.
 *
 * @param part the component, or a render function
 * @param options how the part is mounted
 * @returns the part's container, which tests call `canvasElement`: the element the part is mounted in, the part's root
 * its first child
 */
export async function mount(part: Component, options: MountOptions = {}): Promise<HTMLElement> {
  applyGlobals(globalsOf(options.globals));
  const viewport = options.viewport ?? "desktop";
  const { width, height } = typeof viewport === "string"
    ? VIEWPORTS[viewport]
    : viewport;
  await page.viewport(width, height);
  const { component, props } = mountable(part, options);
  const wrapper = mountPart(component, { props, attachTo: document.body });
  if (mounted.length === 0) {
    a11yOfTest = undefined;
    onTestFinished(async ({ task }) => {
      try {
        if (task.result?.state !== "fail")
          await expectNoAxeViolations(a11yOfTest);
      }
      finally {
        mounted.splice(0).forEach(each => each.unmount());
      }
    });
  }
  a11yOfTest = options.a11y ?? a11yOfTest;
  mounted.push(wrapper);
  return wrapper.element.parentElement!;
}
