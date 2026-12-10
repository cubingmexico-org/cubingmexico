/** Organización app (`apps/organizer`). Local default: http://localhost:3001 */
export const ORGANIZER_APP_URL =
  process.env.NEXT_PUBLIC_ORGANIZER_URL ??
  "https://certificados.cubingmexico.net";

export * from "@workspace/shared/events";
