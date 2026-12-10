import { authEnvSchema } from "@workspace/auth/env";
import { dbEnvSchema } from "@workspace/db/env";
import { z } from "zod";

// An empty variable means unset, as the code reading it has always treated it.
const emptyAsUnset = (value: unknown) => (value === "" ? undefined : value);

/** Server-only variables read at request time. */
const serverEnvSchema = z.object({
  VERCEL_ENV: z.string().optional(),
  // Used to ask the web app to refresh state rankings after a roster edit.
  CRON_SECRET: z.preprocess(emptyAsUnset, z.string().optional()),
  SUPERADMIN_WCA_IDS: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

const envSchema = z.object({
  ...dbEnvSchema.shape,
  ...authEnvSchema.shape,
  ...serverEnvSchema.shape,
  NEXT_PUBLIC_SENTRY_DSN: z.url().optional(),
  NEXT_PUBLIC_WEB_URL: z.preprocess(emptyAsUnset, z.url().optional()),
  NEXT_PUBLIC_LIVE_URL: z.preprocess(emptyAsUnset, z.url().optional()),
  NEXT_PUBLIC_ORGANIZER_URL: z.preprocess(emptyAsUnset, z.url().optional()),
});

function invalid(error: z.ZodError): Error {
  return new Error(`Invalid environment variables:\n${z.prettifyError(error)}`);
}

export function validateEnv(
  env: Record<string, string | undefined> = process.env,
): void {
  const result = envSchema.safeParse(env);
  if (!result.success) throw invalid(result.error);
}

/** The server-only variables, typed. Parsed on every call so tests can stub them. */
export function serverEnv(
  env: Record<string, string | undefined> = process.env,
): ServerEnv {
  const result = serverEnvSchema.safeParse(env);
  if (!result.success) throw invalid(result.error);
  return result.data;
}
