import type { RunOptions, Spec } from "axe-core";
import axe from "axe-core";
import { expect } from "vitest";

/**
 * What a test changes of axe's check, in the shape of Storybook's `parameters.a11y` that it replaces: `config` goes to
 * `axe.configure` (a rule given a `selector`, as Frame 17e keeps its desaturated list out of the contrast check), and
 * `options` to `axe.run`.
 */
export interface A11yParameters {
  config?: Spec;
  options?: RunOptions;
}

// The rules Storybook's a11y addon ran the stories with (`@storybook/addon-a11y`, its `a11yRunner`): `region` off, since a
// part mounted alone has no landmarks around it; and the preview's own option, axe's experimental check that a control's
// accessible name starts with the words it shows (#549): a German name can drift from its visible text, as the
// wordmark's "winnies, zur Startseite" must start with "winnies".
const OFF_FOR_A_PART: NonNullable<Spec["rules"]> = [
  { id: "region", enabled: false },
];
const OPTIONS: RunOptions = {
  rules: {
    "label-content-name-mismatch": { enabled: true },
  },
};

/**
 * Runs axe on the whole document, as Storybook's a11y addon did after each story, and fails on any violation.
 *
 * @param parameters what the test changes of the check, nothing by default
 * @returns when axe has run and found nothing
 */
export async function expectNoAxeViolations(parameters: A11yParameters = {}): Promise<void> {
  axe.reset();
  axe.configure({
    ...parameters.config,
    rules: [
      ...OFF_FOR_A_PART,
      ...parameters.config?.rules ?? [],
    ],
  });
  const { violations } = await axe.run(document.body, {
    ...OPTIONS,
    ...parameters.options,
    rules: {
      ...OPTIONS.rules,
      ...parameters.options?.rules,
    },
  });
  expect(violations.map(violation => ({
    id: violation.id,
    help: violation.help,
    nodes: violation.nodes.map(node => `${node.target.join(" ")}: ${node.failureSummary ?? ""}`),
  })), "axe found violations").toEqual([]);
}
