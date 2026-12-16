import { describe, expect, it, vi } from "vitest";
import { isTransientDbError, withDbRetry } from "./with-db-retry";

describe("isTransientDbError", () => {
  it("detects Neon/serverless disconnect messages", () => {
    expect(
      isTransientDbError(
        new Error("write CONNECTION_CLOSED ep-example.us-east-2.aws.neon.tech"),
      ),
    ).toBe(true);
    expect(
      isTransientDbError(
        Object.assign(new Error("Failed query: select 1"), {
          cause: new Error(
            "terminating connection due to administrator command",
          ),
        }),
      ),
    ).toBe(true);
    expect(
      isTransientDbError(
        new Error(
          "write CONNECT_TIMEOUT ep-example.us-east-2.aws.neon.tech:5432",
        ),
      ),
    ).toBe(true);
    expect(isTransientDbError(new Error("read ETIMEDOUT"))).toBe(true);
  });

  it("ignores ordinary query errors", () => {
    expect(
      isTransientDbError(new Error('column "specialties" does not exist')),
    ).toBe(false);
  });
});

describe("withDbRetry", () => {
  it("returns on first success", async () => {
    const operation = vi.fn().mockResolvedValue("ok");
    await expect(withDbRetry(operation)).resolves.toBe("ok");
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("retries once on transient failure", async () => {
    const operation = vi
      .fn()
      .mockRejectedValueOnce(new Error("write CONNECTION_CLOSED host:5432"))
      .mockResolvedValueOnce("recovered");
    await expect(withDbRetry(operation)).resolves.toBe("recovered");
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it("retries once on CONNECT_TIMEOUT", async () => {
    const operation = vi
      .fn()
      .mockRejectedValueOnce(
        new Error(
          "write CONNECT_TIMEOUT ep-example.us-east-2.aws.neon.tech:5432",
        ),
      )
      .mockResolvedValueOnce("recovered");
    await expect(withDbRetry(operation)).resolves.toBe("recovered");
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it("does not retry non-transient errors", async () => {
    const operation = vi
      .fn()
      .mockRejectedValue(new Error('column "specialties" does not exist'));
    await expect(withDbRetry(operation)).rejects.toThrow(/specialties/);
    expect(operation).toHaveBeenCalledTimes(1);
  });
});
