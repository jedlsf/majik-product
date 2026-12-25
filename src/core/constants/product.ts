/** Built-in product classifications; consumers may add their own string literals. */
export const ProductType = Object.freeze({
  PHYSICAL: "physical",
  DIGITAL: "digital",
  SERVICE: "service",
  TICKET: "ticket",
  BUNDLE: "bundle",
  SUBSCRIPTION: "subscription",
  OTHER: "other"
} as const);

/** Union of built-in product classifications; custom string-literal types are also supported. */
export type ProductType = (typeof ProductType)[keyof typeof ProductType];

/** Built-in product lifecycle states. Stock availability is not a lifecycle state. */
export const ProductStatus = Object.freeze({
  DRAFT: "draft",
  ACTIVE: "active",
  ARCHIVED: "archived",
  DISCONTINUED: "discontinued"
} as const);

/** Union of supported product lifecycle states. */
export type ProductStatus = (typeof ProductStatus)[keyof typeof ProductStatus];

/** Built-in product visibility states. */
export const ProductVisibility = Object.freeze({
  PRIVATE: "private",
  PUBLIC: "public",
  UNLISTED: "unlisted"
} as const);

/** Union of supported product visibility states. */
export type ProductVisibility = (typeof ProductVisibility)[keyof typeof ProductVisibility];

/** Product protocol version; independent from MajikSKU's base envelope version. */
export const MAJIK_PRODUCT_SCHEMA_VERSION = 1 as const;

/** Resource bounds for product-owned collections. */
export const MAJIK_PRODUCT_LIMITS = Object.freeze({
  priceTiers: 250,
  costComponents: 500,
  salesForecasts: 512,
  supplyPlans: 512,
  capabilities: 100,
  familyIdLength: 256,
  costComponentIdLength: 256,
  costComponentNameLength: 512,
  costComponentUnitLength: 128,
  maximumQuantity: Number.MAX_SAFE_INTEGER
} as const);
