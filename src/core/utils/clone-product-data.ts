import { MajikMoney } from "@thezelijah/majik-money";
import { assertSafeDataGraph, isPlainRecord } from "@thezelijah/majik-sku";

/**
 * Validate and detach product-owned data. MajikMoney instances remain intact;
 * other class instances, accessors, cycles, and unsafe graph shapes are rejected.
 */
export function cloneProductData<TValue>(value: TValue): TValue {
  assertSafeDataGraph(value, "product data");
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
