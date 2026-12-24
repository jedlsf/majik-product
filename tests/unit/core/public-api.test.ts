import { describe, expect, it } from "vitest";
import {
  assertProductMonth,
  isNonNegativeSafeInteger,
  isValidProductMonth
} from "../../../src/index.js";

describe("package root facade", () => {
  it("exposes the supported shared product utilities", () => {
    expect(isValidProductMonth("2026-12")).toBe(true);
    expect(assertProductMonth("2026-12")).toBe("2026-12");
    expect(isNonNegativeSafeInteger(10)).toBe(true);
  });
});
