// Readable by client code, unlike Better Auth's httpOnly session cookies.
// It only says "a session probably exists"; the server stays the source of truth.
export const SESSION_HINT_COOKIE = "cm_has_session";

export const SESSION_HINT_MAX_AGE = 30 * 24 * 60 * 60;

export function hasSessionHint(cookieHeader: string): boolean {
  return cookieHeader
    .split(";")
    .some((part) => part.trim().startsWith(`${SESSION_HINT_COOKIE}=1`));
}
