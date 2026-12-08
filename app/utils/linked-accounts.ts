import type { Language } from "../../shared/constants";
import type { SignInProvider } from "../../shared/utils/sign-in-provider";
import type { MessageKey, Translate } from "./translate";
import { DATE_FORMAT, DATE_LOCALES } from "../../shared/constants";
import { SIGN_IN_PROVIDERS, signInProvider } from "../../shared/utils/sign-in-provider";

// The Profile's linked accounts (#615, spec #602 stories 68 to 72): what the Owner's list of accounts says about
// Discord and Twitch, where a link's round trip comes back to, and what a refusal says. A pure module.

/** The Profile's own address, where a link comes back to. */
export const PROFILE_PATH = "/profile";

/** An account as Better Auth lists it (`GET /api/auth/list-accounts`): what the Profile reads of it. */
export interface ListedAccount {
  /** The account row's id, which Unlink names. */
  id: string;
  /** The provider's id: `discord` or `twitch`. */
  providerId: string;
  /** When the row was made: the moment the account was linked. */
  createdAt: string;
}

/** A provider on the Profile: linked, with the account to unlink and since when, or not. */
export interface LinkedAccount {
  provider: SignInProvider;
  /** The linked account, or null when the Owner has not linked this provider. */
  account: { id: string; linkedSince: string } | null;
}

/**
 * Discord and Twitch as the Profile lists them, in the sign-in's order, each with the Owner's account there. Of two
 * accounts with one provider, which only a request past the Profile can make, it is the one linked first.
 * @param listed the Owner's accounts, in any order
 * @returns one entry per provider
 */
export function linkedAccounts(listed: readonly ListedAccount[]): LinkedAccount[] {
  return SIGN_IN_PROVIDERS.map((provider) => {
    const [first] = listed
      .filter(account => account.providerId === provider)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    return {
      provider,
      account: first
        ? { id: first.id, linkedSince: first.createdAt }
        : null,
    };
  });
}

/**
 * Whether the Profile offers Unlink (story 72): only while the Owner has two accounts linked, so that one way to sign in
 * always stays. The server refuses the last one whatever the Profile shows.
 * @param accounts the providers as the Profile lists them
 * @returns true with both linked
 */
export function mayUnlink(accounts: readonly LinkedAccount[]): boolean {
  return accounts.filter(entry => entry.account !== null).length > 1;
}

/**
 * "Linked since 05/12/26": the day the account was linked, in the reader's language.
 * @param t the reader's translate function
 * @param language the reader's language, which writes the date
 * @param linkedSince when the account was linked
 * @param timeZone the time zone whose day is written; the reader's own unless given
 * @returns the sentence
 */
export function linkedSinceLine(t: Translate, language: Language, linkedSince: string, timeZone?: string): string {
  return t("profile.accounts.linkedSince", {
    date: new Date(linkedSince).toLocaleDateString(DATE_LOCALES[language], { ...DATE_FORMAT, timeZone }),
  });
}

/** Why a link or an unlink did not happen. */
export type AccountRefusalReason
  /** The provider's account already belongs to another Owner: nothing is merged. */
  = | "other-owner"
  /** The link failed for any other reason, or could not start. */
    | "link-failed"
  /** The server refused to unlink the Owner's last account. */
    | "last-account"
  /** The server unlinks only for a sign-in of the last day (Better Auth's fresh session). */
    | "sign-in-again"
  /** The unlink failed for any other reason. */
    | "unlink-failed";

/** A link or an unlink that did not happen, and the provider it was about. */
export interface AccountRefusal {
  provider: SignInProvider;
  reason: AccountRefusalReason;
}

/** The query that names the provider of a link that came back with an error. */
const LINKING_QUERY = "linking";

/** The error a provider sends when the Owner presses Cancel on its consent page: a choice, not a refusal. */
const CANCELLED = "access_denied";
/** Better Auth's error for an account that another user holds. */
const OTHER_OWNER = "account_already_linked_to_different_user";

/**
 * Where a link that failed comes back to: the Profile, with the provider it tried. Better Auth adds `error=<code>`.
 * @param provider the provider the link is with
 * @returns the Profile's path with the provider as its query
 */
export function linkErrorPath(provider: SignInProvider): string {
  return `${PROFILE_PATH}?${LINKING_QUERY}=${provider}`;
}

/**
 * Reads the refusal a link's round trip came back with, from the Profile's address (`linkErrorPath` plus Better
 * Auth's `error`).
 * @param query the address's query
 * @param query.linking the provider the link was with
 * @param query.error the error's code
 * @returns the refusal, or undefined when the address carries none or the Owner pressed Cancel at the provider
 */
export function linkRefusal(query: { linking?: unknown; error?: unknown }): AccountRefusal | undefined {
  const provider = signInProvider(query.linking);
  if (!provider || typeof query.error !== "string" || query.error === "" || query.error === CANCELLED)
    return undefined;
  return {
    provider,
    reason: query.error === OTHER_OWNER
      ? "other-owner"
      : "link-failed",
  };
}

/**
 * Whether the Profile's address still carries what a link came back with, to be dropped once it is read.
 * @param query the address's query
 * @returns true when it names a link's provider or an error
 */
export function carriesLinkResult(query: Record<string, unknown>): boolean {
  return LINKING_QUERY in query || "error" in query || "error_description" in query;
}

/**
 * The address's query without what a link came back with.
 * @param query the address's query
 * @returns a copy without the link's provider and the error
 */
export function withoutLinkResult<T extends Record<string, unknown>>(query: T): Omit<T, "linking" | "error" | "error_description"> {
  const { linking: _linking, error: _error, error_description: _description, ...rest } = query;
  return rest;
}

/** Better Auth's error codes for the unlinks it refuses on purpose. */
const UNLINK_REASONS = new Map<string, AccountRefusalReason>([
  ["FAILED_TO_UNLINK_LAST_ACCOUNT", "last-account"],
  ["SESSION_NOT_FRESH", "sign-in-again"],
]);

/**
 * Why the server refused an unlink, from Better Auth's error code.
 * @param provider the provider the unlink was about
 * @param code the error's code, if the answer had one
 * @returns the provider with the reason: the last account, a sign-in that is too old, or a failure
 */
export function unlinkRefusal(provider: SignInProvider, code: string | undefined): AccountRefusal {
  return { provider, reason: UNLINK_REASONS.get(code ?? "") ?? "unlink-failed" };
}

/** What the Profile says about a provider's account (#615): each a whole sentence of its own, never glued from a name. */
export interface AccountWords {
  /** The provider's name, which is the same in every language. */
  name: MessageKey;
  /** The Link button's name: "Link Twitch". */
  link: MessageKey;
  /** The Unlink button's name: "Unlink Twitch". */
  unlink: MessageKey;
  /** The Link button once pressed, until the page leaves: "Redirecting to Twitch…". */
  redirecting: MessageKey;
  /** The toast once it is unlinked: "Twitch is unlinked." */
  unlinked: MessageKey;
  /** What each refusal says. */
  refusals: Record<AccountRefusalReason, MessageKey>;
}

/** The words of each provider's account on the Profile. */
export const ACCOUNT_WORDS: Record<SignInProvider, AccountWords> = {
  discord: {
    name: "profile.accounts.discord.name",
    link: "profile.accounts.discord.link",
    unlink: "profile.accounts.discord.unlink",
    redirecting: "account.redirectingToDiscord",
    unlinked: "profile.accounts.discord.unlinked",
    refusals: {
      "other-owner": "profile.accounts.discord.otherOwner",
      "link-failed": "profile.accounts.discord.linkFailed",
      "last-account": "profile.accounts.lastAccount",
      "sign-in-again": "profile.accounts.signInAgain",
      "unlink-failed": "profile.accounts.discord.unlinkFailed",
    },
  },
  twitch: {
    name: "profile.accounts.twitch.name",
    link: "profile.accounts.twitch.link",
    unlink: "profile.accounts.twitch.unlink",
    redirecting: "account.redirectingToTwitch",
    unlinked: "profile.accounts.twitch.unlinked",
    refusals: {
      "other-owner": "profile.accounts.twitch.otherOwner",
      "link-failed": "profile.accounts.twitch.linkFailed",
      "last-account": "profile.accounts.lastAccount",
      "sign-in-again": "profile.accounts.signInAgain",
      "unlink-failed": "profile.accounts.twitch.unlinkFailed",
    },
  },
};
