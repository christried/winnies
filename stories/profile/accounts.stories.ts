import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { AccountRefusal, LinkedAccount } from "../../app/utils/linked-accounts";
import type { SignInProvider } from "../../shared/utils/sign-in-provider";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h, ref } from "vue";
import ProfileAccounts from "../../app/components/profile/profile-accounts.vue";
import { linkedAccounts } from "../../app/utils/linked-accounts";
import { finish, freezeSpinners, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { inLanguage, t } from "../support/words";

// The Profile's linked accounts (#615, spec #602 stories 68 to 72), as its container hands them what Better Auth's
// list answered: Discord and Twitch, each with "Linked since {date}" or Link, Unlink only with both linked, and a
// refusal under its provider. The hand-off has no Profile: it is built from the kit in the Workspace's look
// (`docs/design-deviations.md`). Every account here is made up.

const DISCORD = { id: "00000000-0000-4000-8000-000000000001", providerId: "discord", createdAt: "2025-03-14T12:00:00.000Z" };
const TWITCH = { id: "00000000-0000-4000-8000-000000000002", providerId: "twitch", createdAt: "2025-12-05T12:00:00.000Z" };

const meta = {
  title: "Profile/Accounts",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  args: {
    onLink: fn(),
    onUnlink: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

interface Spies { onLink: ReturnType<typeof fn>; onUnlink: ReturnType<typeof fn> }

/** The phone floor (#404): 390px wide. */
const PHONE = {
  viewport: {
    options: {
      phone: {
        name: "Phone",
        styles: { width: "390px", height: "844px" },
      },
    },
    defaultViewport: "phone",
  },
};

/**
 * The part as the Profile shows it: in the page's `main`, under its heading.
 *
 * @param props what the container hands the part
 * @param props.accounts Discord and Twitch as the Profile lists them
 * @param props.linking the provider a link is leaving for
 * @param props.unlinking the provider whose unlink is under way
 * @param props.refusal a link or an unlink that did not happen
 * @param args the story's spies
 * @returns the page
 */
function page(
  props: { accounts: LinkedAccount[]; linking?: SignInProvider; unlinking?: SignInProvider; refusal?: AccountRefusal },
  args: Record<string, unknown>,
) {
  return h("main", { style: "box-sizing:border-box;width:100%;max-width:1080px;padding:16px" }, [
    h("h1", { class: "sr-only" }, t("profile.heading")),
    h(ProfileAccounts, {
      ...props,
      ...args,
    }),
  ]);
}

function rowOf(canvasElement: HTMLElement, provider: SignInProvider) {
  return canvasElement.querySelector<HTMLElement>(`[data-account="${provider}"]`)!;
}

/**
 * Expects the page not to scroll sideways and every row inside the part.
 *
 * @param canvasElement the story's canvas
 */
async function expectInside(canvasElement: HTMLElement) {
  await document.fonts.ready;
  const root = document.documentElement;
  expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
  const part = canvasElement.querySelector<HTMLElement>("[data-profile-part]")!.getBoundingClientRect();
  for (const row of canvasElement.querySelectorAll<HTMLElement>("[data-account]")) {
    const box = row.getBoundingClientRect();
    expect(box.left, `${row.dataset.account} starts inside`).toBeGreaterThanOrEqual(part.left);
    expect(box.right, `${row.dataset.account} ends inside`).toBeLessThanOrEqual(part.right);
    expect(row.scrollWidth, `${row.dataset.account} is cut`).toBeLessThanOrEqual(row.clientWidth);
  }
}

export const OneLinked: Story = {
  render: args => () => page({
    accounts: linkedAccounts([DISCORD]),
  }, args),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 2,
      name: t("profile.accounts.heading"),
    })).toBeVisible();

    // Discord first, then Twitch, each under its name.
    expect(canvas.getAllByRole("heading", { level: 3 }).map(heading => heading.textContent?.trim())).toEqual(["Discord", "Twitch"]);
    const discord = rowOf(canvasElement, "discord");
    const twitch = rowOf(canvasElement, "twitch");
    expect(discord.querySelector("[data-account-state]")).toHaveTextContent(inLanguage({
      en: "Linked since 14/03/25",
      de: "Verknüpft seit 14.03.25",
    }));
    expect(twitch.querySelector("[data-account-state]")).toHaveTextContent(t("profile.accounts.notLinked"));

    // With one linked there is no Unlink anywhere, and a line says why.
    expect(canvas.queryByRole("button", {
      name: t("profile.accounts.discord.unlink"),
    })).toBeNull();
    expect(canvas.queryByRole("button", {
      name: t("profile.accounts.twitch.unlink"),
    })).toBeNull();
    expect(canvas.getByText(t("profile.accounts.keepOne"))).toBeVisible();

    // The other one offers Link, named with its provider, which holds the word it shows.
    expect(within(discord).queryByRole("button")).toBeNull();
    const link = within(twitch).getByRole("button", {
      name: t("profile.accounts.twitch.link"),
    });
    expect(link).toHaveTextContent(t("profile.accounts.link"));
    await userEvent.click(link);
    expect((args as unknown as Spies).onLink).toHaveBeenCalledOnce();
    expect((args as unknown as Spies).onLink).toHaveBeenCalledWith("twitch");

    await parkPointer();
    await finish(canvasElement);
  },
};

export const BothLinked: Story = {
  render: args => () => page({
    accounts: linkedAccounts([DISCORD, TWITCH]),
  }, args),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    expect(rowOf(canvasElement, "twitch").querySelector("[data-account-state]")).toHaveTextContent(inLanguage({
      en: "Linked since 05/12/25",
      de: "Verknüpft seit 05.12.25",
    }));

    // With both linked each has Unlink, and nothing offers Link.
    expect(canvas.queryByRole("button", {
      name: t("profile.accounts.discord.link"),
    })).toBeNull();
    expect(canvas.queryByRole("button", {
      name: t("profile.accounts.twitch.link"),
    })).toBeNull();
    expect(canvas.queryByText(t("profile.accounts.keepOne"))).toBeNull();
    const unlinkDiscord = canvas.getByRole("button", {
      name: t("profile.accounts.discord.unlink"),
    });
    const unlinkTwitch = canvas.getByRole("button", {
      name: t("profile.accounts.twitch.unlink"),
    });
    expect(unlinkDiscord).toHaveTextContent(t("profile.accounts.unlink"));

    await userEvent.click(unlinkTwitch);
    expect((args as unknown as Spies).onUnlink).toHaveBeenCalledOnce();
    expect((args as unknown as Spies).onUnlink).toHaveBeenCalledWith("twitch");

    await parkPointer();
    await finish(canvasElement);
  },
};

/** Twitch belongs to another Owner: the link came back refused, and nothing was linked. */
export const Refused: Story = {
  render: args => () => page({
    accounts: linkedAccounts([DISCORD]),
    refusal: { provider: "twitch", reason: "other-owner" },
  }, args),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const twitch = rowOf(canvasElement, "twitch");

    // The message says so, under the provider it is about, and Twitch still offers Link.
    const message = within(twitch).getByRole("alert");
    expect(message).toHaveTextContent(t("profile.accounts.twitch.otherOwner"));
    expect(within(rowOf(canvasElement, "discord")).queryByRole("alert")).toBeNull();
    expect(twitch.querySelector("[data-account-state]")).toHaveTextContent(t("profile.accounts.notLinked"));
    expect(canvas.getByRole("button", {
      name: t("profile.accounts.twitch.link"),
    })).toBeEnabled();

    await expectInside(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

/** The server refused an unlink: the sign-in is older than a day. */
export const UnlinkRefused: Story = {
  render: args => () => page({
    accounts: linkedAccounts([DISCORD, TWITCH]),
    refusal: { provider: "discord", reason: "sign-in-again" },
  }, args),
  async play({ canvasElement }) {
    const discord = rowOf(canvasElement, "discord");
    expect(within(discord).getByRole("alert")).toHaveTextContent(t("profile.accounts.signInAgain"));
    expect(within(discord).getByRole("button", {
      name: t("profile.accounts.discord.unlink"),
    })).toBeEnabled();

    await parkPointer();
    await finish(canvasElement);
  },
};

/** Link was pressed: the browser is on its way to Twitch. */
export const Linking: Story = {
  render: args => () => page({
    accounts: linkedAccounts([DISCORD]),
    linking: "twitch",
  }, args),
  async play({ args, canvasElement }) {
    freezeSpinners(canvasElement);
    const button = within(rowOf(canvasElement, "twitch")).getByRole("button", {
      name: t("account.redirectingToTwitch"),
    });

    // A second press starts no second link.
    await userEvent.click(button);
    expect((args as unknown as Spies).onLink).not.toHaveBeenCalled();

    await parkPointer();
    await finish(canvasElement);
  },
};

/** Unlink took the Twitch account away: both Unlink buttons go, and the focus the pressed one held is the heading's. */
export const Unlinked: Story = {
  render: (args) => {
    const accounts = ref(linkedAccounts([DISCORD, TWITCH]));
    return () => page({ accounts: accounts.value }, {
      ...args,
      onUnlink: () => {
        accounts.value = linkedAccounts([DISCORD]);
      },
    });
  },
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    const unlink = canvas.getByRole("button", {
      name: t("profile.accounts.twitch.unlink"),
    });
    unlink.focus();
    await userEvent.keyboard("{Enter}");

    await waitFor(() => expect(canvas.queryByRole("button", {
      name: t("profile.accounts.discord.unlink"),
    })).toBeNull());
    expect(canvas.getByRole("button", {
      name: t("profile.accounts.twitch.link"),
    })).toBeVisible();
    await waitFor(() => expect(canvas.getByRole("heading", {
      level: 2,
      name: t("profile.accounts.heading"),
    })).toHaveFocus());

    await parkPointer();
    await finish(canvasElement);
  },
};

export const RefusedPhone: Story = {
  parameters: PHONE,
  render: args => () => page({
    accounts: linkedAccounts([DISCORD]),
    refusal: { provider: "twitch", reason: "other-owner" },
  }, args),
  async play({ canvasElement }) {
    expect(document.documentElement.clientWidth).toBe(390);
    await expectInside(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const BothLinkedPhone: Story = {
  parameters: PHONE,
  render: args => () => page({
    accounts: linkedAccounts([DISCORD, TWITCH]),
  }, args),
  async play({ canvasElement }) {
    expect(document.documentElement.clientWidth).toBe(390);
    await expectInside(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};
