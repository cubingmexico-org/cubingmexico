import { describe, expect, it } from "vitest";
import { serverEnv, validateEnv } from "./env";

const valid = {
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/cubing_mexico",
  BETTER_AUTH_SECRET: "x".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3002",
  WCA_CLIENT_ID: "id",
  WCA_CLIENT_SECRET: "secret",
};

describe("validateEnv", () => {
  it("accepts the minimum configuration", () => {
    expect(() => validateEnv(valid)).not.toThrow();
  });

  it("rejects a missing database url", () => {
    expect(() => validateEnv({ ...valid, DATABASE_URL: undefined })).toThrow(
      /Invalid environment variables/,
    );
  });

  it("treats an empty CRON_SECRET as unset", () => {
    expect(serverEnv({ CRON_SECRET: "" }).CRON_SECRET).toBeUndefined();
  });
});
