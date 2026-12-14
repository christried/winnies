/* eslint-disable node/no-process-env -- the one place the server reads its run-time environment; stage.ts reads the build's */
import process from "node:process";
import { z } from "zod";
import { isWebhookKey } from "./webhook-cipher";

const envSchema = z.object({
  DATABASE_URL: z.url("DATABASE_URL must be a valid connection URL"),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.url("BETTER_AUTH_URL must be a valid URL"),
  DISCORD_CLIENT_ID: z.string().min(1, "DISCORD_CLIENT_ID is required"),
  DISCORD_CLIENT_SECRET: z.string().min(1, "DISCORD_CLIENT_SECRET is required"),
  TWITCH_CLIENT_ID: z.string().min(1, "TWITCH_CLIENT_ID is required"),
  TWITCH_CLIENT_SECRET: z.string().min(1, "TWITCH_CLIENT_SECRET is required"),
  // wrong value silently falls back to the localhost default in nuxt.config.
  NUXT_PUBLIC_APP_URL: z.url("NUXT_PUBLIC_APP_URL must be a valid URL"),
  // Nuxt's root secret (runtimeConfig.appSecret, read at run time). nuxt-og-image signs the Shared View's card addresses
  // with a key derived from it and answers 500 for every on-request card without it (#471).
  NUXT_APP_SECRET: z.string().min(32, "NUXT_APP_SECRET must be at least 32 characters"),
  // The key the Discord notifications' webhooks are encrypted with (#623): 32 random bytes in base64. Read at run time.
  DISCORD_WEBHOOK_KEY: z.string().refine(isWebhookKey, "DISCORD_WEBHOOK_KEY must be 32 bytes in base64 (openssl rand -base64 32)"),
  // The Claude API key Winnies sorts Games into Genres with (spec #655, #712). Optional: without it, empty included,
  // sorting is off and the admin panel says why. Read at run time.
  ANTHROPIC_API_KEY: z.string().optional().transform(key => key?.trim() || undefined),
});

/**
 * Shape of the validated server environment inferred from above
 */
export type Env = z.infer<typeof envSchema>;

function parseEnv(): Env {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    throw new Error(
      `Invalid environment configuration:\n${z.prettifyError(result.error)}\n\nSee .env.example.`,
    );
  }

  return result.data;
}

const env = parseEnv();

export default env;
