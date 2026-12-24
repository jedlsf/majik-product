/** Check whether a value is a non-negative safe integer quantity. */
export function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/** Check whether a value is a positive safe integer quantity. */
export function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

/** Assert and return a non-negative safe integer quantity. */
export function assertNonNegativeSafeInteger(value: unknown, fieldName = "value"): number {
  if (!isNonNegativeSafeInteger(value)) {
    throw new RangeError(fieldName + " must be a non-negative safe integer.");
  }

  return value;
}

/** Assert and return a positive safe integer quantity. */
export function assertPositiveSafeInteger(value: unknown, fieldName = "value"): number {
  if (!isPositiveSafeInteger(value)) {
    throw new RangeError(fieldName + " must be a positive safe integer.");
  }

  return value;
}
