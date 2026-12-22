import { describe, expect, it } from "vitest";
import { recordBadgeClass, visibleRecordTags } from "./record-badges";

describe("recordBadgeClass", () => {
  it("maps known record markers to solid WCA-style colors", () => {
    expect(recordBadgeClass("WR")).toContain("red");
    expect(recordBadgeClass("NAR")).toContain("orange");
    expect(recordBadgeClass("NR")).toContain("green");
    expect(recordBadgeClass("SR")).toContain("violet");
    expect(recordBadgeClass("PR")).toContain("sky");
  });

  it("maps FNR and FSR to muted outline styles", () => {
    expect(recordBadgeClass("FNR")).toContain("border");
    expect(recordBadgeClass("FNR")).toContain("green");
    expect(recordBadgeClass("FSR")).toContain("border");
    expect(recordBadgeClass("FSR")).toContain("violet");
  });

  it("returns empty for unknown or null tags", () => {
    expect(recordBadgeClass(null)).toBe("");
    expect(recordBadgeClass(undefined)).toBe("");
    expect(recordBadgeClass("XYZ")).toBe("");
  });
});

describe("visibleRecordTags", () => {
  it("keeps PR when it is the only tag", () => {
    expect(visibleRecordTags("PR", null)).toEqual(["PR"]);
  });

  it("hides PR when SR or a regional record is present", () => {
    expect(visibleRecordTags("PR", "SR")).toEqual(["SR"]);
    expect(visibleRecordTags("NR", null)).toEqual(["NR"]);
    expect(visibleRecordTags("PR", "NR")).toEqual(["NR"]);
    expect(visibleRecordTags("WR", "SR")).toEqual(["WR", "SR"]);
  });

  it("hides FNR/FSR when an official record is present, and hides PR when FNR/FSR is present", () => {
    expect(visibleRecordTags("NR", null, "FNR")).toEqual(["NR"]);
    expect(visibleRecordTags(null, "SR", "FSR")).toEqual(["SR"]);
    expect(visibleRecordTags("PR", null, "FNR")).toEqual(["FNR"]);
    expect(visibleRecordTags("PR", null, "FSR")).toEqual(["FSR"]);
    expect(visibleRecordTags(null, null, "FSR")).toEqual(["FSR"]);
  });
});
