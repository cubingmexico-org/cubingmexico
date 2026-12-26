import { describe, expect, it } from "vitest";
import {
  nextWheelRotation,
  truncateWheelLabel,
  wheelIndexAtPointer,
  wheelShowsLabels,
  wheelSliceAngle,
  wheelSliceCenter,
  wheelSliceFill,
  wheelSliceLabel,
  wheelSliceText,
  WHEEL_SLICE_COLORS,
  WHEEL_WINNER_COLOR,
} from "./giveaway-wheel";

describe("wheel geometry", () => {
  it("splits the circle evenly", () => {
    expect(wheelSliceAngle(4)).toBe(90);
    expect(wheelSliceCenter(0, 4)).toBe(45);
    expect(wheelSliceCenter(3, 4)).toBe(315);
  });

  it("reads the slice under the pointer after a rotation", () => {
    expect(wheelIndexAtPointer(0, 4)).toBe(0);
    expect(wheelIndexAtPointer(-45, 4)).toBe(0);
    expect(wheelIndexAtPointer(-90, 4)).toBe(1);
  });

  it("lands every winner under the pointer after extra turns", () => {
    for (const count of [1, 2, 8, 73]) {
      for (let winner = 0; winner < count; winner += 1) {
        const rotation = nextWheelRotation(120, winner, count, 6);
        expect(rotation).toBeGreaterThan(120);
        expect(wheelIndexAtPointer(rotation, count)).toBe(winner);
      }
    }
  });
});

describe("truncateWheelLabel", () => {
  it("keeps short names and ellipsizes long ones", () => {
    expect(truncateWheelLabel("Ana", 12)).toBe("Ana");
    expect(truncateWheelLabel("Diego Rosales Medina", 10)).toBe("Diego Ros…");
  });
});

describe("wheel labels", () => {
  it("shows slice names only when they can stay readable", () => {
    expect(wheelShowsLabels(8)).toBe(true);
    expect(wheelShowsLabels(40)).toBe(true);
    expect(wheelShowsLabels(41)).toBe(false);
    expect(wheelShowsLabels(73)).toBe(false);
  });

  it("shortens names so they stay inside a slice", () => {
    expect(wheelSliceLabel("Ana López", 8)).toBe("Ana L.");
    expect(wheelSliceLabel("Diego Rosales Medina", 8)).toBe("Diego M.");
    expect(wheelSliceLabel("Eva", 8)).toBe("Eva");
    expect(wheelSliceLabel("María Fernanda Gutiérrez", 20)).toBe("María G.");
  });

  it("switches dense wheels to registrant IDs", () => {
    expect(wheelSliceText({ name: "Ana López", registrantId: 12 }, 8)).toBe(
      "Ana L.",
    );
    expect(wheelSliceText({ name: "Ana López", registrantId: 12 }, 41)).toBe(
      "#12",
    );
    expect(
      wheelSliceText({ name: "Staff Sin Registro", registrantId: null }, 41),
    ).toBeNull();
  });
});

describe("wheel colors", () => {
  it("cycles slice colors and keeps the winner on brand red", () => {
    expect(wheelSliceFill(0, 8, false)).toBe(WHEEL_SLICE_COLORS[0]);
    expect(wheelSliceFill(1, 8, false)).toBe(WHEEL_SLICE_COLORS[1]);
    expect(wheelSliceFill(3, 8, true)).toBe(WHEEL_WINNER_COLOR);
  });

  it("avoids matching the first and last slice", () => {
    expect(wheelSliceFill(6, 7, false)).not.toBe(wheelSliceFill(0, 7, false));
  });
});
