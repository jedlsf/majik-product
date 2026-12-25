import { CURRENCIES, MajikMoney } from "@thezelijah/majik-money";
import type { MajikMoneyJSON } from "@thezelijah/majik-money";
import {
  assertSafeDataGraph,
  isPlainRecord,
  MAJIK_SKU_SECURITY_LIMITS,
  utf8ByteLength
} from "@thezelijah/majik-sku";
import { MAJIK_SKU_BASE_SCHEMA_VERSION } from "@thezelijah/majik-sku/majik-sku";
import {
  MAJIK_PRODUCT_LIMITS,
  MAJIK_PRODUCT_SCHEMA_VERSION
} from "../constants/product.js";
import { MajikProduct } from "../majik-product.js";
import type { MajikSKUCapability } from "@thezelijah/majik-sku/capabilities";
import type {
  MajikProductInit,
  ProductCostComponent,
  ProductCosting,
  ProductInventory,
  ProductMetadata,
  ProductPlanning,
  ProductPriceTier,
  ProductPricing,
  ProductSalesForecast,
  ProductSettings,
  ProductSupplyPlan
} from "../contracts/product-domain.js";
import { assertProductMonth } from "../utils/months.js";
import { assertProductId } from "../types/product-id.js";
import type { ProductAttributes } from "../types/product-attributes.js";
import type { ProductId } from "../types/product-id.js";

const ROOT_KEYS = [
  "schemaVersion",
  "baseSchemaVersion",
  "__type",
  "__object",
  "id",
  "slug",
  "name",
  "category",
  "type",
  "status",
  "timestamp",
  "last_update",
  "metadata",
  "settings"
] as const;

const METADATA_KEYS = [
  "sku",
  "category",
  "type",
  "description",
  "photos",
  "familyId",
  "attributes",
  "pricing",
  "costing",
  "inventory",
  "planning"
] as const;

function fail(field: string, expectation: string): never {
  throw new TypeError(field + " " + expectation + ".");
}

/** Inspect an exact plain-record contract without invoking getters. */
function readRecord(
  value: unknown,
  field: string,
  allowedKeys: readonly string[],
  requiredKeys: readonly string[]
): Record<string, unknown> {
  if (!isPlainRecord(value)) fail(field, "must be a plain object");

  let keys: PropertyKey[];
  try {
    keys = Reflect.ownKeys(value);
  } catch {
    fail(field, "contains unreadable properties");
  }
  if (keys.length > MAJIK_SKU_SECURITY_LIMITS.objectProperties) {
    fail(field, "exceeds the maximum property count");
  }

  const allowed = new Set(allowedKeys);
  const output: Record<string, unknown> = Object.create(null) as Record<string, unknown>;

  for (const key of keys) {
    if (typeof key !== "string" || !allowed.has(key)) {
      fail(field, "contains an unsupported property " + String(key));
    }
    let descriptor: PropertyDescriptor | undefined;
    try {
      descriptor = Object.getOwnPropertyDescriptor(value, key);
    } catch {
      fail(field + "." + key, "cannot be inspected safely");
    }
    if (descriptor === undefined || !descriptor.enumerable || !("value" in descriptor)) {
      fail(field + "." + key, "must be an enumerable own data property");
    }
    if (descriptor.value === undefined) {
      fail(field + "." + key, "must not be undefined");
    }
    Object.defineProperty(output, key, {
      value: descriptor.value,
      enumerable: true,
      configurable: true,
      writable: true
    });
  }

  for (const key of requiredKeys) {
    if (!Object.prototype.hasOwnProperty.call(output, key)) {
      fail(field + "." + key, "is required");
    }
  }
  return output;
}

/** Read a bounded dense array by own data descriptors only. */
function readArray<TValue>(
  value: unknown,
  field: string,
  maximum: number,
  parseEntry: (entry: unknown, entryField: string) => TValue
): TValue[] {
  let array = false;
  try {
    array = Array.isArray(value);
  } catch {
    fail(field, "cannot be inspected safely");
  }
  if (!array) fail(field, "must be an array");

  let lengthDescriptor: PropertyDescriptor | undefined;
  try {
    lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
  } catch {
    fail(field, "has an unreadable length");
  }
  const length: unknown = lengthDescriptor?.value;
  if (
    typeof length !== "number" ||
    !Number.isSafeInteger(length) ||
    length < 0 ||
    length > maximum
  ) {
    fail(field, "exceeds the maximum of " + maximum + " entries");
  }

  let keys: PropertyKey[];
  try {
    keys = Reflect.ownKeys(value);
  } catch {
    fail(field, "contains unreadable properties");
  }
  for (const key of keys) {
    if (key === "length") continue;
    if (
      typeof key !== "string" ||
      !/^(0|[1-9][0-9]*)$/.test(key) ||
      Number(key) >= length
    ) {
      fail(field, "contains an unsupported array property");
    }
  }

  const output: TValue[] = [];
  for (let index = 0; index < length; index += 1) {
    let descriptor: PropertyDescriptor | undefined;
    try {
      descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    } catch {
      fail(field + "[" + index + "]", "cannot be inspected safely");
    }
    if (descriptor === undefined || !descriptor.enumerable || !("value" in descriptor)) {
      fail(field + "[" + index + "]", "must be an enumerable own data property");
    }
    output.push(parseEntry(descriptor.value, field + "[" + index + "]"));
  }
  return output;
}

function readString(record: Record<string, unknown>, key: string, field: string): string {
  const value = record[key];
  if (typeof value !== "string") fail(field + "." + key, "must be a string");
  return value;
}

function readFiniteNumber(record: Record<string, unknown>, key: string, field: string): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(field + "." + key, "must be a finite number");
  }
  return value;
}

function assertJsonValue(
  value: unknown,
  field: string,
  ancestors: WeakSet<object>,
  depth: number
): void {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  ) return;
  if (typeof value !== "object") fail(field, "must contain only JSON values");
  if (depth > MAJIK_SKU_SECURITY_LIMITS.objectNesting) {
    fail(field, "exceeds the maximum nesting depth");
  }
  if (ancestors.has(value)) fail(field, "contains a circular reference");

  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      readArray(value, field, MAJIK_SKU_SECURITY_LIMITS.objectProperties, (entry, entryField) => {
        assertJsonValue(entry, entryField, ancestors, depth + 1);
        return undefined;
      });
      return;
    }
    if (!isPlainRecord(value)) fail(field, "must contain only plain JSON objects");
    let keys: PropertyKey[];
    try {
      keys = Reflect.ownKeys(value);
    } catch {
      fail(field, "contains unreadable properties");
    }
    if (keys.length > MAJIK_SKU_SECURITY_LIMITS.objectProperties) {
      fail(field, "exceeds the maximum object property count");
    }
    for (const key of keys) {
      if (typeof key !== "string") fail(field, "cannot contain symbol keys");
      let descriptor: PropertyDescriptor | undefined;
      try {
        descriptor = Object.getOwnPropertyDescriptor(value, key);
      } catch {
        fail(field + "." + key, "cannot be inspected safely");
      }
      if (descriptor === undefined || !descriptor.enumerable || !("value" in descriptor)) {
        fail(field + "." + key, "must be an enumerable own data property");
      }
      assertJsonValue(descriptor.value, field + "." + key, ancestors, depth + 1);
    }
  } finally {
    ancestors.delete(value);
  }
}

function parseMoney(value: unknown, field: string): MajikMoney {
  const record = readRecord(
    value,
    field,
    ["__type", "amount", "currency"],
    ["__type", "amount", "currency"]
  );
  if (record.__type !== "MajikMoney") fail(field + ".__type", "must equal MajikMoney");

  const amount = readString(record, "amount", field);
  if (!/^(0|-?[1-9][0-9]*)$/.test(amount)) {
    fail(field + ".amount", "must be a canonical integer string in minor units");
  }
  const currency = readString(record, "currency", field);
  if (!Object.prototype.hasOwnProperty.call(CURRENCIES, currency)) {
    fail(field + ".currency", "is not a supported MajikMoney currency");
  }

  const moneyJSON: MajikMoneyJSON = {
    __type: "MajikMoney",
    amount,
    currency
  };
  try {
    return MajikMoney.parseFromJSON(moneyJSON);
  } catch {
    fail(field, "is not a valid MajikMoney value");
  }
}

function parseDescription(value: unknown): ProductMetadata["description"] {
  const field = "metadata.description";
  const record = readRecord(value, field, ["text", "html", "seo"], ["text"]);
  const description: ProductMetadata["description"] = {
    text: readString(record, "text", field),
    ...(record.html === undefined ? {} : { html: readString(record, "html", field) }),
    ...(record.seo === undefined ? {} : { seo: readString(record, "seo", field) })
  };
  return description;
}

function parsePhotos(value: unknown): readonly string[] {
  return readArray(value, "metadata.photos", MAJIK_SKU_SECURITY_LIMITS.photoEntries, (entry, field) => {
    if (typeof entry !== "string") fail(field, "must be a string");
    return entry;
  });
}

function parseAttributes(value: unknown): ProductAttributes {
  if (!isPlainRecord(value)) fail("metadata.attributes", "must be a plain object");
  assertJsonValue(value, "metadata.attributes", new WeakSet<object>(), 1);
  return value as ProductAttributes;
}

function parsePricing(value: unknown): ProductPricing {
  const field = "metadata.pricing";
  const record = readRecord(value, field, ["basePrice", "compareAtPrice", "tiers"], ["basePrice"]);
  const tiers = record.tiers === undefined
    ? undefined
    : readArray(record.tiers, field + ".tiers", MAJIK_PRODUCT_LIMITS.priceTiers, (entry, entryField) => {
      const tier = readRecord(entry, entryField, ["minimumQuantity", "unitPrice"], ["minimumQuantity", "unitPrice"]);
      return {
        minimumQuantity: readFiniteNumber(tier, "minimumQuantity", entryField),
        unitPrice: parseMoney(tier.unitPrice, entryField + ".unitPrice")
      } satisfies ProductPriceTier;
    });

  return {
    basePrice: parseMoney(record.basePrice, field + ".basePrice"),
    ...(record.compareAtPrice === undefined ? {} : {
      compareAtPrice: parseMoney(record.compareAtPrice, field + ".compareAtPrice")
    }),
    ...(tiers === undefined ? {} : { tiers })
  };
}

function parseCosting(value: unknown): ProductCosting {
  const field = "metadata.costing";
  const record = readRecord(value, field, ["components"], ["components"]);
  const components: ProductCostComponent[] = readArray(
    record.components,
    field + ".components",
    MAJIK_PRODUCT_LIMITS.costComponents,
    (entry, entryField) => {
      const component = readRecord(
        entry,
        entryField,
        ["id", "name", "unitCost", "quantity", "unit"],
        ["id", "name", "unitCost", "quantity"]
      );
      return {
        id: readString(component, "id", entryField),
        name: readString(component, "name", entryField),
        unitCost: parseMoney(component.unitCost, entryField + ".unitCost"),
        quantity: readFiniteNumber(component, "quantity", entryField),
        ...(component.unit === undefined ? {} : { unit: readString(component, "unit", entryField) })
      };
    }
  );
  return { components };
}

function parseInventory(value: unknown): ProductInventory {
  const base = readRecord(
    value,
    "metadata.inventory",
    ["tracking", "onHand", "reserved", "allowBackorder", "backorderLimit"],
    ["tracking"]
  );
  const tracking = readString(base, "tracking", "metadata.inventory");
  if (tracking === "untracked") {
    if (Object.keys(base).length !== 1) fail("metadata.inventory", "contains fields unsupported for untracked inventory");
    return { tracking: "untracked" };
  }
  if (tracking !== "tracked") fail("metadata.inventory.tracking", "must be tracked or untracked");
  if (
    typeof base.allowBackorder !== "boolean"
  ) fail("metadata.inventory.allowBackorder", "must be a boolean");

  return {
    tracking: "tracked",
    onHand: readFiniteNumber(base, "onHand", "metadata.inventory"),
    reserved: readFiniteNumber(base, "reserved", "metadata.inventory"),
    allowBackorder: base.allowBackorder,
    ...(base.backorderLimit === undefined ? {} : {
      backorderLimit: readFiniteNumber(base, "backorderLimit", "metadata.inventory")
    })
  };
}

function parsePlanning(value: unknown): ProductPlanning {
  const field = "metadata.planning";
  const record = readRecord(value, field, ["salesForecasts", "supplyPlans"], ["salesForecasts", "supplyPlans"]);
  const salesForecasts: ProductSalesForecast[] = readArray(
    record.salesForecasts,
    field + ".salesForecasts",
    MAJIK_PRODUCT_LIMITS.salesForecasts,
    (entry, entryField) => {
      const forecast = readRecord(
        entry,
        entryField,
        ["month", "expectedUnits", "averageSellingPrice"],
        ["month", "expectedUnits"]
      );
      return {
        month: assertProductMonth(readString(forecast, "month", entryField)),
        expectedUnits: readFiniteNumber(forecast, "expectedUnits", entryField),
        ...(forecast.averageSellingPrice === undefined ? {} : {
          averageSellingPrice: parseMoney(forecast.averageSellingPrice, entryField + ".averageSellingPrice")
        })
      };
    }
  );
  const supplyPlans: ProductSupplyPlan[] = readArray(
    record.supplyPlans,
    field + ".supplyPlans",
    MAJIK_PRODUCT_LIMITS.supplyPlans,
    (entry, entryField) => {
      const plan = readRecord(entry, entryField, ["month", "plannedUnits"], ["month", "plannedUnits"]);
      return {
        month: assertProductMonth(readString(plan, "month", entryField)),
        plannedUnits: readFiniteNumber(plan, "plannedUnits", entryField)
      };
    }
  );
  return { salesForecasts, supplyPlans };
}

function parseSettings(value: unknown): ProductSettings {
  const record = readRecord(
    value,
    "settings",
    ["status", "visibility", "system"],
    ["status", "visibility"]
  );
  let system: ProductSettings["system"];
  if (record.system !== undefined) {
    const systemRecord = readRecord(
      record.system,
      "settings.system",
      ["isRestricted", "restrictedUntil"],
      ["isRestricted"]
    );
    if (typeof systemRecord.isRestricted !== "boolean") {
      fail("settings.system.isRestricted", "must be a boolean");
    }
    system = {
      isRestricted: systemRecord.isRestricted,
      ...(systemRecord.restrictedUntil === undefined ? {} : {
        restrictedUntil: readString(systemRecord, "restrictedUntil", "settings.system")
      })
    };
  }
  return {
    status: readString(record, "status", "settings") as ProductSettings["status"],
    visibility: readString(record, "visibility", "settings") as ProductSettings["visibility"],
    ...(system === undefined ? {} : { system })
  };
}

function parseMetadata(value: unknown): ProductMetadata<string, ProductAttributes> {
  const record = readRecord(
    value,
    "metadata",
    METADATA_KEYS,
    ["category", "type", "description", "attributes", "pricing", "costing", "inventory", "planning"]
  );
  return {
    category: readString(record, "category", "metadata"),
    type: readString(record, "type", "metadata"),
    description: parseDescription(record.description),
    ...(record.sku === undefined ? {} : { sku: readString(record, "sku", "metadata") }),
    ...(record.photos === undefined ? {} : { photos: parsePhotos(record.photos) }),
    ...(record.familyId === undefined ? {} : { familyId: readString(record, "familyId", "metadata") }),
    attributes: parseAttributes(record.attributes),
    pricing: parsePricing(record.pricing),
    costing: parseCosting(record.costing),
    inventory: parseInventory(record.inventory),
    planning: parsePlanning(record.planning)
  };
}

function parseEnvelope(input: unknown): MajikProduct<string, ProductId, ProductAttributes> {
  let safeGraphChecked = false;
  try {
    assertSafeDataGraph(input, "MajikProduct JSON");
    safeGraphChecked = true;
  } catch {
    fail("MajikProduct JSON", "is not a bounded, accessor-free JSON data graph");
  }
  if (!safeGraphChecked) fail("MajikProduct JSON", "could not be inspected safely");

  const root = readRecord(input, "MajikProduct JSON", ROOT_KEYS, ROOT_KEYS);
  if (root.schemaVersion !== MAJIK_PRODUCT_SCHEMA_VERSION) {
    fail("schemaVersion", "is unsupported; expected " + MAJIK_PRODUCT_SCHEMA_VERSION);
  }
  if (root.baseSchemaVersion !== MAJIK_SKU_BASE_SCHEMA_VERSION) {
    fail("baseSchemaVersion", "is unsupported; expected " + MAJIK_SKU_BASE_SCHEMA_VERSION);
  }
  if (root.__type !== "MajikProduct") fail("__type", "must equal MajikProduct");
  if (root.__object !== "json") fail("__object", "must equal json");

  const metadata = parseMetadata(root.metadata);
  const settings = parseSettings(root.settings);

  const id = assertProductId(readString(root, "id", "MajikProduct JSON"));
  const name = readString(root, "name", "MajikProduct JSON");
  const slug = readString(root, "slug", "MajikProduct JSON");
  const category = readString(root, "category", "MajikProduct JSON");
  const type = readString(root, "type", "MajikProduct JSON");
  const status = readString(root, "status", "MajikProduct JSON");
  const timestamp = readString(root, "timestamp", "MajikProduct JSON");
  const lastUpdate = readString(root, "last_update", "MajikProduct JSON");

  if (metadata.category !== category) fail("category", "does not match metadata.category");
  if (metadata.type !== type) fail("type", "does not match metadata.type");
  if (settings.status !== status) fail("status", "does not match settings.status");

  const init: MajikProductInit<string, ProductId, ProductAttributes> = {
    id,
    name,
    slug,
    timestamp,
    last_update: lastUpdate,
    metadata,
    settings
  };
  return new MajikProduct<string, ProductId, ProductAttributes>(init);
}

/** Parse a MajikProduct V1 JSON string or plain data object. */
export function parseMajikProductJSON(input: string | unknown): MajikProduct<string, ProductId, ProductAttributes> {
  let parsed: unknown = input;
  if (typeof input === "string") {
    if (utf8ByteLength(input) > MAJIK_SKU_SECURITY_LIMITS.aggregatePayloadBytes) {
      fail("MajikProduct JSON", "exceeds the maximum aggregate payload size");
    }
    try {
      parsed = JSON.parse(input) as unknown;
    } catch {
      fail("MajikProduct JSON", "is not valid JSON text");
    }
  }
  return parseEnvelope(parsed);
}

/** Alias for the package's conventional parse-from-JSON entry point. */
export function parseFromJSON(input: string | unknown): MajikProduct<string, ProductId, ProductAttributes> {
  return parseMajikProductJSON(input);
}

/** Serialize one valid MajikProduct through its V1 JSON projection. */
export function serializeMajikProduct<
  TType extends string,
  TId extends string,
  TAttributes extends ProductAttributes,
  TCapability extends MajikSKUCapability
>(
  product: MajikProduct<TType, TId, TAttributes, TCapability>,
  space?: string | number
): string {
  if (!(product instanceof MajikProduct)) {
    throw new TypeError("product must be a MajikProduct instance.");
  }
  return product.serialize(space);
}
