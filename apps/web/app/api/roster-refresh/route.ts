import { NextResponse } from "next/server";
import * as z from "zod";
import { hasCronAuth } from "@/lib/cron-auth";
import { refreshStatesAfterRosterChange } from "@/lib/roster-refresh";
import { parseJsonBody, stateIdSchema } from "@/lib/route-input";

// Recomputing a state calls the Flask backend, which can take a while.
export const maxDuration = 60;

const bodySchema = z.object({
  stateIds: z.array(stateIdSchema).max(50),
  personIds: z.array(z.string().min(1).max(20)).max(500),
});

/**
 * Called by the live app (`apps/live`) after it saves a competitor's state, so the
 * state ranks, state records and cached pages of this app catch up. Authenticated
 * with the shared `CRON_SECRET`, like the Flask backend's calls.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (!hasCronAuth(request)) {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const input = await parseJsonBody(request, bodySchema);
  if (input.response) return input.response;

  const { ok } = await refreshStatesAfterRosterChange(input.data);
  return NextResponse.json({ success: true, ok });
}
