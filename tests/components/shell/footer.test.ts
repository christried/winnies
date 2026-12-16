import { within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import AppFooter from "../../../app/components/app-footer.vue";
import { finish, parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { VERSION } from "../support/shell-fixtures";

// The footer (#394, 03-components.md `site-footer`, the prototype's footer): Home (#533), Imprint, Privacy Policy, Changelog and
// Report an issue (#497, in place of GitHub), and the version. The layouts hand it the version; the data is the shell's fixtures.

describe("Shell/Footer", () => {
  it("default", async () => {
    const canvasElement = await mount(() => h("div", { style: "box-sizing:border-box;width:100%;padding-top:24px" }, [
      h("main", { "aria-label": "Footer" }, [
        h("h1", { class: "sr-only" }, "Footer"),
      ]),
      h(AppFooter, { version: VERSION }),
    ]));
    const footer = within(canvasElement).getByRole("contentinfo");
    const link = (name: string) => within(footer).getByRole("link", { name });

    // Report an issue left the nav for the footer, and the GitHub link went (#497, docs/design-deviations.md).
    expect(within(footer).getAllByRole("link").map(a => a.textContent?.trim())).toEqual([
      "Home",
      "Imprint",
      "Privacy Policy",
      "Changelog",
      "Report an issue",
    ]);
    // Home is first and leads to the Landing (#533): `/` here, where nobody is signed in.
    expect(link("Home")).toHaveAttribute("href", "/");
    expect(link("Home")).not.toHaveAttribute("target");
    // Winnies' own pages (#534), in the same tab.
    expect(link("Imprint")).toHaveAttribute("href", "/imprint");
    expect(link("Imprint")).not.toHaveAttribute("target");
    expect(link("Privacy Policy")).toHaveAttribute("href", "/privacy");
    expect(link("Privacy Policy")).not.toHaveAttribute("target");
    expect(link("Changelog")).toHaveAttribute("href", "/changelog");
    expect(link("Changelog")).not.toHaveAttribute("target");
    expect(link("Report an issue")).toHaveAttribute("href", "https://github.com/christried/winnies/issues/new/choose");
    expect(link("Report an issue")).toHaveAttribute("target", "_blank");
    // A plain link like the others: no icon.
    expect(link("Report an issue").querySelector("svg")).toBeNull();

    expect(within(footer).getByText(`winnies v${VERSION}`)).toBeVisible();
    expect(footer.textContent).not.toMatch(/beta/i);

    await parkPointer();
    await finish(canvasElement);
  });
});
