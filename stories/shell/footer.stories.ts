import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, within } from "storybook/test";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import { finish, parkPointer } from "../support/component-checks";
import { VERSION } from "../support/shell-fixtures";

// The footer (#394, 03-components.md `site-footer`, the prototype's footer): Imprint, Privacy Policy, Changelog and
// GitHub, and the version. The layouts hand it the version; the data is the shell's fixtures.

const meta = {
  title: "Shell/Footer",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  // The footer is the page's `contentinfo` landmark only outside every other landmark, as it is in the layouts: the story's
  // heading sits in a landmark of its own beside it.
  render: () => () => h("div", { style: "box-sizing:border-box;width:100%;padding-top:24px" }, [
    h("main", { "aria-label": "Footer" }, [
      h("h1", { class: "sr-only" }, "Footer"),
    ]),
    h(AppFooter, { version: VERSION }),
  ]),
  async play({ canvasElement }) {
    const footer = within(canvasElement).getByRole("contentinfo");
    const link = (name: string) => within(footer).getByRole("link", { name });

    // Every link goes to a page that exists, so none is left out (docs/design-deviations.md has no entry).
    expect(within(footer).getAllByRole("link").map(a => a.textContent?.trim())).toEqual([
      "Imprint",
      "Privacy Policy",
      "Changelog",
      "GitHub",
    ]);
    expect(link("Imprint")).toHaveAttribute("href", "https://christried.me/imprint.html");
    expect(link("Privacy Policy")).toHaveAttribute("href", "https://christried.me/privacy-winnies.html");
    expect(link("Changelog")).toHaveAttribute("href", "/changelog");
    expect(link("Changelog")).not.toHaveAttribute("target");
    expect(link("GitHub")).toHaveAttribute("href", "https://github.com/christried/winnies");
    expect(link("GitHub")).toHaveAttribute("target", "_blank");

    expect(within(footer).getByText(`winnies v${VERSION}`)).toBeVisible();
    expect(footer.textContent).not.toMatch(/beta/i);

    await parkPointer();
    await finish(canvasElement);
  },
};
