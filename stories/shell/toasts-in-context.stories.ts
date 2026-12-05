import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { ToastAction } from "../../app/utils/toast-action";
import type { ToastKind } from "../../app/utils/toast-timer";
import { expect, fn, within } from "storybook/test";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import AppNav from "../../app/components/app-nav.vue";
import OfflineBanner from "../../app/components/offline-banner.vue";
import UiToastStack from "../../app/components/ui/toast-stack.vue";
import { finish, parkPointer } from "../support/component-checks";
import { headingCss } from "../support/html";
import { withMotionSurface } from "../support/motion-surface";
import { CURRENT_WINNIE, OWNER, SHARE_URL, VERSION, WINNIES } from "../support/shell-fixtures";
import { t } from "../support/words";

// Frame 11, toasts in context (#404): the Workspace offline, its banner under the nav, and a success, an info and a sticky
// error toast in the stack together. The texts are the product's (06-copy's toast examples); where the handoff's frame
// differs, the spec wins (exploration § 4, item 11): no second lines, and the error's action reads "Try again". The
// Workspace's body is a stand-in panel with the current Winnie's name: the Winnie card reads the store.

// What the stack's `toasts` prop holds (`Toast` of `useToast`, which a story cannot import: it needs the Nuxt globals).
interface Toast {
  id: string;
  message: string;
  kind: ToastKind;
  ttl?: number | null;
  action?: ToastAction;
}

// The handoff's sample success and info lines, as the frame draws them; the error is the app's own message, in the
// story's language, read when the story renders (`support/words.ts`).
const SUCCESS = "Speedrun marked Won. 3 / 8 done.";
const INFO = "Your Overlay updates live. No need to refresh OBS.";
const error = () => t("errors.offline");

const tryAgain = fn();

/**
 * The three toasts, held still for the picture: the success and the info would time out in the app, the error is sticky
 * there too.
 * @returns the toasts, oldest first
 */
function toasts(): Toast[] {
  return [
    {
      id: "success",
      kind: "success",
      message: SUCCESS,
      ttl: null,
    },
    {
      id: "info",
      kind: "info",
      message: INFO,
      ttl: null,
    },
    {
      id: "error",
      kind: "error",
      message: error(),
      ttl: null,
      action: {
        label: t("common.tryAgain"),
        run: tryAgain,
      },
    },
  ];
}

const meta = {
  title: "Shell/Toasts in context",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The Workspace as the layout and `app/pages/index.vue` put it together: the nav, the offline banner, the body and the
 * footer in the page's column, and the toast stack over it.
 * @returns the render function
 */
function frame() {
  return () => () => h("div", { style: "box-sizing:border-box;width:100%;min-height:100vh;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "owner",
          themePreference: "system",
          user: OWNER,
          winnies: WINNIES,
          currentWinnie: CURRENT_WINNIE,
          shareUrl: SHARE_URL,
        }),
      ]),
      h(OfflineBanner, { lastSaved: "0:42" }),
      h("main", {
        style: "display:flex;align-items:center;padding:24px 28px;min-height:320px;"
          + "background:var(--color-surface);border-radius:var(--radius-xl)",
      }, [
        h("h1", { style: `${headingCss};font-size:var(--text-4xl);padding:0` }, CURRENT_WINNIE.name),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
    h(UiToastStack, {
      toasts: toasts(),
    }),
  ]);
}

export const Default: Story = {
  name: "11 Toasts in context",
  render: frame(),
  async play({ canvasElement }) {
    const page = within(canvasElement);
    expect(page.getByRole("navigation", {
      name: t("nav.main"),
    })).toBeVisible();
    const banner = canvasElement.querySelector<HTMLElement>("[data-offline-banner]")!;
    expect(within(banner).getByText(t("workspace.offline.banner"))).toBeVisible();
    expect(within(banner).getByText(t("workspace.offline.lastSaved", { time: "0:42" }))).toBeVisible();

    // The three toasts, oldest first, each with its one line only.
    const stack = page.getByRole("region", {
      name: t("common.notifications"),
    });
    expect(within(stack).getByText(SUCCESS)).toBeVisible();
    expect(within(stack).getByText(INFO)).toBeVisible();
    expect(within(stack).getByText(error())).toBeVisible();
    expect(within(stack).getByRole("alert")).toHaveTextContent(error());
    expect(stack.textContent).not.toMatch(/keep trying|Stays until|Retry/);

    // The error's one action.
    const action = within(stack).getByRole("button", {
      name: t("common.tryAgain"),
    });
    expect(action).toBeVisible();

    await parkPointer();
    await finish(canvasElement);
  },
};
