import { CURRENCIES, MajikMoney } from "@thezelijah/majik-money";
import type { MajikMoneyJSON } from "@thezelijah/majik-money";
import type { MajikProductMoneyJSON } from "../contracts/product-serialization.js";

function readMoneyRecord(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(field + " must be a plain MajikMoney DTO.");
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(field + " must be a plain MajikMoney DTO.");
  }

  let keys: PropertyKey[];
  try {
    keys = Reflect.ownKeys(value);
  } catch {
    throw new TypeError(field + " cannot be inspected safely.");
  }
  const allowed = new Set(["__type", "amount", "currency"]);
  if (keys.length !== 3) throw new TypeError(field + " must contain exactly __type, amount, and currency.");

  const output: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of keys) {
    if (typeof key !== "string" || !allowed.has(key)) {
      throw new TypeError(field + " contains an unsupported property.");
    }
    let descriptor: PropertyDescriptor | undefined;
    try {
      descriptor = Object.getOwnPropertyDescriptor(value, key);
    } catch {
      throw new TypeError(field + "." + key + " cannot be inspected safely.");
    }
    if (descriptor === undefined || !descriptor.enumerable || !("value" in descriptor)) {
      throw new TypeError(field + "." + key + " must be an enumerable own data property.");
    }
    Object.defineProperty(output, key, {
      value: descriptor.value,
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  for (const key of allowed) {
    if (!Object.prototype.hasOwnProperty.call(output, key)) {
      throw new TypeError(field + "." + key + " is required.");
    }
  }
  return output;
}

/** Project a validated live MajikMoney value into the canonical V1 DTO. */
export function serializeProductMoney(value: MajikMoney, field: string): MajikProductMoneyJSON {
  if (!(value instanceof MajikMoney)) {
    throw new TypeError(field + " must be a MajikMoney instance.");
  }
  const ownKeys = Reflect.ownKeys(value);
  if (
    ownKeys.length !== 2 ||
    !ownKeys.includes("amount") ||
    !ownKeys.includes("currency")
  ) {
    throw new TypeError(field + " must contain only the MajikMoney amount and currency fields.");
  }
  const amountDescriptor = Object.getOwnPropertyDescriptor(value, "amount");
  const currencyDescriptor = Object.getOwnPropertyDescriptor(value, "currency");
  if (amountDescriptor === undefined || !("value" in amountDescriptor)) {
    throw new TypeError(field + " must contain a readable MajikMoney amount.");
  }
  if (currencyDescriptor === undefined || !("value" in currencyDescriptor)) {
    throw new TypeError(field + " must contain a readable MajikMoney currency.");
  }
  if (
    Object.getOwnPropertyDescriptor(value, "toMinorString") !== undefined ||
    Object.getOwnPropertyDescriptor(value, "isNegative") !== undefined
  ) {
    throw new TypeError(field + " must not override MajikMoney methods.");
  }

  const currency: unknown = currencyDescriptor.value;
  if (typeof currency !== "object" || currency === null) {
    throw new TypeError(field + " must contain a valid currency.");
  }
  const codeDescriptor = Object.getOwnPropertyDescriptor(currency, "code");
  if (codeDescriptor === undefined || !("value" in codeDescriptor)) {
    throw new TypeError(field + " must contain a readable currency code.");
  }
  const code: unknown = codeDescriptor.value;
  const rawAmount = MajikMoney.prototype.toMinorString.call(value);
  const amount = rawAmount === "-0" ? "0" : rawAmount;
  if (
    typeof code !== "string" ||
    !Object.prototype.hasOwnProperty.call(CURRENCIES, code) ||
    CURRENCIES[code] !== currency ||
    typeof amount !== "string" ||
    !/^(0|-?[1-9][0-9]*)$/.test(amount)
  ) {
    throw new TypeError(field + " must contain a valid finite MajikMoney amount and supported currency.");
  }

  return { __type: "MajikMoney", amount, currency: code };
}

/** Reconstruct one money DTO after validating its exact canonical V1 shape. */
export function parseProductMoneyJSON(value: unknown, field: string): MajikMoney {
  const record = readMoneyRecord(value, field);
  if (record.__type !== "MajikMoney") {
    throw new TypeError(field + ".__type must equal MajikMoney.");
  }
  if (typeof record.amount !== "string" || !/^(0|-?[1-9][0-9]*)$/.test(record.amount)) {
    throw new TypeError(field + ".amount must be a canonical integer string in minor units.");
  }
  if (
    typeof record.currency !== "string" ||
    !Object.prototype.hasOwnProperty.call(CURRENCIES, record.currency)
  ) {
    throw new TypeError(field + ".currency must be a supported MajikMoney currency.");
  }

  const json: MajikMoneyJSON = {
    __type: "MajikMoney",
    amount: record.amount,
    currency: record.currency
  };
  try {
    return MajikMoney.parseFromJSON(json);
  } catch {
    throw new TypeError(field + " is not a valid MajikMoney value.");
  }
}
