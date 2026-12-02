import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import AppNav from "../../app/components/app-nav.vue";
import ErrorState from "../../app/components/error-state.vue";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { OWNER, VERSION } from "../support/shell-fixtures";

// The error page (#402), frames 16a (404) and 16b (500), for an Owner and for a visitor: the nav that fits the session,
// the error card and the footer, as `app/error.vue` lays them out. An error page has no current Winnie, so an Owner's
// nav is its no-winnies form. Winniebert and the 404's "4·4" are left out until R3b (docs/design-deviations.md).

/** The path the 404 was asked for. Invented. */
const MISSING_PATH = "/shared/kitty-vs-the-wrld";
/** The ref of the 500, as the server makes one. */
const REF = "7F3A-91C2";

const meta = {
  title: "Shell/Error page",
  decorators: [withMotionSurface],
  args: {
    onRetry: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** The spy of Try again, from the story's args. */
const onRetry = (args: unknown) => (args as { onRetry: ReturnType<typeof fn> }).onRetry;

/**
 * The error page as `app/error.vue` draws it.
 *
 * @param signedIn whether an Owner is signed in
 * @param card the error card's props
 * @returns the page
 */
function errorPage(signedIn: boolean, card: Record<string, unknown>) {
  return h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: signedIn
            ? "no-winnies"
            : "signed-out",
          version: VERSION,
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
  ]);
}

/**
 * The checks every error page shares: one heading, the nav of the session, Report an issue in the card.
 *
 * @param canvasElement the story's canvas
 * @param heading the page's heading
 * @param signedIn whether an Owner is signed in
 * @returns the error card
 */
function checkPage(canvasElement: HTMLElement, heading: string, signedIn: boolean) {
  const canvas = within(canvasElement);
  expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(heading);
  const nav = canvas.getByRole("navigation", { name: "Main" });
  if (signedIn) {
    expect(within(nav).getByRole("button", { name: `Account, ${OWNER.name}` })).toBeVisible();
    expect(within(nav).queryByRole("button", { name: "Create Winnie" })).toBeNull();
  }
  else {
    expect(within(nav).getByRole("button", { name: "Sign in with Discord" })).toBeVisible();
  }
  const card = canvas.getByRole("region", { name: heading });
  const report = within(card).getByRole("link", { name: "Report an issue" });
  expect(report).toHaveAttribute("target", "_blank");
  expect(card.textContent).not.toMatch(/beta/i);
  return card;
}

export const NotFoundOwner: Story = {
  render: () => () => errorPage(true, { kind: "not-found", path: MISSING_PATH }),
  async play({ canvasElement }) {
    const card = checkPage(canvasElement, "This page wandered off.", true);
    expect(within(card).getByText("There’s nothing at this address. The link might have a typo.")).toBeVisible();
    expect(within(card).getByText(MISSING_PATH)).toBeVisible();
    expect(within(card).getByRole("link", { name: "Go to your Workspace" })).toHaveAttribute("href", "/");
    expect(within(card).getByRole("link", { name: "Report an issue" })).toHaveAttribute("href", "https://github.com/christried/winnies/issues/new/choose");

    await parkPointer();
    await finish(canvasElement);
  },
};

export const NotFoundVisitor: Story = {
  render: () => () => errorPage(false, { kind: "not-found", path: MISSING_PATH }),
  async play({ canvasElement }) {
    const card = checkPage(canvasElement, "This page wandered off.", false);
    expect(within(card).getByRole("link", { name: "winnies home" })).toHaveAttribute("href", "/");
    expect(within(card).queryByRole("link", { name: "Go to your Workspace" })).toBeNull();

    await parkPointer();
    await finish(canvasElement);
  },
};

export const ServerErrorOwner: Story = {
  render: args => () => errorPage(true, {
    kind: "server",
    path: "/",
    errorRef: REF,
    onRetry: onRetry(args),
  }),
  async play({ args, canvasElement }) {
    const card = checkPage(canvasElement, "Something broke on our side.", true);
    expect(within(card).getByText("Your Winnies and timers are safe. Give it another try, and if it keeps happening, tell us.")).toBeVisible();
    expect(within(card).getByText(`Error 500 · ref ${REF}`)).toBeVisible();

    const report = new URL(within(card).getByRole("link", { name: "Report an issue" }).getAttribute("href")!);
    expect(report.searchParams.get("title")).toContain(REF);
    expect(report.searchParams.get("body")).toContain("Path: /");

    await userEvent.click(within(card).getByRole("button", { name: "Try again" }));
    expect(onRetry(args)).toHaveBeenCalledOnce();

    await parkPointer();
    await finish(canvasElement);
  },
};

export const ServerErrorVisitor: Story = {
  render: args => () => errorPage(false, {
    kind: "server",
    path: "/changelog",
    errorRef: REF,
    onRetry: onRetry(args),
  }),
  async play({ canvasElement }) {
    const card = checkPage(canvasElement, "Something broke on our side.", false);
    expect(within(card).getByText(`Error 500 · ref ${REF}`)).toBeVisible();

    await parkPointer();
    await finish(canvasElement);
  },
};

export const ClientError: Story = {
  render: args => () => errorPage(true, {
    kind: "server",
    path: "/",
    onRetry: onRetry(args),
  }),
  async play({ canvasElement }) {
    // An error the browser met on its own has no ref.
    const card = checkPage(canvasElement, "Something broke on our side.", true);
    expect(within(card).getByText("Error 500", { exact: true })).toBeVisible();
    expect(card.textContent).not.toContain("ref");

    await parkPointer();
    await finish(canvasElement);
  },
};

export const TryingAgain: Story = {
  render: args => () => errorPage(true, {
    kind: "server",
    path: "/",
    retrying: true,
    onRetry: onRetry(args),
  }),
  async play({ canvasElement }) {
    const card = checkPage(canvasElement, "Something broke on our side.", true);
    expect(within(card).getByRole("button", { name: "Trying again…" })).toBeVisible();

    await parkPointer();
    await finish(canvasElement);
  },
};
