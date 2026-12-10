import { headers } from "next/headers";
import { unauthorized } from "next/navigation";
import { auth } from "@workspace/auth";

/** WCA ID of the signed-in user (`null` when signed out). */
export async function getSessionUserId(): Promise<string | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  return session?.user?.wcaId ?? null;
}

function parseSuperadminIds(): Set<string> {
  const raw = process.env.SUPERADMIN_WCA_IDS ?? "";
  return new Set(
    raw
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  );
}

export function isSuperadmin(wcaId: string | null | undefined): boolean {
  if (!wcaId) {
    return false;
  }
  return parseSuperadminIds().has(wcaId);
}

export async function requireSuperadmin(): Promise<string> {
  const userId = await getSessionUserId();
  if (!userId || !isSuperadmin(userId)) {
    unauthorized();
  }
  return userId;
}
