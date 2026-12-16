/** A non-OK WCA live response; `status` lets callers treat rate limits (429) quietly. */
export class WcaLiveError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "WcaLiveError";
  }
}

export function isRateLimitError(error: unknown): boolean {
  return error instanceof WcaLiveError && error.status === 429;
}
