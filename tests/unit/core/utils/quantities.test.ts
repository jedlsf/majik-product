import { describe, expect, it } from "vitest";
import {
  assertNonNegativeSafeInteger,
  assertPositiveSafeInteger,
  isNonNegativeSafeInteger,
  isPositiveSafeInteger
} from "../../../../src/core/utils/quantities.js";

describe("product quantity utilities", () => {
  it("recognizes non-negative safe integers", () => {
    expect(isNonNegativeSafeInteger(0)).toBe(true);
    expect(isNonNegativeSafeInteger(Number.MAX_SAFE_INTEGER)).toBe(true);
    expect(isNonNegativeSafeInteger(-1)).toBe(false);
    expect(isNonNegativeSafeInteger(1.5)).toBe(false);
    expect(isNonNegativeSafeInteger(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
    expect(isNonNegativeSafeInteger(Number.NaN)).toBe(false);
    expect(isNonNegativeSafeInteger(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isNonNegativeSafeInteger("1")).toBe(false);
  });

  it("recognizes positive safe integers", () => {
    expect(isPositiveSafeInteger(1)).toBe(true);
    expect(isPositiveSafeInteger(0)).toBe(false);
    expect(isPositiveSafeInteger(-1)).toBe(false);
    expect(isPositiveSafeInteger(1.25)).toBe(false);
  });

  it("asserts quantity boundaries without coercion", () => {
    expect(assertNonNegativeSafeInteger(0)).toBe(0);
    expect(assertPositiveSafeInteger(5)).toBe(5);
    expect(() => assertNonNegativeSafeInteger(-1, "stock")).toThrow(RangeError);
    expect(() => assertPositiveSafeInteger(0, "reservation")).toThrow(RangeError);
    expect(() => assertPositiveSafeInteger(1.5, "reservation")).toThrow(RangeError);
  });
});
