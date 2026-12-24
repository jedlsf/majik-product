import { MajikMoney } from "@thezelijah/majik-money";
import { cloneProductData } from "../utils/clone-product-data.js";
import { isPlainRecord } from "@thezelijah/majik-sku";
import type {
  MajikSKUCapability
} from "@thezelijah/majik-sku/capabilities";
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

function snapshotFactoryInput<
  TType extends string,
  TId extends string,
  TAttributes extends ProductAttributes,
  TCapability extends MajikSKUCapability
>(
  input: CreateMajikProductInput<TType, TId, TAttributes, TCapability>
): Omit<CreateMajikProductInput<TType, TId, TAttributes, TCapability>, "capabilities"> {
  const data: Record<string, unknown> = {};
  for (const key of Reflect.ownKeys(input)) {
    if (key === "capabilities") continue;
    if (typeof key !== "string") throw new TypeError("Product factory input cannot contain symbol properties.");
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (descriptor === undefined || !descriptor.enumerable) continue;
    if (!("value" in descriptor)) throw new TypeError("Product factory input properties must be data properties.");
    Object.defineProperty(data, key, {
      value: descriptor.value,
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  return cloneProductData(data) as Omit<CreateMajikProductInput<TType, TId, TAttributes, TCapability>, "capabilities">;
}

function readCapabilitiesFromInput<TCapability extends MajikSKUCapability>(
  input: object
): readonly TCapability[] | undefined {
  const descriptor = Object.getOwnPropertyDescriptor(input, "capabilities");
  if (descriptor === undefined) return undefined;
  if (!("value" in descriptor)) throw new TypeError("capabilities must be a data property.");
  return readCapabilities<TCapability>(descriptor.value);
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
  const TType extends string = string,
  TId extends string = ProductId,
  TAttributes extends ProductAttributes = ProductAttributes,
  TCapability extends MajikSKUCapability = MajikSKUCapability
>(
  input: CreateMajikProductInput<TType, TId, TAttributes, TCapability>
): MajikProduct<TType, TId, TAttributes, TCapability> {
  if (!isPlainRecord(input)) throw new TypeError("product factory input must be a plain object.");
  const safeInput = snapshotFactoryInput(input);

  if (!(safeInput.price instanceof MajikMoney)) {
    throw new TypeError("price must be a MajikMoney instance.");
  }

  const description =
    typeof safeInput.description === "string"
      ? { text: safeInput.description }
      : safeInput.description === undefined
        ? { text: safeInput.name }
        : cloneProductData(safeInput.description);

  const metadata: ProductMetadata<TType, TAttributes> = {
    category: safeInput.category,
    type: safeInput.type,
    description,
    ...(safeInput.sku === undefined ? {} : { sku: safeInput.sku }),
    ...(safeInput.photos === undefined ? {} : { photos: cloneProductData(safeInput.photos) }),
    ...(safeInput.familyId === undefined ? {} : { familyId: safeInput.familyId }),
    attributes: safeInput.attributes === undefined ? ({} as TAttributes) : cloneProductData(safeInput.attributes),
    pricing: {
      basePrice: safeInput.price,
      ...(safeInput.compareAtPrice === undefined ? {} : { compareAtPrice: safeInput.compareAtPrice }),
      ...(safeInput.priceTiers === undefined ? {} : { tiers: cloneProductData(safeInput.priceTiers) })
    },
    costing: safeInput.costing === undefined
      ? { components: [] }
      : cloneProductData(safeInput.costing),
    inventory: safeInput.inventory === undefined
      ? { tracking: "untracked" }
      : cloneProductData(safeInput.inventory),
    planning: safeInput.planning === undefined
      ? { salesForecasts: [], supplyPlans: [] }
      : cloneProductData(safeInput.planning)
  };

  const settings: ProductSettings = {
    status: safeInput.status ?? ProductStatus.DRAFT,
    visibility: safeInput.visibility ?? ProductVisibility.PRIVATE,
    ...(safeInput.system === undefined ? {} : { system: cloneProductData(safeInput.system) })
  };

  const capabilities = readCapabilities<TCapability>(input.capabilities);
  const init: MajikProductInit<TType, TId, TAttributes, TCapability> = {
    id: input.id,
    name: safeInput.name,
    metadata,
    settings,
    ...(safeInput.slug === undefined ? {} : { slug: safeInput.slug }),
    ...(safeInput.timestamp === undefined ? {} : { timestamp: safeInput.timestamp }),
    ...(safeInput.last_update === undefined ? {} : { last_update: safeInput.last_update }),
    ...(capabilities === undefined ? {} : { capabilities })
  };

  return new MajikProduct(init);
}

/** Concise factory alias for consumers who prefer a shorter name. */
export const createProduct = createMajikProduct;
