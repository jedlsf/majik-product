import { MajikMoney } from "@thezelijah/majik-money";
import {
  MajikSKU,
  MajikSKUValidationResult
} from "@thezelijah/majik-sku/majik-sku";
import type {
  MajikSKUBaseJSON,
  MajikSKUInit
} from "@thezelijah/majik-sku/majik-sku";
import { MajikSKUCapabilityRegistry } from "@thezelijah/majik-sku/capabilities";
import type { MajikSKUCapability } from "@thezelijah/majik-sku/capabilities";
import {
  isNonEmptyString,
  isPlainRecord,
  isWithinCharacterLimit,
  MAJIK_SKU_SECURITY_LIMITS,
  slugify
} from "@thezelijah/majik-sku";
import { MAJIK_PRODUCT_LIMITS, MAJIK_PRODUCT_SCHEMA_VERSION, ProductType } from "./constants/product.js";
import type { ProductId } from "./types/product-id.js";
import type { ProductAttributes } from "./types/product-attributes.js";
import { assertProductMonth } from "./utils/months.js";
import type { ProductMonth } from "./utils/months.js";
import type { MajikProductJSON } from "./contracts/product-serialization.js";
import type {
  MajikProductInit,
  MajikProductUpdate,
  ProductCostComponent,
  ProductCostComponentUpdate,
  ProductCosting,
  ProductInventory,
  ProductMetadata,
  ProductMonthlyProjection,
  ProductMonthlyProjectionAdjustments,
  ProductPlanning,
  ProductPriceTier,
  ProductPricing,
  ProductSalesForecast,
  ProductSettings,
  ProductSupplyPlan
} from "./contracts/product-domain.js";
import {
  normalizeProductPricing,
  selectUnitPrice
} from "./pricing/index.js";
import {
  calculateGrossMargin,
  calculateMarkupRatio,
  calculateUnitCost,
  calculateUnitProfit
} from "./costing/index.js";
import {
  adjustInventoryStock,
  fulfillInventoryStock,
  getAvailableQuantity,
  getBackorderedQuantity,
  getIsOutOfStock,
  releaseInventoryStock,
  reserveInventoryStock
} from "./inventory/index.js";
import {
  normalizeProductPlanning,
  normalizeSalesForecasts,
  normalizeSupplyPlans
} from "./planning/index.js";
import { calculateMonthlyProjection } from "./finance/index.js";
import { serializeProductMetadata, serializeProductSettings } from "./serialization/index.js";
import { validateProduct } from "./validation/product-validation.js";
import {
  assertSafeProductDataGraph,
  cloneProductData,
  createSafeProductDataProjection,
  readBoundedOwnDataArrayEntries
} from "./utils/clone-product-data.js";

type ProductInit<
  TType extends string,
  TId extends string,
  TAttributes extends ProductAttributes,
  TCapability extends MajikSKUCapability
> = MajikProductInit<TType, TId, TAttributes, TCapability>;

function readInitValue(init: object, key: string): unknown {
  let descriptor: PropertyDescriptor | undefined;
  try {
    descriptor = Object.getOwnPropertyDescriptor(init, key);
  } catch {
    throw new TypeError("init." + key + " cannot be inspected safely.");
  }
  if (descriptor === undefined || !("value" in descriptor)) {
    throw new TypeError("init." + key + " must be an own data property.");
  }
  return descriptor.value;
}

/** Lock a class-owned immutable instance field after base construction. */
function protectImmutableInstanceField(instance: object, key: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(instance, key);
  if (descriptor === undefined || !("value" in descriptor)) {
    throw new TypeError(key + " must be initialized as an own data property.");
  }
  Object.defineProperty(instance, key, {
    value: descriptor.value,
    enumerable: descriptor.enumerable ?? false,
    configurable: false,
    writable: false
  });
}

/**
 * MajikSKU's common validator expects its metadata graph to be JSON-safe.
 * MajikProduct keeps live MajikMoney objects, so pass the base constructor a
 * safe money-DTO projection and restore the typed live data after super().
 */
function createMajikSKUCompatibleInit<
  TType extends string,
  TId extends string,
  TAttributes extends ProductAttributes,
  TCapability extends MajikSKUCapability
>(
  init: ProductInit<TType, TId, TAttributes, TCapability>
): MajikSKUInit<ProductMetadata<TType, TAttributes>, ProductSettings, TId> {
  if (!isPlainRecord(init)) throw new TypeError("init must be a plain object.");

  const data: Record<string, unknown> = {};
  const fields = ["id", "name", "slug", "timestamp", "last_update", "metadata", "settings"] as const;
  for (const field of fields) {
    let descriptor: PropertyDescriptor | undefined;
    try {
      descriptor = Object.getOwnPropertyDescriptor(init, field);
    } catch {
      throw new TypeError("init." + field + " cannot be inspected safely.");
    }
    if (descriptor === undefined) continue;
    if (!("value" in descriptor)) throw new TypeError("init." + field + " must be a data property.");
    Object.defineProperty(data, field, {
      value: descriptor.value,
      enumerable: true,
      configurable: true,
      writable: true
    });
  }

  const projection = createSafeProductDataProjection(data, "MajikSKU initialization");
  if (!isPlainRecord(projection)) throw new TypeError("init must produce a safe MajikSKU initialization object.");
  return projection as unknown as MajikSKUInit<ProductMetadata<TType, TAttributes>, ProductSettings, TId>;
}

/** Shallow-merge own data properties while preserving MajikMoney domain values. */
function mergeProductData<TRecord extends object>(
  current: TRecord,
  patch: unknown,
  field: string
): TRecord {
  if (!isPlainRecord(current) || !isPlainRecord(patch)) {
    throw new TypeError(field + " must be a plain object.");
  }

  const merged: Record<string, unknown> = {};
  const copy = (source: object): void => {
    let keys: PropertyKey[];
    try {
      keys = Reflect.ownKeys(source);
    } catch {
      throw new TypeError(field + " contains unreadable properties.");
    }
    if (keys.length > MAJIK_SKU_SECURITY_LIMITS.objectProperties) {
      throw new TypeError(field + " exceeds the maximum property count.");
    }

    for (const key of keys) {
      if (typeof key !== "string") throw new TypeError(field + " cannot contain symbol properties.");
      let descriptor: PropertyDescriptor | undefined;
      try {
        descriptor = Object.getOwnPropertyDescriptor(source, key);
      } catch {
        throw new TypeError(field + " contains unreadable properties.");
      }
      if (descriptor === undefined || !descriptor.enumerable) continue;
      if (!("value" in descriptor)) throw new TypeError(field + "." + key + " must be a data property.");
      Object.defineProperty(merged, key, {
        value: descriptor.value,
        enumerable: true,
        configurable: true,
        writable: true
      });
    }
  };

  copy(current);
  copy(patch);
  return merged as TRecord;
}

/**
 * Product-domain extension of MajikSKU.
 *
 * One instance represents one independently sellable product or offer. Shared
 * SKU identity, descriptions, lifecycle, restrictions, and base JSON shape
 * remain owned by MajikSKU. Product updates use the same shallow-merge,
 * validation, timestamp, and rollback contract while allowing MajikMoney
 * instances in the product-owned metadata graph.
 */
export class MajikProduct<
  TType extends string = ProductType,
  TId extends string = ProductId,
  TAttributes extends ProductAttributes = ProductAttributes,
  TCapability extends MajikSKUCapability = MajikSKUCapability
> extends MajikSKU<ProductMetadata<TType, TAttributes>, ProductSettings, TId> {
  /** Runtime discriminator identifying this instance as a MajikProduct. */
  override readonly __type = "MajikProduct";

  /** Runtime-only capabilities; they are intentionally not part of product JSON. */
  readonly capabilities!: MajikSKUCapabilityRegistry<TCapability>;

  /**
   * Create a product from fully specified domain metadata and settings.
   * @param init Caller-supplied product identity, metadata, settings, and optional capabilities.
   * @throws TypeError when the initialization graph or product state is invalid or unsafe.
   */
  constructor(init: ProductInit<TType, TId, TAttributes, TCapability>) {
    super(createMajikSKUCompatibleInit(init));
    const initialMetadata = cloneProductData(
      readInitValue(init, "metadata")
    ) as ProductMetadata<TType, TAttributes>;
    this.metadata = {
      ...initialMetadata,
      pricing: normalizeProductPricing(initialMetadata.pricing),
      planning: normalizeProductPlanning(initialMetadata.planning)
    };
    this.settings = cloneProductData(readInitValue(init, "settings")) as ProductSettings;

    const capabilityRegistry = new MajikSKUCapabilityRegistry<TCapability>();
    Object.defineProperty(this, "capabilities", {
      value: capabilityRegistry,
      enumerable: true,
      configurable: false,
      writable: false
    });
    for (const field of ["id", "timestamp", "__type", "__object"] as const) {
      protectImmutableInstanceField(this, field);
    }

    const capabilitiesValue = (() => {
      try {
        const descriptor = Object.getOwnPropertyDescriptor(init, "capabilities");
        if (descriptor === undefined) return undefined;
        if (!("value" in descriptor)) throw new TypeError("init.capabilities must be a data property.");
        return descriptor.value;
      } catch (error) {
        if (error instanceof TypeError) throw error;
        throw new TypeError("init.capabilities cannot be inspected safely.");
      }
    })();

    if (capabilitiesValue !== undefined) {
      const capabilities = readBoundedOwnDataArrayEntries(
        capabilitiesValue,
        MAJIK_PRODUCT_LIMITS.capabilities,
        "init.capabilities"
      );
      for (const capability of capabilities) {
        capabilityRegistry.register(capability as TCapability);
      }
    }

    this.assertValid();
  }

  /**
   * Preserve MajikSKU's shallow update contract while validating the complete
   * product graph through the MajikMoney-aware product data boundary.
   */
  override update(update: MajikProductUpdate<TType, TAttributes>): this {
    if (!isPlainRecord(update)) throw new TypeError("update must be a plain object.");

    let updateKeys: PropertyKey[];
    try {
      updateKeys = Reflect.ownKeys(update);
    } catch {
      throw new TypeError("update contains unreadable properties.");
    }
    if (updateKeys.length > 4) throw new TypeError("update exceeds the maximum of four supported fields.");

    const allowedKeys = new Set(["name", "slug", "metadata", "settings"]);
    for (const key of updateKeys) {
      if (typeof key !== "string" || !allowedKeys.has(key)) {
        throw new TypeError("update contains an unsupported field: " + String(key) + ".");
      }
      const descriptor = Object.getOwnPropertyDescriptor(update, key);
      if (descriptor === undefined || !descriptor.enumerable || !("value" in descriptor)) {
        throw new TypeError("update." + key + " must be an enumerable data property.");
      }
    }

    if (updateKeys.length === 0) return this;
    const safeUpdate = cloneProductData(update);
    const hasName = updateKeys.includes("name");
    const hasSlug = updateKeys.includes("slug");
    const hasMetadata = updateKeys.includes("metadata");
    const hasSettings = updateKeys.includes("settings");

    const nameValue: unknown = hasName ? safeUpdate.name : this.name;
    if (
      typeof nameValue !== "string" ||
      !isWithinCharacterLimit(nameValue, MAJIK_SKU_SECURITY_LIMITS.nameLength) ||
      !isNonEmptyString(nameValue)
    ) {
      throw new TypeError("name must be a non-empty string within the configured length limit.");
    }
    const nextName = nameValue.trim();

    const slugValue: unknown = hasSlug ? safeUpdate.slug : this.slug;
    if (
      hasSlug &&
      (
        typeof slugValue !== "string" ||
        !isWithinCharacterLimit(slugValue, MAJIK_SKU_SECURITY_LIMITS.slugLength) ||
        !isNonEmptyString(slugValue)
      )
    ) {
      throw new TypeError("slug must be a non-empty string within the configured length limit.");
    }
    const nextSlug = hasSlug
      ? (slugValue as string).trim()
      : hasName
        ? slugify(nextName)
        : this.slug;

    const nextMetadata = hasMetadata
      ? mergeProductData(this.metadata, safeUpdate.metadata, "metadata")
      : this.metadata;
    if (
      hasMetadata &&
      isPlainRecord(safeUpdate.metadata) &&
      Object.prototype.hasOwnProperty.call(safeUpdate.metadata, "pricing")
    ) {
      (nextMetadata as { pricing: ProductPricing }).pricing = normalizeProductPricing(
        (nextMetadata as { pricing: ProductPricing }).pricing
      );
    }
    if (
      hasMetadata &&
      isPlainRecord(safeUpdate.metadata) &&
      Object.prototype.hasOwnProperty.call(safeUpdate.metadata, "planning")
    ) {
      (nextMetadata as { planning: ProductPlanning }).planning = normalizeProductPlanning(
        (nextMetadata as { planning: ProductPlanning }).planning
      );
    }
    const nextSettings = hasSettings
      ? mergeProductData(this.settings, safeUpdate.settings, "settings")
      : this.settings;

    assertSafeProductDataGraph(
      { name: nextName, slug: nextSlug, metadata: nextMetadata, settings: nextSettings },
      "SKU update"
    );

    const previousName = this.name;
    const previousSlug = this.slug;
    const previousMetadata = this.metadata;
    const previousSettings = this.settings;

    this.name = nextName;
    this.slug = nextSlug;
    this.metadata = nextMetadata;
    this.settings = nextSettings;

    try {
      this.assertValid();
    } catch (error) {
      this.name = previousName;
      this.slug = previousSlug;
      this.metadata = previousMetadata;
      this.settings = previousSettings;
      throw error;
    }

    this.updateTimestamp();
    return this;
  }

  /** Product base unit price, backed by MajikMoney. */
  get price(): MajikMoney {
    return this.metadata.pricing.basePrice;
  }

  /** Optional product family grouping identifier. */
  get familyId(): string | undefined {
    return this.metadata.familyId;
  }

  /**
   * Run MajikSKU's common validation against a safe money-DTO projection, then
   * validate the live typed product metadata with the product-owned validator.
   */
  override validateSelf(): MajikSKUValidationResult {
    const actualMetadata = this.metadata;
    let baseResult: MajikSKUValidationResult;

    try {
      this.metadata = createSafeProductDataProjection(
        actualMetadata,
        "MajikSKU base metadata"
      ) as ProductMetadata<TType, TAttributes>;
      try {
        baseResult = super.validateSelf();
      } finally {
        this.metadata = actualMetadata;
      }
    } catch {
      this.metadata = actualMetadata;
      baseResult = super.validateSelf();
    }

    return MajikSKUValidationResult.combine(
      baseResult,
      validateProduct(actualMetadata, this.settings)
    );
  }

  /** Replace pricing after canonicalizing tier order and validating the complete next state. */
  setPricing(pricing: ProductPricing): this {
    const copied = cloneProductData(pricing);
    const normalized = normalizeProductPricing(copied);
    return this.updateMetadata({ pricing: normalized } as Partial<ProductMetadata<TType, TAttributes>>);
  }

  /** Resolve a per-unit order-line price using the highest matching quantity tier. */
  getUnitPrice(quantity: number): MajikMoney {
    this.assertValid();
    return selectUnitPrice(this.metadata.pricing, quantity);
  }

  /** Add one unique quantity tier and keep the collection in ascending order. */
  addPriceTier(tier: ProductPriceTier): this {
    this.assertValid();
    const currentTiers = this.metadata.pricing.tiers ?? [];
    return this.setPricing({
      ...this.metadata.pricing,
      tiers: [...currentTiers, tier]
    });
  }

  /** Remove a tier by its minimum quantity. Missing tiers are reported explicitly. */
  removePriceTier(minimumQuantity: number): this {
    if (!Number.isSafeInteger(minimumQuantity) || minimumQuantity <= 0) {
      throw new TypeError("minimumQuantity must be a positive safe integer.");
    }
    this.assertValid();
    const currentTiers = this.metadata.pricing.tiers ?? [];
    const nextTiers = currentTiers.filter((tier) => tier.minimumQuantity !== minimumQuantity);
    if (nextTiers.length === currentTiers.length) {
      throw new RangeError("No price tier exists for minimum quantity " + minimumQuantity + ".");
    }
    return this.setPricing({ ...this.metadata.pricing, tiers: nextTiers });
  }

  /** Total per-product cost, derived from current component inputs on every read. */
  get unitCost(): MajikMoney {
    this.assertValid();
    return calculateUnitCost(this.metadata.costing.components, this.price.currency.code);
  }

  /** Current base-price profit per product; may be negative when costs exceed price. */
  get unitProfit(): MajikMoney {
    this.assertValid();
    return calculateUnitProfit(this.price, this.unitCost);
  }

  /** Gross margin as a decimal ratio; 0.25 represents 25%. */
  get grossMargin(): number {
    this.assertValid();
    return calculateGrossMargin(this.price, this.unitCost);
  }

  /** Markup as a decimal ratio; 0.5 represents 50%. */
  get markupRatio(): number {
    this.assertValid();
    return calculateMarkupRatio(this.price, this.unitCost);
  }

  /** Update the base price while retaining comparison price and existing tiers. */
  setPrice(price: MajikMoney): this {
    this.assertValid();
    const pricing: ProductPricing = { ...this.metadata.pricing, basePrice: price };
    return this.setPricing(pricing);
  }

  /** Add one caller-identified cost component. */
  addCostComponent(component: ProductCostComponent): this {
    this.assertValid();
    return this.setCostComponents([...this.metadata.costing.components, component]);
  }

  /**
   * Update an existing cost component without changing its stable ID.
   * Pass unit: undefined to remove its optional unit label.
   */
  updateCostComponent(id: string, patch: ProductCostComponentUpdate): this {
    if (typeof id !== "string" || id.trim().length === 0 || id.trim() !== id) {
      throw new TypeError("id must be a non-empty trimmed string.");
    }
    if (!isPlainRecord(patch)) throw new TypeError("patch must be a plain object.");

    let inputKeys: PropertyKey[];
    try {
      inputKeys = Reflect.ownKeys(patch);
    } catch {
      throw new TypeError("patch contains unreadable properties.");
    }
    const allowedKeys = new Set(["name", "unitCost", "quantity", "unit"]);
    const patchSnapshot: Record<string, unknown> = {};
    let clearUnit = false;
    for (const key of inputKeys) {
      if (typeof key !== "string" || !allowedKeys.has(key)) {
        throw new TypeError("patch contains an unsupported cost component field: " + String(key) + ".");
      }
      const descriptor = Object.getOwnPropertyDescriptor(patch, key);
      if (descriptor === undefined || !descriptor.enumerable) continue;
      if (!("value" in descriptor)) {
        throw new TypeError("patch." + key + " must be a data property.");
      }
      if (descriptor.value === undefined) {
        if (key === "unit") {
          clearUnit = true;
          continue;
        }
        throw new TypeError("patch." + key + " cannot be undefined.");
      }
      Object.defineProperty(patchSnapshot, key, {
        value: descriptor.value,
        enumerable: true,
        configurable: true,
        writable: true
      });
    }

    const copiedPatch = cloneProductData(patchSnapshot);
    const patchKeys = Reflect.ownKeys(copiedPatch);
    if (patchKeys.length === 0 && !clearUnit) return this;

    this.assertValid();
    const components = this.metadata.costing.components;
    const index = components.findIndex((component) => component.id === id);
    if (index < 0) throw new RangeError("No cost component exists with ID " + id + ".");

    const current = components[index];
    if (current === undefined) throw new RangeError("No cost component exists with ID " + id + ".");
    const updated: {
      id: string;
      name: string;
      unitCost: MajikMoney;
      quantity: number;
      unit?: string;
    } = {
      id: current.id,
      name: current.name,
      unitCost: current.unitCost,
      quantity: current.quantity
    };

    if (Object.prototype.hasOwnProperty.call(copiedPatch, "name")) {
      updated.name = copiedPatch.name as string;
    }
    if (Object.prototype.hasOwnProperty.call(copiedPatch, "unitCost")) {
      updated.unitCost = copiedPatch.unitCost as MajikMoney;
    }
    if (Object.prototype.hasOwnProperty.call(copiedPatch, "quantity")) {
      updated.quantity = copiedPatch.quantity as number;
    }
    if (clearUnit) {
      delete updated.unit;
    } else if (Object.prototype.hasOwnProperty.call(copiedPatch, "unit")) {
      updated.unit = copiedPatch.unit as string;
    } else if (current.unit !== undefined) {
      updated.unit = current.unit;
    }

    const nextComponents = [...components];
    nextComponents[index] = updated;
    return this.setCostComponents(nextComponents);
  }

  /** Remove a component by ID; a missing ID is reported instead of silently ignored. */
  removeCostComponent(id: string): this {
    if (typeof id !== "string" || id.trim().length === 0 || id.trim() !== id) {
      throw new TypeError("id must be a non-empty trimmed string.");
    }
    this.assertValid();
    const components = this.metadata.costing.components;
    const nextComponents = components.filter((component) => component.id !== id);
    if (nextComponents.length === components.length) {
      throw new RangeError("No cost component exists with ID " + id + ".");
    }
    return this.setCostComponents(nextComponents);
  }

  /** Replace the complete cost component collection atomically. */
  setCostComponents(components: readonly ProductCostComponent[]): this {
    const copied = cloneProductData(components);
    return this.setCosting({ components: copied });
  }

  /** Replace the typed JSON attribute object with a detached safe projection. */
  setAttributes(attributes: TAttributes): this {
    const copied = cloneProductData(attributes);
    return this.updateMetadata({ attributes: copied } as Partial<ProductMetadata<TType, TAttributes>>);
  }

  /**
   * Replace the complete metadata state atomically. This is intentionally
   * separate from updateMetadata(), whose contract is a shallow merge and
   * therefore cannot remove an omitted optional property.
   */
  private replaceMetadataAtomically(
    metadata: ProductMetadata<TType, TAttributes>
  ): this {
    assertSafeProductDataGraph(metadata, "product metadata");

    const previousMetadata = this.metadata;
    this.metadata = metadata;
    try {
      this.assertValid();
    } catch (error) {
      this.metadata = previousMetadata;
      throw error;
    }

    this.updateTimestamp();
    return this;
  }

  /** Set a family grouping identifier, or clear it when omitted. */
  setFamilyId(familyId?: string): this {
    this.assertValid();
    const metadata = cloneProductData(this.metadata);
    if (familyId === undefined) {
      delete (metadata as { familyId?: string }).familyId;
    } else {
      (metadata as { familyId?: string }).familyId = familyId;
    }
    return this.replaceMetadataAtomically(metadata);
  }

  /** Replace product costing configuration without calculating derived values. */
  setCosting(costing: ProductCosting): this {
    const copied = cloneProductData(costing);
    return this.updateMetadata({ costing: copied } as Partial<ProductMetadata<TType, TAttributes>>);
  }

  /** Available unreserved units, or null when inventory is untracked. */
  get availableQuantity(): number | null {
    this.assertValid();
    return getAvailableQuantity(this.metadata.inventory);
  }

  /** Units reserved beyond on-hand stock under the current backorder policy. */
  get backorderedQuantity(): number {
    this.assertValid();
    return getBackorderedQuantity(this.metadata.inventory);
  }

  /** Whether a tracked product has no currently available units. */
  get isOutOfStock(): boolean {
    this.assertValid();
    return getIsOutOfStock(this.metadata.inventory);
  }

  /** Apply a signed stock receipt or reduction; reductions cannot underflow stock. */
  adjustStock(delta: number): this {
    this.assertValid();
    return this.setInventory(adjustInventoryStock(this.metadata.inventory, delta));
  }

  /** Reserve a positive safe-integer quantity under the configured backorder policy. */
  reserveStock(quantity: number): this {
    this.assertValid();
    return this.setInventory(reserveInventoryStock(this.metadata.inventory, quantity));
  }

  /** Release a positive safe-integer quantity from the reserved count. */
  releaseReservedStock(quantity: number): this {
    this.assertValid();
    return this.setInventory(releaseInventoryStock(this.metadata.inventory, quantity));
  }

  /** Fulfil reserved units by decreasing both on-hand and reserved quantities. */
  fulfillReservedStock(quantity: number): this {
    this.assertValid();
    return this.setInventory(fulfillInventoryStock(this.metadata.inventory, quantity));
  }

  /** Replace the product's tracked or untracked inventory policy. */
  setInventory(inventory: ProductInventory): this {
    const copied = cloneProductData(inventory);
    return this.updateMetadata({ inventory: copied } as Partial<ProductMetadata<TType, TAttributes>>);
  }

  /** Replace both monthly planning collections after chronological normalization. */
  setPlanning(planning: ProductPlanning): this {
    const normalized = normalizeProductPlanning(planning);
    const copied = cloneProductData(normalized);
    return this.updateMetadata({ planning: copied } as Partial<ProductMetadata<TType, TAttributes>>);
  }

  /** Replace the complete sales forecast collection, preserving supply plans. */
  setSalesForecast(entries: readonly ProductSalesForecast[]): this {
    this.assertValid();
    const salesForecasts = normalizeSalesForecasts(entries);
    return this.setPlanning({
      salesForecasts,
      supplyPlans: this.metadata.planning.supplyPlans
    });
  }

  /** Insert a forecast month or replace the existing entry for that month. */
  setSalesForecastEntry(entry: ProductSalesForecast): this {
    this.assertValid();
    const normalizedEntry = normalizeSalesForecasts([entry])[0]!;
    const copied = cloneProductData(normalizedEntry);
    const month = assertProductMonth(copied.month);
    const entries = this.metadata.planning.salesForecasts.filter(
      (current) => current.month !== month
    );
    return this.setSalesForecast([...entries, copied]);
  }

  /** Return a detached forecast entry for a month, or undefined when absent. */
  getSalesForecast(month: ProductMonth): ProductSalesForecast | undefined {
    this.assertValid();
    const canonicalMonth = assertProductMonth(month);
    const entry = this.metadata.planning.salesForecasts.find(
      (current) => current.month === canonicalMonth
    );
    return entry === undefined ? undefined : cloneProductData(entry);
  }

  /** Replace the complete supply plan collection, preserving sales forecasts. */
  setSupplyPlan(entries: readonly ProductSupplyPlan[]): this {
    this.assertValid();
    const supplyPlans = normalizeSupplyPlans(entries);
    return this.setPlanning({
      salesForecasts: this.metadata.planning.salesForecasts,
      supplyPlans
    });
  }

  /** Insert a supply month or replace the existing entry for that month. */
  setSupplyPlanEntry(entry: ProductSupplyPlan): this {
    this.assertValid();
    const normalizedEntry = normalizeSupplyPlans([entry])[0]!;
    const copied = cloneProductData(normalizedEntry);
    const month = assertProductMonth(copied.month);
    const entries = this.metadata.planning.supplyPlans.filter(
      (current) => current.month !== month
    );
    return this.setSupplyPlan([...entries, copied]);
  }

  /** Return a detached supply-plan entry for a month, or undefined when absent. */
  getSupplyPlan(month: ProductMonth): ProductSupplyPlan | undefined {
    this.assertValid();
    const canonicalMonth = assertProductMonth(month);
    const entry = this.metadata.planning.supplyPlans.find(
      (current) => current.month === canonicalMonth
    );
    return entry === undefined ? undefined : cloneProductData(entry);
  }

  /**
   * Derive a monthly financial scenario from forecast, cost, and optional
   * explicit adjustments. The result is an estimate and is never persisted.
   */
  getMonthlyProjection(
    month: ProductMonth,
    adjustments?: ProductMonthlyProjectionAdjustments
  ): ProductMonthlyProjection {
    this.assertValid();
    const canonicalMonth = assertProductMonth(month);
    const forecast = this.metadata.planning.salesForecasts.find(
      (entry) => entry.month === canonicalMonth
    );
    const supplyPlan = this.metadata.planning.supplyPlans.find(
      (entry) => entry.month === canonicalMonth
    );

    return calculateMonthlyProjection({
      month: canonicalMonth,
      forecast,
      supplyPlan,
      basePrice: this.metadata.pricing.basePrice,
      unitCost: calculateUnitCost(
        this.metadata.costing.components,
        this.metadata.pricing.basePrice.currency.code
      ),
      ...(adjustments === undefined ? {} : { adjustments })
    });
  }

  /** Project gross sales before discounts, returns, or allowances. */
  getProjectedGrossRevenue(month: ProductMonth): MajikMoney {
    return this.getMonthlyProjection(month).grossRevenue;
  }

  /** Project cost of goods sold from forecast units and current unit cost. */
  getProjectedCOGS(month: ProductMonth): MajikMoney {
    return this.getMonthlyProjection(month).projectedCOGS;
  }

  /** Project gross profit as net revenue less projected COGS. */
  getProjectedGrossProfit(month: ProductMonth): MajikMoney {
    return this.getMonthlyProjection(month).grossProfit;
  }

  /** Apply a typed, shallow product update using the MajikSKU-compatible update path. */
  updateProduct(update: MajikProductUpdate<TType, TAttributes>): this {
    return this.update(update);
  }

  /** Expose the inherited MajikSKU base-envelope projection unchanged. */
  override toBaseJSON(): MajikSKUBaseJSON<ProductMetadata<TType, TAttributes>, ProductSettings, TId> {
    return super.toBaseJSON();
  }

  /**
   * Return the MajikProduct V1 wire projection. Product and base schema versions
   * remain independent; all nested MajikMoney values are projected to their
   * canonical DTOs before the result is returned.
   */
  override toJSON(): MajikProductJSON<TType, TId, TAttributes>;
  /**
   * Compatibility-only signature for the inherited MajikSKU method. Using
   * never for metadata keeps this covariant without recursively instantiating
   * MajikSKUDeepReadonly over caller-defined attribute graphs.
   */
  override toJSON(): MajikSKUBaseJSON<never, ProductSettings, TId>;
  override toJSON():
    | MajikProductJSON<TType, TId, TAttributes>
    | MajikSKUBaseJSON<never, ProductSettings, TId> {
    this.assertValid();
    const baseProjection = this.toBaseJSON();
    const dto = {
      schemaVersion: MAJIK_PRODUCT_SCHEMA_VERSION,
      baseSchemaVersion: baseProjection.baseSchemaVersion,
      __type: baseProjection.__type,
      __object: baseProjection.__object,
      id: baseProjection.id,
      slug: baseProjection.slug,
      name: baseProjection.name,
      category: baseProjection.category,
      type: baseProjection.type,
      status: baseProjection.status,
      timestamp: baseProjection.timestamp,
      last_update: baseProjection.last_update,
      metadata: serializeProductMetadata(this.metadata),
      settings: serializeProductSettings(this.settings)
    };
    const safeProjection = createSafeProductDataProjection(dto, "MajikProduct JSON");
    if (!isPlainRecord(safeProjection)) {
      throw new TypeError("MajikProduct JSON must produce a plain object.");
    }

    return Object.freeze(safeProjection) as unknown as MajikProductJSON<TType, TId, TAttributes>;
  }
}


// Prevent consumers from replacing the public implementation at runtime.
// Instances remain mutable through the validated domain methods above.
Object.freeze(MajikProduct.prototype);
Object.freeze(MajikProduct);
