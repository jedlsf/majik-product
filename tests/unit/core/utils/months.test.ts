import { describe, expect, it } from "vitest";
import {
  assertProductMonth,
  isValidProductMonth
} from "../../../../src/core/utils/months.js";

describe("product month utilities", () => {
  it("accepts valid four-digit calendar months", () => {
    expect(isValidProductMonth("0001-01")).toBe(true);
    expect(isValidProductMonth("2026-12")).toBe(true);
    expect(isValidProductMonth("9999-12")).toBe(true);
  });

  it("rejects invalid years, months, and non-canonical input", () => {
    expect(isValidProductMonth("0000-01")).toBe(false);
    expect(isValidProductMonth("2026-00")).toBe(false);
    expect(isValidProductMonth("2026-13")).toBe(false);
    expect(isValidProductMonth("2026-1")).toBe(false);
    expect(isValidProductMonth("2026-01T00:00:00.000Z")).toBe(false);
    expect(isValidProductMonth("２０２６-０１")).toBe(false);
  });

  it("asserts and returns a canonical product month", () => {
    expect(assertProductMonth("2026-12")).toBe("2026-12");
    expect(() => assertProductMonth("2026-13")).toThrow(TypeError);
  });
});
