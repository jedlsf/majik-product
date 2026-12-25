import type { MajikMoneyJSON } from "@thezelijah/majik-money";
import { MAJIK_SKU_BASE_SCHEMA_VERSION } from "@thezelijah/majik-sku/majik-sku";
import type {
  ProductCostComponent,
  ProductCosting,
  ProductInventory,
  ProductMetadata,
  ProductPlanning,
  ProductPriceTier,
  ProductPricing,
  ProductSalesForecast,
  ProductSupplyPlan,
  ProductSettings
} from "./product-domain.js";
import type { ProductAttributes } from "../types/product-attributes.js";
import type { ProductId } from "../types/product-id.js";
import type { ProductType } from "../constants/product.js";
import { MAJIK_PRODUCT_SCHEMA_VERSION } from "../constants/product.js";

/**
 * Deep-readonly projection for the product wire DTO. Primitive and branded
 * primitive values are preserved instead of recursively mapping their members.
 */
type ProductDeepReadonly<T> =
  T extends string | number | boolean | bigint | symbol | null | undefined
    ? T
    : T extends readonly (infer TItem)[]
      ? readonly ProductDeepReadonly<TItem>[]
      : T extends object
        ? { readonly [TKey in keyof T]: ProductDeepReadonly<T[TKey]> }
        : T;

/** Canonical MajikMoney wire value: an integer minor-unit string and known currency. */
export interface MajikProductMoneyJSON extends MajikMoneyJSON {
  readonly __type: "MajikMoney";
  readonly amount: string;
  readonly currency: string;
}

export interface ProductPriceTierJSON extends Omit<ProductPriceTier, "unitPrice"> {
  readonly unitPrice: MajikProductMoneyJSON;
}

export interface ProductPricingJSON extends Omit<ProductPricing, "basePrice" | "compareAtPrice" | "tiers"> {
  readonly basePrice: MajikProductMoneyJSON;
  readonly compareAtPrice?: MajikProductMoneyJSON;
  readonly tiers?: readonly ProductPriceTierJSON[];
}

export interface ProductCostComponentJSON extends Omit<ProductCostComponent, "unitCost"> {
  readonly unitCost: MajikProductMoneyJSON;
}

export interface ProductCostingJSON extends Omit<ProductCosting, "components"> {
  readonly components: readonly ProductCostComponentJSON[];
}

export interface ProductSalesForecastJSON extends Omit<ProductSalesForecast, "averageSellingPrice"> {
  readonly averageSellingPrice?: MajikProductMoneyJSON;
}

export interface ProductSupplyPlanJSON extends ProductSupplyPlan {}

export interface ProductPlanningJSON extends Omit<ProductPlanning, "salesForecasts" | "supplyPlans"> {
  readonly salesForecasts: readonly ProductSalesForecastJSON[];
  readonly supplyPlans: readonly ProductSupplyPlanJSON[];
}

export interface ProductMetadataJSON<
  TType extends string = ProductType,
  TAttributes extends ProductAttributes = ProductAttributes
> extends Omit<ProductMetadata<TType, TAttributes>, "pricing" | "costing" | "planning"> {
  readonly pricing: ProductPricingJSON;
  readonly costing: ProductCostingJSON;
  readonly inventory: ProductInventory;
  readonly planning: ProductPlanningJSON;
}

/**
 * MajikProduct V1 wire envelope. Its schemaVersion is independent from the
 * MajikSKU-owned baseSchemaVersion retained from the inherited base projection.
 */
export type MajikProductJSON<
  TType extends string = ProductType,
  TId extends string = ProductId,
  TAttributes extends ProductAttributes = ProductAttributes
> = {
  readonly schemaVersion: typeof MAJIK_PRODUCT_SCHEMA_VERSION;
  readonly baseSchemaVersion: typeof MAJIK_SKU_BASE_SCHEMA_VERSION;
  readonly __type: "MajikProduct";
  readonly __object: "json";
  readonly id: TId;
  readonly slug: string;
  readonly name: string;
  readonly category: string;
  readonly type: TType;
  readonly status: ProductSettings["status"];
  readonly timestamp: string;
  readonly last_update: string;
  readonly metadata: ProductDeepReadonly<ProductMetadataJSON<TType, TAttributes>>;
  readonly settings: ProductDeepReadonly<ProductSettings>;
};
