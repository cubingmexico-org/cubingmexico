import { describe, expect, it } from "vitest";
import { dataUrlToFile } from "./data-url-file";

describe("dataUrlToFile", () => {
  it("converts a base64 data URL into a File", async () => {
    const dataUrl = `data:image/png;base64,${btoa("hello")}`;
    const file = dataUrlToFile(dataUrl, "fondo.png");

    expect(file).not.toBeNull();
    expect(file!.name).toBe("fondo.png");
    expect(file!.type).toBe("image/png");
    expect(await file!.text()).toBe("hello");
  });

  it("returns null for invalid input", () => {
    expect(dataUrlToFile("not-a-data-url", "x.png")).toBeNull();
  });
});
