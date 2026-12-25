import { isPlainRecord } from "@thezelijah/majik-sku";
import type { ProductMetadata, ProductSettings } from "../contracts/product-domain.js";
import type { ProductMetadataJSON } from "../contracts/product-serialization.js";
import type { ProductAttributes } from "../types/product-attributes.js";
import { cloneProductData } from "../utils/clone-product-data.js";
import { serializeProductMoney } from "./product-money.js";

function assertExactRecord(
  value: unknown,
  field: string,
  allowedKeys: readonly string[],
  requiredKeys: readonly string[]
): asserts value is Record<string, unknown> {
  if (!isPlainRecord(value)) {
    throw new TypeError(field + " must be a plain object.");
  }

  let keys: PropertyKey[];
  try {
    keys = Reflect.ownKeys(value);
  } catch {
    throw new TypeError(field + " cannot be inspected safely.");
  }

  const allowed = new Set(allowedKeys);
  for (const key of keys) {
    if (typeof key !== "string" || !allowed.has(key)) {
      throw new TypeError(field + " contains an unsupported property: " + String(key) + ".");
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
  }

  for (const key of requiredKeys) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      throw new TypeError(field + "." + key + " is required.");
    }
  }
}

function assertProductMetadataShape<
  TType extends string,
  TAttributes extends ProductAttributes
>(metadata: ProductMetadata<TType, TAttributes>): void {
  assertExactRecord(
    metadata,
    "metadata",
    [
      "sku", "category", "type", "description", "photos", "familyId",
      "attributes", "pricing", "costing", "inventory", "planning"
    ],
    ["category", "type", "description", "attributes", "pricing", "costing", "inventory", "planning"]
  );
  assertExactRecord(
    metadata.description,
    "metadata.description",
    ["text", "html", "seo"],
    ["text"]
  );
  assertExactRecord(
    metadata.pricing,
    "metadata.pricing",
    ["basePrice", "compareAtPrice", "tiers"],
    ["basePrice"]
  );

  for (const [index, tier] of (metadata.pricing.tiers ?? []).entries()) {
    assertExactRecord(
      tier,
      "metadata.pricing.tiers[" + index + "]",
      ["minimumQuantity", "unitPrice"],
      ["minimumQuantity", "unitPrice"]
    );
  }

  assertExactRecord(
    metadata.costing,
    "metadata.costing",
    ["components"],
    ["components"]
  );
  for (const [index, component] of metadata.costing.components.entries()) {
    assertExactRecord(
      component,
      "metadata.costing.components[" + index + "]",
      ["id", "name", "unitCost", "quantity", "unit"],
      ["id", "name", "unitCost", "quantity"]
    );
  }

  if (metadata.inventory.tracking === "untracked") {
    assertExactRecord(
      metadata.inventory,
      "metadata.inventory",
      ["tracking"],
      ["tracking"]
    );
  } else {
    assertExactRecord(
      metadata.inventory,
      "metadata.inventory",
      ["tracking", "onHand", "reserved", "allowBackorder", "backorderLimit"],
      ["tracking", "onHand", "reserved", "allowBackorder"]
    );
  }

  assertExactRecord(
    metadata.planning,
    "metadata.planning",
    ["salesForecasts", "supplyPlans"],
    ["salesForecasts", "supplyPlans"]
  );
  for (const [index, forecast] of metadata.planning.salesForecasts.entries()) {
    assertExactRecord(
      forecast,
      "metadata.planning.salesForecasts[" + index + "]",
      ["month", "expectedUnits", "averageSellingPrice"],
      ["month", "expectedUnits"]
    );
  }
  for (const [index, plan] of metadata.planning.supplyPlans.entries()) {
    assertExactRecord(
      plan,
      "metadata.planning.supplyPlans[" + index + "]",
      ["month", "plannedUnits"],
      ["month", "plannedUnits"]
    );
  }
}

/** Validate the settings shape before returning it in the product envelope. */
export function serializeProductSettings(settings: ProductSettings): ProductSettings {
  const copy = cloneProductData(settings);
  assertExactRecord(
    copy,
    "settings",
    ["status", "visibility", "system"],
    ["status", "visibility"]
  );
  const system: unknown = copy.system;
  if (system !== undefined) {
    assertExactRecord(
      system,
      "settings.system",
      ["isRestricted", "restrictedUntil"],
      ["isRestricted"]
    );
  }
  return copy;
}

/** Explicitly project every known product-owned money field into its V1 DTO. */
export function serializeProductMetadata<
  TType extends string,
  TAttributes extends ProductAttributes
>(
  metadata: ProductMetadata<TType, TAttributes>
): ProductMetadataJSON<TType, TAttributes> {
  const snapshot = cloneProductData(metadata);
  assertProductMetadataShape(snapshot);
  const pricing = snapshot.pricing;
  const costing = snapshot.costing;
  const planning = snapshot.planning;

  return {
    category: snapshot.category,
    type: snapshot.type,
    description: cloneProductData(snapshot.description),
    ...(snapshot.sku === undefined ? {} : { sku: snapshot.sku }),
    ...(snapshot.photos === undefined ? {} : { photos: cloneProductData(snapshot.photos) }),
    ...(snapshot.familyId === undefined ? {} : { familyId: snapshot.familyId }),
    attributes: cloneProductData(snapshot.attributes),
    pricing: {
      basePrice: serializeProductMoney(pricing.basePrice, "metadata.pricing.basePrice"),
      ...(pricing.compareAtPrice === undefined ? {} : {
        compareAtPrice: serializeProductMoney(pricing.compareAtPrice, "metadata.pricing.compareAtPrice")
      }),
      ...(pricing.tiers === undefined ? {} : {
        tiers: pricing.tiers.map((tier, index) => ({
          minimumQuantity: tier.minimumQuantity,
          unitPrice: serializeProductMoney(
            tier.unitPrice,
            "metadata.pricing.tiers[" + index + "].unitPrice"
          )
        }))
      })
    },
    costing: {
      components: costing.components.map((component, index) => ({
        id: component.id,
        name: component.name,
        unitCost: serializeProductMoney(
          component.unitCost,
          "metadata.costing.components[" + index + "].unitCost"
        ),
        quantity: component.quantity,
        ...(component.unit === undefined ? {} : { unit: component.unit })
      }))
    },
    inventory: cloneProductData(snapshot.inventory),
    planning: {
      salesForecasts: planning.salesForecasts.map((forecast, index) => ({
        month: forecast.month,
        expectedUnits: forecast.expectedUnits,
        ...(forecast.averageSellingPrice === undefined ? {} : {
          averageSellingPrice: serializeProductMoney(
            forecast.averageSellingPrice,
            "metadata.planning.salesForecasts[" + index + "].averageSellingPrice"
          )
        })
      })),
      supplyPlans: cloneProductData(planning.supplyPlans)
    }
  };
}
