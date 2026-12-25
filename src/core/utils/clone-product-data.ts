import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertSafeDataGraph,
  isPlainRecord,
  MAJIK_SKU_SECURITY_LIMITS
} from "@thezelijah/majik-sku";

function moneyProjection(value: MajikMoney, fieldName: string): Record<string, string> {
  const amountDescriptor = Object.getOwnPropertyDescriptor(value, "amount");
  const currencyDescriptor = Object.getOwnPropertyDescriptor(value, "currency");
  if (amountDescriptor === undefined || !("value" in amountDescriptor)) {
    throw new TypeError(fieldName + " must contain a readable MajikMoney amount.");
  }
  if (currencyDescriptor === undefined || !("value" in currencyDescriptor)) {
    throw new TypeError(fieldName + " must contain a readable MajikMoney currency.");
  }
  if (
    Object.getOwnPropertyDescriptor(value, "toMinorString") !== undefined ||
    Object.getOwnPropertyDescriptor(value, "isNegative") !== undefined
  ) {
    throw new TypeError(fieldName + " must not override MajikMoney methods.");
  }

  const currency = currencyDescriptor.value;
  if (!isPlainRecord(currency)) {
    throw new TypeError(fieldName + " must contain a valid MajikMoney currency.");
  }
  const codeDescriptor = Object.getOwnPropertyDescriptor(currency, "code");
  if (codeDescriptor === undefined || !("value" in codeDescriptor)) {
    throw new TypeError(fieldName + " must contain a readable currency code.");
  }

  const code: unknown = codeDescriptor.value;
  const amount = MajikMoney.prototype.toMinorString.call(value);
  if (
    typeof code !== "string" ||
    code.length === 0 ||
    code.trim() !== code ||
    typeof amount !== "string" ||
    !/^-?\d+$/.test(amount)
  ) {
    throw new TypeError(fieldName + " must contain a valid finite MajikMoney amount and currency.");
  }

  return { __type: "MajikMoney", amount, currency: code };
}

function createSafetyProjection(
  value: unknown,
  fieldName: string,
  ancestors: WeakSet<object>,
  depth: number
): unknown {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean" || typeof value === "undefined") {
    return value;
  }
  if (typeof value !== "object") return value;
  if (value instanceof MajikMoney) return moneyProjection(value, fieldName);
  if (depth > MAJIK_SKU_SECURITY_LIMITS.objectNesting) {
    throw new TypeError(fieldName + " exceeds the maximum object nesting depth of " + MAJIK_SKU_SECURITY_LIMITS.objectNesting + ".");
  }
  if (ancestors.has(value)) throw new TypeError(fieldName + " contains a circular reference.");

  ancestors.add(value);
  try {
    const keys = Reflect.ownKeys(value);
    if (keys.length > MAJIK_SKU_SECURITY_LIMITS.objectProperties + 1) {
      throw new TypeError(fieldName + " exceeds the maximum object property count.");
    }

    if (Array.isArray(value)) {
      const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
      const length: unknown = lengthDescriptor?.value;
      if (
        typeof length !== "number" ||
        !Number.isSafeInteger(length) ||
        length < 0 ||
        length > MAJIK_SKU_SECURITY_LIMITS.objectProperties
      ) {
        throw new TypeError(fieldName + " exceeds the maximum array entry count.");
      }

      const output: unknown[] = [];
      for (let index = 0; index < length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (descriptor === undefined || !("value" in descriptor)) {
          throw new TypeError(fieldName + "[" + index + "] must be an own data property.");
        }
        output.push(createSafetyProjection(
          descriptor.value,
          fieldName + "[" + index + "]",
          ancestors,
          depth + 1
        ));
      }
      for (const key of keys) {
        if (key === "length" || (typeof key === "string" && /^(0|[1-9][0-9]*)$/.test(key) && Number(key) < length)) continue;
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (descriptor?.enumerable) {
          throw new TypeError(fieldName + " contains an unsupported array property.");
        }
      }
      return output;
    }

    if (!isPlainRecord(value)) {
      throw new TypeError(fieldName + " must contain only plain objects, arrays, primitives, or MajikMoney values.");
    }

    const output: Record<string, unknown> = {};
    for (const key of keys) {
      if (typeof key !== "string") {
        throw new TypeError(fieldName + " cannot contain symbol properties.");
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (descriptor === undefined || !descriptor.enumerable) continue;
      if (!("value" in descriptor)) {
        throw new TypeError(fieldName + "." + key + " must be a data property.");
      }
      Object.defineProperty(output, key, {
        value: createSafetyProjection(
          descriptor.value,
          fieldName + "." + key,
          ancestors,
          depth + 1
        ),
        enumerable: true,
        configurable: true,
        writable: true
      });
    }
    return output;
  } finally {
    ancestors.delete(value);
  }
}

/**
 * Validate product-owned data while treating MajikMoney as an immutable domain
 * value. Its internal Decimal implementation is represented as a plain money
 * DTO only for bounded graph inspection; the live instance is preserved.
 */
export function createSafeProductDataProjection(value: unknown, fieldName = "product data"): unknown {
  const projection = createSafetyProjection(value, fieldName, new WeakSet<object>(), 1);
  assertSafeDataGraph(projection, fieldName);
  return projection;
}

/** Validate product-owned data while treating MajikMoney as an immutable domain value. */
export function assertSafeProductDataGraph(value: unknown, fieldName = "product data"): void {
  createSafeProductDataProjection(value, fieldName);
}

/**
 * Snapshot a bounded dense array using own data descriptors only.
 * Sparse entries, accessors, symbols and additional own properties are rejected.
 */
export function readBoundedOwnDataArrayEntries(
  value: unknown,
  maximum: number,
  fieldName: string
): unknown[] {
  let isArray = false;
  try {
    isArray = Array.isArray(value);
  } catch {
    throw new TypeError(fieldName + " cannot be inspected safely.");
  }
  if (!isArray) throw new TypeError(fieldName + " must be an array.");
  const arrayValue = value as object;

  let lengthDescriptor: PropertyDescriptor | undefined;
  try {
    lengthDescriptor = Object.getOwnPropertyDescriptor(arrayValue, "length");
  } catch {
    throw new TypeError(fieldName + " has an unreadable array length.");
  }
  const length: unknown = lengthDescriptor?.value;
  if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 0) {
    throw new TypeError(fieldName + " must have a valid own array length.");
  }
  if (length > maximum) {
    throw new RangeError(fieldName + " exceeds the maximum of " + maximum + " entries.");
  }

  let keys: PropertyKey[];
  try {
    keys = Reflect.ownKeys(arrayValue);
  } catch {
    throw new TypeError(fieldName + " contains unreadable properties.");
  }
  if (keys.length !== length + 1) {
    throw new TypeError(fieldName + " must be dense and must not contain unsupported own properties.");
  }

  const indices = new Set<number>();
  for (const key of keys) {
    if (key === "length") continue;
    if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key)) {
      throw new TypeError(fieldName + " cannot contain symbol or non-index properties.");
    }
    const index = Number(key);
    if (!Number.isSafeInteger(index) || index < 0 || index >= length) {
      throw new TypeError(fieldName + " contains an out-of-range array property.");
    }
    indices.add(index);
  }
  if (indices.size !== length) {
    throw new TypeError(fieldName + " must not contain sparse entries.");
  }

  const entries: unknown[] = [];
  for (let index = 0; index < length; index += 1) {
    let descriptor: PropertyDescriptor | undefined;
    try {
      descriptor = Object.getOwnPropertyDescriptor(arrayValue, String(index));
    } catch {
      throw new TypeError(fieldName + "[" + index + "] cannot be inspected safely.");
    }
    if (descriptor === undefined || !descriptor.enumerable || !("value" in descriptor)) {
      throw new TypeError(fieldName + "[" + index + "] must be an enumerable own data property.");
    }
    entries.push(descriptor.value);
  }
  return entries;
}

/** Validate and detach product-owned data while preserving MajikMoney instances. */
export function cloneProductData<TValue>(value: TValue): TValue {
  assertSafeProductDataGraph(value);
  return clone(value);
}

function clone<TValue>(value: TValue): TValue {
  if (value === null || typeof value !== "object") return value;
  if (value instanceof MajikMoney) return value;
  if (Array.isArray(value)) {
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor?.value;
    if (typeof length !== "number" || !Number.isSafeInteger(length)) {
      throw new TypeError("Product arrays must have a valid own length.");
    }
    const output: unknown[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (descriptor === undefined || !("value" in descriptor)) {
        throw new TypeError("Product arrays must contain only own data entries.");
      }
      output.push(clone(descriptor.value));
    }
    return output as TValue;
  }
  if (!isPlainRecord(value)) {
    throw new TypeError("Product data must contain only plain objects, arrays, primitives, or MajikMoney values.");
  }

  const output: Record<string, unknown> = {};
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string") throw new TypeError("Product data cannot contain symbol keys.");
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === undefined || !descriptor.enumerable) continue;
    if (!("value" in descriptor)) throw new TypeError("Product data properties must not be accessors.");
    Object.defineProperty(output, key, {
      value: clone(descriptor.value),
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  return output as TValue;
}
