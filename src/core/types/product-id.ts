import type { Brand } from "@thezelijah/majik-sku/majik-sku";

/** Branded product identifier. MajikProduct never generates identifiers. */
export type ProductId = Brand<string, "MajikProductId">;

/** Type guard for an already-branded product ID at runtime. */
export function isProductId(value: unknown): value is ProductId {
  return typeof value === "string" &&
    value.length > 0 &&
    value.trim() === value &&
    value.length <= 256;
}

/** Validate and brand a caller-supplied product identifier. */
export function assertProductId(value: unknown): ProductId {
  if (!isProductId(value)) {
    throw new TypeError("product id must be a non-empty, trimmed string no longer than 256 characters.");
  }
  return value;
}
