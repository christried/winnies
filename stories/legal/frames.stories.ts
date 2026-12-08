import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { VNode } from "vue";
import { expect, fn, within } from "storybook/test";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import ChangelogNav from "../../app/components/changelog/changelog-nav.vue";
import ProseA from "../../app/components/content/prose-a.vue";
import ProseH1 from "../../app/components/content/prose-h1.vue";
import ProseH2 from "../../app/components/content/prose-h2.vue";
import ProseP from "../../app/components/content/prose-p.vue";
import ProseStrong from "../../app/components/content/prose-strong.vue";
import LegalView from "../../app/components/legal/legal-view.vue";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { VERSION } from "../support/shell-fixtures";
import { t } from "../support/words";

// The legal pages' frame (#534, spec #518): the Imprint and the Privacy Policy as `layouts/showcase.vue` and
// `components/legal/legal-page.vue` lay them out, the Changelog's header, the German text in one card, then the footer.
// The hand-off has no such frame (docs/design-deviations.md). The text here is made up, drawn with the app's prose
// components as the content renderer draws the markdown; the real files are the e2e test's.

const meta = {
  title: "Legal/Frames",
  tags: ["frame:showcase"],
  globals: { dialect: "showcase" },
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
  args: {
    onSignIn: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const p = (...children: (string | VNode)[]) => h(ProseP, null, () => children);
const h1 = (text: string) => h(ProseH1, null, () => text);
const h2 = (text: string) => h(ProseH2, null, () => text);
const strong = (text: string) => h(ProseStrong, null, () => text);

/** A made-up text in the shape of the real ones: an h1, sections with h2s, a line-broken address and a mail link. */
function legalText() {
  return [
    h1("Datenschutz\u00ADerklärung"),
    p("Diese Datenschutzerklärung gilt für die Web-Anwendung ", strong("Winnies"), "."),
    h2("1. Verantwortlicher"),
    p("Erika Musterfrau", h("br"), "Musterstraße 1", h("br"), "12345 Musterstadt"),
    h2("2. Kontakt"),
    p(strong("E-Mail:"), " ", h(ProseA, { href: "mailto:erika@example.com" }, () => "erika@example.com")),
    h2("3. Verbraucherstreitbeilegung"),
    p("Zur Teilnahme an einem Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle sind wir nicht verpflichtet und nicht bereit."),
  ];
}

/**
 * A legal page.
 * @param options what the frame shows
 * @param options.owner an Owner is signed in
 * @returns the render function
 */
function legalFrame({ owner = false } = {}) {
  return (args: unknown) => () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col px-10 pt-6" }, [
    h("div", { class: "flex flex-col" }, [
      h("header", null, h(ChangelogNav, {
        owner,
        themePreference: "system",
        systemTheme: "light",
        onSignIn: (args as { onSignIn: () => void }).onSignIn,
      })),
      h(LegalView, { lang: "de" }, legalText),
    ]),
    h(AppFooter, { version: VERSION }),
  ]);
}

export const SignedOut: Story = {
  name: "Signed out",
  render: legalFrame(),
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);

    await step("the Changelog's header: the wordmark to /, the theme control and Sign in", () => {
      const nav = within(canvas.getByRole("navigation", {
        name: t("nav.main"),
      }));
      expect(nav.getByRole("link", { name: /^winnies/ })).toHaveAttribute("href", "/");
      expect(nav.getByRole("button", {
        name: t("account.signIn"),
      })).toBeVisible();
    });

    await step("the text: one article in the main landmark, marked German, with its own h1 and sections", () => {
      const article = within(canvas.getByRole("main")).getByRole("article");
      expect(article).toHaveAttribute("lang", "de");
      const title = within(article).getByRole("heading", { level: 1, name: "Datenschutz\u00ADerklärung" });
      expect(title).toBeVisible();
      // One line: the title's box is no taller than a line of its own size.
      expect(title.getBoundingClientRect().height).toBeLessThan(Number.parseFloat(getComputedStyle(title).fontSize) * 1.3);
      expect(within(article).getAllByRole("heading", { level: 2 }).map(heading => heading.textContent?.trim())).toEqual([
        "1. Verantwortlicher",
        "2. Kontakt",
        "3. Verbraucherstreitbeilegung",
      ]);
      expect(within(article).getByRole("link", { name: "erika@example.com" })).not.toHaveAttribute("target");
    });

    await step("the footer: the Imprint and the Privacy Policy are Winnies' own pages", () => {
      const footer = within(canvas.getByRole("contentinfo"));
      expect(footer.getByRole("link", {
        name: t("footer.imprint"),
      })).toHaveAttribute("href", "/imprint");
      expect(footer.getByRole("link", {
        name: t("footer.privacy"),
      })).toHaveAttribute("href", "/privacy");
    });

    await parkPointer();
    await finish(canvasElement);
  },
};

export const SignedIn: Story = {
  name: "Signed in",
  render: legalFrame({ owner: true }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const nav = within(canvas.getByRole("navigation", {
      name: t("nav.main"),
    }));
    expect(nav.queryByRole("button", {
      name: t("account.signIn"),
    })).toBeNull();
    expect(within(canvas.getByRole("main")).getByRole("article")).toHaveAttribute("lang", "de");

    await parkPointer();
    await finish(canvasElement);
  },
};
