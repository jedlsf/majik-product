import type { ProductMetadata } from "../contracts/product-domain.js";
import type { ProductMetadataJSON } from "../contracts/product-serialization.js";
import type { ProductAttributes } from "../types/product-attributes.js";
import { cloneProductData } from "../utils/clone-product-data.js";
import { serializeProductMoney } from "./product-money.js";

/** Explicitly project every known product-owned money field into its V1 DTO. */
export function serializeProductMetadata<
  TType extends string,
  TAttributes extends ProductAttributes
>(
  metadata: ProductMetadata<TType, TAttributes>
): ProductMetadataJSON<TType, TAttributes> {
  const pricing = metadata.pricing;
  const costing = metadata.costing;
  const planning = metadata.planning;

  return {
    category: metadata.category,
    type: metadata.type,
    description: cloneProductData(metadata.description),
    ...(metadata.sku === undefined ? {} : { sku: metadata.sku }),
    ...(metadata.photos === undefined ? {} : { photos: cloneProductData(metadata.photos) }),
    ...(metadata.familyId === undefined ? {} : { familyId: metadata.familyId }),
    attributes: cloneProductData(metadata.attributes),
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
    inventory: cloneProductData(metadata.inventory),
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
