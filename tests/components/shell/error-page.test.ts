import type { Mock } from "vitest";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import AppFooter from "../../../app/components/app-footer.vue";
import AppNav from "../../../app/components/app-nav.vue";
import ErrorState from "../../../app/components/error-state.vue";
import { parkPointer } from "../support/component-checks";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { isRunningLoop, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { OWNER, VERSION } from "../support/shell-fixtures";
import { HoldClock, innerOf, stillForThePicture, winniebertsIn } from "../support/winniebert-picture";
import { t } from "../support/words";

// The error page (#402), frames 16a (404) and 16b (500), for an Owner and for a visitor: the nav that fits the session,
// the error card and the footer, as `app/error.vue` lays them out. An error page has no current Winnie, so an Owner's
// nav is its no-winnies form. The 404 draws "4·4" with Winniebert as the zero; the 500 draws Winniebert, Sweating and without his headband. An error page does not read the Winnies store, so his Mood is fixed.

/** The path the 404 was asked for. Invented. */
const MISSING_PATH = "/shared/kitty-vs-the-wrld";
/** The ref of the 500, as the server makes one. */
const REF = "7F3A-91C2";

/** The spy of Try again, from the test's props. */
const onRetry = (args: unknown) => (args as { onRetry: Mock<(...args: unknown[]) => unknown> }).onRetry;

/**
 * The error page as `app/error.vue` draws it.
 *
 * @param signedIn whether an Owner is signed in
 * @param card the error card's props
 * @returns the page
 */
function errorPage(signedIn: boolean, card: Record<string, unknown>) {
  return h(HoldClock, null, () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: signedIn
            ? "no-winnies"
            : "signed-out",
          themePreference: "system",
          user: signedIn
            ? OWNER
            : null,
        }),
      ]),
      h("main", [
        h(ErrorState, { signedIn, ...card }),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
  ]));
}

/**
 * The checks every error page shares: one heading, the nav of the session, Report an issue in the card.
 *
 * @param canvasElement the part's container
 * @param heading the page's heading
 * @param signedIn whether an Owner is signed in
 * @returns the error card
 */
function checkPage(canvasElement: HTMLElement, heading: string, signedIn: boolean) {
  const canvas = within(canvasElement);
  expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(heading);
  const nav = canvas.getByRole("navigation", {
    name: t("nav.main"),
  });
  if (signedIn) {
    expect(within(nav).getByRole("button", {
      name: t("account.label", { name: OWNER.name }),
    })).toBeVisible();
    expect(within(nav).queryByRole("button", {
      name: t("nav.createWinnie"),
    })).toBeNull();
  }
  else {
    expect(within(nav).getByRole("button", {
      name: t("account.signIn"),
    })).toBeVisible();
  }
  const card = canvas.getByRole("region", { name: heading });
  const report = within(card).getByRole("link", {
    name: t("footer.reportIssue"),
  });
  expect(report).toHaveAttribute("target", "_blank");
  expect(card.textContent).not.toMatch(/beta/i);
  return card;
}

/** The page's entrance (the 404's wave at 380 ms, the 500's shake at 520 ms) has started, so a picture finds it ended. */
const entranceDone = () => new Promise(resolve => setTimeout(resolve, 700));

/**
 * The checks of the 404's zero: Winniebert, Ready and 150 wide, between two decorative "4"s that are not read aloud.
 *
 * @param card the error card
 * @param canvasElement the part's container
 */
async function checkNotFoundNumerals(card: HTMLElement, canvasElement: HTMLElement) {
  const [winniebert, ...others] = winniebertsIn(canvasElement);
  expect(others).toHaveLength(0);
  expect(winniebert).toHaveAttribute("data-mood", "ready");
  expect(winniebert).toHaveAttribute("aria-hidden", "true");
  expect(innerOf(winniebert!).offsetWidth).toBe(150);

  // One decorative row of three: "4", Winniebert, "4". The heading, not the row, names the card.
  const row = winniebert!.closest("[data-error-numerals]")!;
  expect(row).toHaveAttribute("aria-hidden", "true");
  expect(row.textContent?.replaceAll(/s/g, "")).toBe("44");
  expect(row.querySelectorAll("[data-numeral]")).toHaveLength(2);
  expect(card.contains(row)).toBe(true);

  // A05: the numerals bob on their own beat, and Winniebert breathes.
  await withMotion("full", async () => {
    await waitFor(() => {
      for (const numeral of row.querySelectorAll<HTMLElement>("[data-numeral]"))
        expect(numeral.parentElement!.getAnimations().filter(isRunningLoop)).toHaveLength(1);
      expect(winniebert!.getAnimations().filter(isRunningLoop)).toHaveLength(1);
    }, { timeout: 4000 });
  });
}

/**
 * The checks of the 500's mascot: Winniebert, Sweating, 170 wide and without his headband. The prototype gives the page
 * no beat wrapper, so he breathes and does not beat with the clock.
 *
 * @param canvasElement the part's container
 */
async function checkServerMascot(canvasElement: HTMLElement) {
  const [winniebert, ...others] = winniebertsIn(canvasElement);
  expect(others).toHaveLength(0);
  expect(winniebert).toHaveAttribute("data-mood", "sweating");
  expect(winniebert).toHaveAttribute("aria-hidden", "true");
  expect(winniebert!.querySelector("[data-winniebert-band]")).toBeNull();
  expect(innerOf(winniebert!).offsetWidth).toBe(170);
  expect(canvasElement.querySelector("[data-error-numerals]")).toBeNull();

  await withMotion("full", async () => {
    await waitFor(() => expect(winniebert!.getAnimations().filter(isRunningLoop)).toHaveLength(1), { timeout: 4000 });
    // The clock beats every second; two seconds on, the body has felt none of it.
    await new Promise(resolve => setTimeout(resolve, 2200));
    expect(innerOf(winniebert!).getAnimations()).toHaveLength(0);
  });
}

// Minimal (spec #653, #719; frames 26f and 26f-phone): no Winniebert. The 404's code, "404" in small muted letters, and
// the 500's error chip take his place above the heading; the words, the path and the actions are Kawaii's. The card is
// the kit's `empty` on a 20px card, with the heading at 24px.

/**
 * The checks of an error card in Minimal: Kawaii's drawings gone, the mark above the heading, the heading at 24px.
 * @param canvasElement the part's container
 * @param heading the page's heading
 * @param mark what stands above the heading: the code or the error chip's words
 * @returns the error card
 */
function checkMinimalCard(canvasElement: HTMLElement, heading: string, mark: string) {
  expectMinimal(canvasElement);
  expect(canvasElement.querySelector("[data-error-numerals]")).toBeNull();
  const card = within(canvasElement).getByRole("region", { name: heading });
  const title = within(card).getByRole("heading", { level: 1 });
  expect(getComputedStyle(title).fontSize).toBe("24px");
  expect(getComputedStyle(card).borderTopLeftRadius).toBe("20px");
  const marks = within(card).getAllByText(mark, { exact: true });
  expect(marks, "the mark shows once").toHaveLength(1);
  expect(marks[0]!.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING, "the mark stands above the heading").toBeTruthy();
  return card;
}

describe("Shell/Error page", {
  tags: ["frame:workspace"],
}, () => {
  it("not found, an Owner", async () => {
    const canvasElement = await mount(() => errorPage(true, { kind: "not-found", path: MISSING_PATH }), { motion: {} });
    const card = checkPage(canvasElement, t("errorPage.notFound.title"), true);
    expect(within(card).getByText(t("errorPage.notFound.line"))).toBeVisible();
    await checkNotFoundNumerals(card, canvasElement);
    expect(within(card).getByText(MISSING_PATH)).toBeVisible();
    expect(within(card).getByRole("link", {
      name: t("errorPage.notFound.goToMyWinnies"),
    })).toHaveAttribute("href", "/");
    expect(within(card).getByRole("link", {
      name: t("footer.reportIssue"),
    })).toHaveAttribute("href", "https://github.com/christried/winnies/issues/new/choose");

    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  it("not found, a Visitor", async () => {
    const canvasElement = await mount(() => errorPage(false, { kind: "not-found", path: MISSING_PATH }), { motion: {} });
    const card = checkPage(canvasElement, t("errorPage.notFound.title"), false);
    await checkNotFoundNumerals(card, canvasElement);
    expect(within(card).getByRole("link", {
      name: t("errorPage.notFound.winniesHome"),
    })).toHaveAttribute("href", "/");
    expect(within(card).queryByRole("link", {
      name: t("errorPage.notFound.goToMyWinnies"),
    })).toBeNull();

    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  it("server error, an Owner", async () => {
    const args = {
      onRetry: vi.fn(),
    };
    const canvasElement = await mount(() => errorPage(true, {
      kind: "server",
      path: "/",
      errorRef: REF,
      onRetry: onRetry(args),
    }), { motion: {} });
    const card = checkPage(canvasElement, t("errorPage.server.title"), true);
    expect(within(card).getByText(t("errorPage.server.line"))).toBeVisible();
    await checkServerMascot(canvasElement);
    expect(within(card).getByText(t("errorPage.server.label", { ref: REF }))).toBeVisible();

    const report = new URL(within(card).getByRole("link", {
      name: t("footer.reportIssue"),
    }).getAttribute("href")!);
    expect(report.searchParams.get("title")).toContain(REF);
    expect(report.searchParams.get("body")).toContain("Path: /");

    await userEvent.click(within(card).getByRole("button", {
      name: t("common.tryAgain"),
    }));
    expect(onRetry(args)).toHaveBeenCalledOnce();

    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  it("server error, a Visitor", async () => {
    const args = {
      onRetry: vi.fn(),
    };
    const canvasElement = await mount(() => errorPage(false, {
      kind: "server",
      path: "/changelog",
      errorRef: REF,
      onRetry: onRetry(args),
    }), { motion: {} });
    const card = checkPage(canvasElement, t("errorPage.server.title"), false);
    await checkServerMascot(canvasElement);
    expect(within(card).getByText(t("errorPage.server.label", { ref: REF }))).toBeVisible();

    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  // Deutsch (spec #483, #547): the same cards in the reader's language. The toolbar's language is German for these alone.

  it("not found owner, Deutsch", async () => {
    const canvasElement = await mount(() => errorPage(true, { kind: "not-found", path: MISSING_PATH }), {
      motion: {},
      globals: { locale: "de" },
    });
    const canvas = within(canvasElement);
    const heading = "Diese Seite hat sich verlaufen.";
    expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(heading);
    expect(canvas.getByRole("navigation", { name: "Hauptnavigation" })).toBeVisible();
    const card = canvas.getByRole("region", { name: heading });
    expect(within(card).getByText("Unter dieser Adresse gibt es nichts. Vielleicht steckt ein Tippfehler im Link.")).toBeVisible();
    expect(within(card).getByText(MISSING_PATH)).toBeVisible();
    expect(within(card).getByRole("link", { name: "Zu Meine Winnies" })).toHaveAttribute("href", "/");
    expect(within(card).getByRole("link", { name: "Problem melden" })).toHaveAttribute("target", "_blank");
    expect(card.textContent).not.toMatch(/wandered|Go to|Report an issue/);

    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  it("not found visitor, Deutsch", async () => {
    const canvasElement = await mount(() => errorPage(false, { kind: "not-found", path: MISSING_PATH }), {
      motion: {},
      globals: { locale: "de" },
    });
    const card = within(canvasElement).getByRole("region", { name: "Diese Seite hat sich verlaufen." });
    expect(within(card).getByRole("link", { name: "winnies-Startseite" })).toHaveAttribute("href", "/");
    expect(within(card).queryByRole("link", { name: "Zu Meine Winnies" })).toBeNull();

    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  it("server error visitor, Deutsch", async () => {
    const args = {
      onRetry: vi.fn(),
    };
    const canvasElement = await mount(() => errorPage(false, {
      kind: "server",
      path: "/changelog",
      errorRef: REF,
      onRetry: onRetry(args),
    }), {
      motion: {},
      globals: { locale: "de" },
    });
    const heading = "Bei uns ist etwas kaputtgegangen.";
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(heading);
    const card = canvas.getByRole("region", { name: heading });
    expect(within(card).getByText("Deine Winnies und Timer sind sicher. Versuch’s nochmal, und wenn es nicht aufhört, sag uns Bescheid.")).toBeVisible();
    expect(within(card).getByText(`Fehler 500 - Ref ${REF}`)).toBeVisible();

    // The report is the maintainer's to read: its title and body stay English, with the same ref.
    const report = new URL(within(card).getByRole("link", { name: "Problem melden" }).getAttribute("href")!);
    expect(report.searchParams.get("title")).toContain(`Error 500 - ref ${REF}`);

    await userEvent.click(within(card).getByRole("button", { name: "Nochmal versuchen" }));
    expect(onRetry(args)).toHaveBeenCalledOnce();

    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  it("client error trying again, Deutsch", async () => {
    const args = {
      onRetry: vi.fn(),
    };
    const canvasElement = await mount(() => errorPage(true, {
      kind: "server",
      path: "/",
      retrying: true,
      onRetry: onRetry(args),
    }), {
      motion: {},
      globals: { locale: "de" },
    });
    const card = within(canvasElement).getByRole("region", { name: "Bei uns ist etwas kaputtgegangen." });
    expect(within(card).getByText("Fehler 500", { exact: true })).toBeVisible();
    expect(within(card).getByRole("button", { name: "Neuer Versuch…" })).toBeVisible();

    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  it("client error", async () => {
    const args = {
      onRetry: vi.fn(),
    };
    const canvasElement = await mount(() => errorPage(true, {
      kind: "server",
      path: "/",
      onRetry: onRetry(args),
    }), { motion: {} });
    // An error the browser met on its own has no ref.
    const card = checkPage(canvasElement, t("errorPage.server.title"), true);
    expect(within(card).getByText(t("errorPage.server.labelWithoutRef"), { exact: true })).toBeVisible();
    expect(card.textContent).not.toContain("ref");

    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  it("trying again", async () => {
    const args = {
      onRetry: vi.fn(),
    };
    const canvasElement = await mount(() => errorPage(true, {
      kind: "server",
      path: "/",
      retrying: true,
      onRetry: onRetry(args),
    }), { motion: {} });
    const card = checkPage(canvasElement, t("errorPage.server.title"), true);
    expect(within(card).getByRole("button", {
      name: t("errorPage.server.tryingAgain"),
    })).toBeVisible();

    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  it("not found, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const canvasElement = await mount(() => errorPage(true, { kind: "not-found", path: MISSING_PATH }), { motion: {}, globals: MINIMAL_GLOBALS });
    checkPage(canvasElement, t("errorPage.notFound.title"), true);
    const card = checkMinimalCard(canvasElement, t("errorPage.notFound.title"), "404");
    expect(within(card).getByText("404")).toHaveAttribute("aria-hidden", "true");
    expect(within(card).getByText(MISSING_PATH)).toBeVisible();
    expect(within(card).getByRole("link", {
      name: t("errorPage.notFound.goToMyWinnies"),
    })).toBeVisible();
    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  it("not found phone, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const canvasElement = await mount(() => errorPage(false, { kind: "not-found", path: MISSING_PATH }), { motion: {}, globals: MINIMAL_GLOBALS, viewport: "phone" });
    expectPhoneWidth();
    checkPage(canvasElement, t("errorPage.notFound.title"), false);
    checkMinimalCard(canvasElement, t("errorPage.notFound.title"), "404");
    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  it("server error, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      onRetry: vi.fn(),
    };
    const canvasElement = await mount(() => errorPage(true, {
      kind: "server",
      path: "/",
      errorRef: REF,
      onRetry: onRetry(args),
    }), { motion: {}, globals: MINIMAL_GLOBALS });
    checkPage(canvasElement, t("errorPage.server.title"), true);
    const card = checkMinimalCard(canvasElement, t("errorPage.server.title"), t("errorPage.server.label", { ref: REF }));
    await userEvent.click(within(card).getByRole("button", {
      name: t("common.tryAgain"),
    }));
    expect(onRetry(args)).toHaveBeenCalledOnce();
    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });

  it("server error phone, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      onRetry: vi.fn(),
    };
    const canvasElement = await mount(() => errorPage(false, {
      kind: "server",
      path: "/changelog",
      errorRef: REF,
      onRetry: onRetry(args),
    }), { motion: {}, globals: MINIMAL_GLOBALS, viewport: "phone" });
    expectPhoneWidth();
    checkPage(canvasElement, t("errorPage.server.title"), false);
    checkMinimalCard(canvasElement, t("errorPage.server.title"), t("errorPage.server.label", { ref: REF }));
    await parkPointer();
    await entranceDone();
    await stillForThePicture(canvasElement);
  });
});
