import type { MajikMoney } from "@thezelijah/majik-money";
import type {
  MajikSKUBaseMetadata,
  MajikSKUInit,
  MajikSKUSettings,
  MajikSKUUpdate
} from "@thezelijah/majik-sku/majik-sku";
import type {
  MajikSKUCapability
} from "@thezelijah/majik-sku/capabilities";
import type { ProductStatus, ProductType, ProductVisibility } from "../constants/product.js";
import type { ProductAttributes } from "../types/product-attributes.js";
import type { ProductId } from "../types/product-id.js";
import type { ProductMonth } from "../utils/months.js";

/** Minimum quantity and price for one order-line price tier. */
export interface ProductPriceTier {
  readonly minimumQuantity: number;
  readonly unitPrice: MajikMoney;
}

/** Base price, optional comparison price, and optional order-line tiers. */
export interface ProductPricing {
  readonly basePrice: MajikMoney;
  readonly compareAtPrice?: MajikMoney;
  readonly tiers?: readonly ProductPriceTier[];
}

/** One caller-defined cost component; subtotals are derived, not persisted. */
export interface ProductCostComponent {
  readonly id: string;
  readonly name: string;
  readonly unitCost: MajikMoney;
  readonly quantity: number;
  readonly unit?: string;
}

/** Fields that may change on an existing component; its caller-owned ID is stable. */
export type ProductCostComponentUpdate = Omit<
  Partial<Pick<ProductCostComponent, "name" | "unitCost" | "quantity" | "unit">>,
  "unit"
> & {
  /** Explicit undefined removes the optional unit label. */
  readonly unit?: string | undefined;
};

/** Cost configuration owned by a product. */
export interface ProductCosting {
  readonly components: readonly ProductCostComponent[];
}

/** Product with no finite stock count. */
export interface UntrackedProductInventory {
  readonly tracking: "untracked";
}

/** Product with finite stock and optional backorder policy. */
export interface TrackedProductInventory {
  readonly tracking: "tracked";
  readonly onHand: number;
  readonly reserved: number;
  readonly allowBackorder: boolean;
  readonly backorderLimit?: number;
}

/** Discriminated inventory policy; aggregate stock transitions are exposed by MajikProduct. */
export type ProductInventory =
  | UntrackedProductInventory
  | TrackedProductInventory;

/** Monthly expected sales; quantities may be fractional and price is blended, not a tier quote. */
export interface ProductSalesForecast {
  readonly month: ProductMonth;
  readonly expectedUnits: number;
  readonly averageSellingPrice?: MajikMoney;
}

/** Monthly planned supply or production capacity; quantities may be fractional. */
export interface ProductSupplyPlan {
  readonly month: ProductMonth;
  readonly plannedUnits: number;
}

/** Separate, month-unique chronological sales forecasts and supply plans; neither represents actual inventory. */
export interface ProductPlanning {
  readonly salesForecasts: readonly ProductSalesForecast[];
  readonly supplyPlans: readonly ProductSupplyPlan[];
}

/** Explicit monetary scenario adjustments for one monthly projection. */
export interface ProductMonthlyProjectionAdjustments {
  /** Total discounts applied to the forecast month. */
  readonly discounts?: MajikMoney;
  /** Total modeled returns/refunds attributed to the forecast month. */
  readonly returns?: MajikMoney;
  /** Total commercial allowances or credits for the forecast month. */
  readonly allowances?: MajikMoney;
  /** Explicit operating expenses allocated to the forecast month. */
  readonly operatingExpenses?: MajikMoney;
  /** Explicit tax amount supplied by the consuming application; no tax rules are inferred. */
  readonly taxes?: MajikMoney;
}

/** Derived monthly scenario output. This is an estimate, never actual accounting data. */
export interface ProductMonthlyProjection {
  readonly kind: "estimate";
  readonly month: ProductMonth;
  readonly expectedUnits: number;
  /** Planned supply for this month, or null when no supply entry exists. */
  readonly plannedUnits: number | null;
  /** Positive expected demand not covered by a recorded supply plan, or null without a plan. */
  readonly supplyGapUnits: number | null;
  /** Effective blended/base selling price; absent when no sales forecast exists. */
  readonly averageSellingPrice?: MajikMoney;
  readonly grossRevenue: MajikMoney;
  readonly discounts: MajikMoney;
  readonly returns: MajikMoney;
  readonly allowances: MajikMoney;
  readonly netRevenue: MajikMoney;
  readonly projectedCOGS: MajikMoney;
  readonly grossProfit: MajikMoney;
  /** Decimal ratio; 0.25 represents 25%. */
  readonly grossMargin: number;
  readonly operatingExpenses: MajikMoney;
  readonly taxes: MajikMoney;
  readonly netProfit: MajikMoney;
}

/** Product metadata layered on MajikSKU's shared catalog metadata. */
export interface ProductMetadata<
  TType extends string = ProductType,
  TAttributes extends ProductAttributes = ProductAttributes
> extends MajikSKUBaseMetadata<TType> {
  /** Optional grouping identifier; this is not a parent-product relationship. */
  readonly familyId?: string;
  /** Typed, JSON-compatible domain attributes. */
  readonly attributes: TAttributes;
  readonly pricing: ProductPricing;
  readonly costing: ProductCosting;
  readonly inventory: ProductInventory;
  readonly planning: ProductPlanning;
}

/** Product-specific settings retain MajikSKU's common lifecycle and visibility behavior. */
export interface ProductSettings extends MajikSKUSettings<ProductStatus, ProductVisibility> {}

/** Initialization contract for a concrete MajikProduct instance. */
export interface MajikProductInit<
  TType extends string = ProductType,
  TId extends string = ProductId,
  TAttributes extends ProductAttributes = ProductAttributes,
  TCapability extends MajikSKUCapability = MajikSKUCapability
> extends MajikSKUInit<ProductMetadata<TType, TAttributes>, ProductSettings, TId> {
  /** Optional runtime capabilities; intentionally excluded from product JSON. */
  readonly capabilities?: readonly TCapability[];
}

/** Shallow product update contract, following MajikSKU update semantics. */
export interface MajikProductUpdate<
  TType extends string = ProductType,
  TAttributes extends ProductAttributes = ProductAttributes
> extends MajikSKUUpdate<ProductMetadata<TType, TAttributes>, ProductSettings> {}

/** Compact factory input; IDs and all capability keys remain caller-owned. */
export interface CreateMajikProductInput<
  TType extends string = ProductType,
  TId extends string = ProductId,
  TAttributes extends ProductAttributes = ProductAttributes,
  TCapability extends MajikSKUCapability = MajikSKUCapability
> {
  readonly id: TId;
  readonly name: string;
  readonly category: string;
  readonly type: TType;
  readonly price: MajikMoney;
  readonly familyId?: string;
  readonly attributes?: TAttributes;
  readonly sku?: string;
  readonly description?: string | ProductMetadata<TType, TAttributes>["description"];
  readonly photos?: readonly string[];
  readonly compareAtPrice?: MajikMoney;
  readonly priceTiers?: readonly ProductPriceTier[];
  readonly costing?: ProductCosting;
  readonly inventory?: ProductInventory;
  readonly planning?: ProductPlanning;
  readonly status?: ProductStatus;
  readonly visibility?: ProductVisibility;
  readonly system?: ProductSettings["system"];
  readonly slug?: string;
  readonly timestamp?: string;
  readonly last_update?: string;
  readonly capabilities?: readonly TCapability[];
}
