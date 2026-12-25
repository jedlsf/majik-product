import type { MajikMoneyJSON } from "@thezelijah/majik-money";
import type { MAJIK_SKU_BASE_SCHEMA_VERSION } from "@thezelijah/majik-sku/majik-sku";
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
import type { MAJIK_PRODUCT_SCHEMA_VERSION } from "../constants/product.js";

/** Canonical MajikMoney wire value: an integer minor-unit string and known currency. */
export interface MajikProductMoneyJSON extends MajikMoneyJSON {
  readonly __type: "MajikMoney";
  readonly amount: string;
  readonly currency: string;
}

/** Wire representation of a quantity tier with its price encoded as a Money DTO. */
export interface ProductPriceTierJSON extends Omit<ProductPriceTier, "unitPrice"> {
  readonly unitPrice: MajikProductMoneyJSON;
}

/** Wire representation of product pricing with Money DTO values. */
export interface ProductPricingJSON extends Omit<ProductPricing, "basePrice" | "compareAtPrice" | "tiers"> {
  readonly basePrice: MajikProductMoneyJSON;
  readonly compareAtPrice?: MajikProductMoneyJSON;
  readonly tiers?: readonly ProductPriceTierJSON[];
}

/** Wire representation of one cost component with a serialized Money value. */
export interface ProductCostComponentJSON extends Omit<ProductCostComponent, "unitCost"> {
  readonly unitCost: MajikProductMoneyJSON;
}

/** Wire representation of the product cost-component collection. */
export interface ProductCostingJSON extends Omit<ProductCosting, "components"> {
  readonly components: readonly ProductCostComponentJSON[];
}

/** Wire representation of one monthly forecast with an optional Money DTO price. */
export interface ProductSalesForecastJSON extends Omit<ProductSalesForecast, "averageSellingPrice"> {
  readonly averageSellingPrice?: MajikProductMoneyJSON;
}

/** Wire representation of one monthly planned supply quantity. */
export interface ProductSupplyPlanJSON extends ProductSupplyPlan {}

/** Wire representation of the separate monthly forecast and supply collections. */
export interface ProductPlanningJSON extends Omit<ProductPlanning, "salesForecasts" | "supplyPlans"> {
  readonly salesForecasts: readonly ProductSalesForecastJSON[];
  readonly supplyPlans: readonly ProductSupplyPlanJSON[];
}

/** Readonly product metadata DTO used inside the V1 JSON envelope. */
export interface ProductMetadataJSON<
  TType extends string = ProductType,
  TAttributes extends ProductAttributes = ProductAttributes
> {
  readonly sku?: string;
  readonly category: string;
  readonly type: TType;
  readonly description: Readonly<ProductMetadata<TType, TAttributes>["description"]>;
  readonly photos?: readonly string[];
  readonly familyId?: string;
  readonly attributes: Readonly<TAttributes>;
  readonly pricing: ProductPricingJSON;
  readonly costing: ProductCostingJSON;
  readonly inventory: ProductInventory;
  readonly planning: ProductPlanningJSON;
}

/** Readonly V1 settings projection; all nested settings are readonly as well. */
export interface ProductSettingsJSON {
  readonly status: ProductSettings["status"];
  readonly visibility: ProductSettings["visibility"];
  readonly system?: Readonly<NonNullable<ProductSettings["system"]>>;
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
  readonly metadata: ProductMetadataJSON<TType, TAttributes>;
  readonly settings: ProductSettingsJSON;
};
