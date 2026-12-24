import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertSafeDataGraph,
  isPlainRecord
} from "@thezelijah/majik-sku";
import type {
  MajikSKUCapability
} from "@thezelijah/majik-sku/capabilities";
import type { MajikSKUInit } from "@thezelijah/majik-sku/majik-sku";
import type {
  CreateMajikProductInput,
  MajikProductInit,
  ProductMetadata,
  ProductSettings
} from "../contracts/product-domain.js";
import { MAJIK_PRODUCT_LIMITS, ProductStatus, ProductVisibility } from "../constants/product.js";
import type { ProductAttributes } from "../types/product-attributes.js";
import type { ProductId } from "../types/product-id.js";
import { MajikProduct } from "../majik-product.js";

function cloneProductData<TValue>(value: TValue): TValue {
  if (value === null || typeof value !== "object") return value;
  if (value instanceof MajikMoney) return value;
  if (Array.isArray(value)) {
    const output: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (descriptor === undefined || !("value" in descriptor)) {
        throw new TypeError("Product factory arrays must contain only own data entries.");
      }
      output.push(cloneProductData(descriptor.value));
    }
    return output as TValue;
  }
  if (!isPlainRecord(value)) {
    throw new TypeError("Product factory data must contain only plain objects, arrays, primitives, or MajikMoney values.");
  }

  const output: Record<string, unknown> = {};
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string") throw new TypeError("Product factory data cannot contain symbol keys.");
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === undefined || !descriptor.enumerable) continue;
    if (!("value" in descriptor)) throw new TypeError("Product factory data properties must not be accessors.");
    Object.defineProperty(output, key, {
      value: cloneProductData(descriptor.value),
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  return output as TValue;
}

function readCapabilities<TCapability extends MajikSKUCapability>(
  value: unknown
): readonly TCapability[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new TypeError("capabilities must be an array.");
  const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
  const length = lengthDescriptor?.value;
  if (typeof length !== "number" || !Number.isSafeInteger(length) || length > MAJIK_PRODUCT_LIMITS.capabilities) {
    throw new TypeError("capabilities exceeds the maximum of " + MAJIK_PRODUCT_LIMITS.capabilities + " entries.");
  }
  const capabilities: TCapability[] = [];
  for (let index = 0; index < length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (descriptor === undefined || !("value" in descriptor)) {
      throw new TypeError("capabilities[" + index + "] must be an own data property.");
    }
    capabilities.push(descriptor.value as TCapability);
  }
  return capabilities;
}

/**
 * Create an independently sellable product with conservative draft/private
 * defaults. The supplied ID is retained; this factory never allocates IDs.
 */
export function createMajikProduct<
  TType extends string = string,
  TId extends string = ProductId,
  TAttributes extends ProductAttributes = ProductAttributes,
  TCapability extends MajikSKUCapability = MajikSKUCapability
>(
  input: CreateMajikProductInput<TType, TId, TAttributes, TCapability>
): MajikProduct<TType, TId, TAttributes, TCapability> {
  if (!isPlainRecord(input)) throw new TypeError("product factory input must be a plain object.");
  assertSafeDataGraph(input, "product factory input");

  if (!(input.price instanceof MajikMoney)) {
    throw new TypeError("price must be a MajikMoney instance.");
  }

  const description =
    typeof input.description === "string"
      ? { text: input.description }
      : input.description === undefined
        ? { text: input.name }
        : cloneProductData(input.description);

  const metadata: ProductMetadata<TType, TAttributes> = {
    category: input.category,
    type: input.type,
    description,
    ...(input.sku === undefined ? {} : { sku: input.sku }),
    ...(input.photos === undefined ? {} : { photos: cloneProductData(input.photos) }),
    ...(input.familyId === undefined ? {} : { familyId: input.familyId }),
    attributes: input.attributes === undefined ? ({} as TAttributes) : cloneProductData(input.attributes),
    pricing: {
      basePrice: input.price,
      ...(input.compareAtPrice === undefined ? {} : { compareAtPrice: input.compareAtPrice }),
      ...(input.priceTiers === undefined ? {} : { tiers: cloneProductData(input.priceTiers) })
    },
    costing: input.costing === undefined
      ? { components: [] }
      : cloneProductData(input.costing),
    inventory: input.inventory === undefined
      ? { tracking: "untracked" }
      : cloneProductData(input.inventory),
    planning: input.planning === undefined
      ? { salesForecasts: [], supplyPlans: [] }
      : cloneProductData(input.planning)
  };

  const settings: ProductSettings = {
    status: input.status ?? ProductStatus.DRAFT,
    visibility: input.visibility ?? ProductVisibility.PRIVATE,
    ...(input.system === undefined ? {} : { system: cloneProductData(input.system) })
  };

  const capabilities = readCapabilities<TCapability>(input.capabilities);
  const init: MajikProductInit<TType, TId, TAttributes, TCapability> = {
    id: input.id,
    name: input.name,
    metadata,
    settings,
    ...(input.slug === undefined ? {} : { slug: input.slug }),
    ...(input.timestamp === undefined ? {} : { timestamp: input.timestamp }),
    ...(input.last_update === undefined ? {} : { last_update: input.last_update }),
    ...(capabilities === undefined ? {} : { capabilities })
  };

  return new MajikProduct(init);
}

/** Concise factory alias for consumers who prefer a shorter name. */
export const createProduct = createMajikProduct;
