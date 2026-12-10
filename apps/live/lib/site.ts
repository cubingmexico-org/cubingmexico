/** Main site (`apps/web`). Local default: http://localhost:3000 */
export const WEB_APP_URL =
  process.env.NEXT_PUBLIC_WEB_URL || "https://www.cubingmexico.net";

/** Organización app (`apps/organizer`). Local default: http://localhost:3001 */
export const ORGANIZER_APP_URL =
  process.env.NEXT_PUBLIC_ORGANIZER_URL ||
  "https://certificados.cubingmexico.net";

/** Live app (`apps/live`). Local default: http://localhost:3002 */
export const LIVE_APP_URL =
  process.env.NEXT_PUBLIC_LIVE_URL || "https://live.cubingmexico.net";
