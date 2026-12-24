import { MajikMoney } from "@thezelijah/majik-money";
import {
  MajikSKU,
  MajikSKUValidationResult
} from "@thezelijah/majik-sku/majik-sku";
import type {
  MajikSKUBaseJSON,
  MajikSKUInit
} from "@thezelijah/majik-sku/majik-sku";
import type { MajikSKUCapability } from "@thezelijah/majik-sku/capabilities";
import type { ProductId } from "./types/product-id.js";
import { MAJIK_PRODUCT_LIMITS, ProductType } from "./constants/product.js";
import {
  MajikSKUCapabilityRegistry
} from "@thezelijah/majik-sku/capabilities";
import type { ProductAttributes } from "./types/product-attributes.js";
import type {
  MajikProductInit,
  MajikProductUpdate,
  ProductCosting,
  ProductInventory,
  ProductMetadata,
  ProductPlanning,
  ProductPricing,
  ProductSettings
} from "./contracts/product-domain.js";
import { validateProduct } from "./validation/product-validation.js";
import { createSafeDataProjection } from "@thezelijah/majik-sku";
import { cloneProductData } from "./utils/clone-product-data.js";

/**
 * Product-domain extension of MajikSKU.
 *
 * One instance represents one independently sellable product or offer. Shared
 * SKU identity, descriptions, lifecycle, restrictions, updates, and base JSON
 * behavior remain owned by MajikSKU.
 */
export class MajikProduct<
  TType extends string = ProductType,
  TId extends string = ProductId,
  TAttributes extends ProductAttributes = ProductAttributes,
  TCapability extends MajikSKUCapability = MajikSKUCapability
> extends MajikSKU<ProductMetadata<TType, TAttributes>, ProductSettings, TId> {
  override readonly __type = "MajikProduct";

  /** Runtime-only capabilities; they are intentionally not part of product JSON. */
  readonly capabilities: MajikSKUCapabilityRegistry<TCapability>;

  constructor(init: MajikProductInit<TType, TId, TAttributes, TCapability>) {
    super(init as MajikSKUInit<ProductMetadata<TType, TAttributes>, ProductSettings, TId>);
    this.metadata = cloneProductData(this.metadata);
    this.settings = cloneProductData(this.settings);
    this.capabilities = new MajikSKUCapabilityRegistry<TCapability>();

    let capabilitiesValue: unknown;
    try {
      const descriptor = Object.getOwnPropertyDescriptor(init, "capabilities");
      if (descriptor !== undefined) {
        if (!("value" in descriptor)) throw new TypeError("init.capabilities must be a data property.");
        capabilitiesValue = descriptor.value;
      }
    } catch (error) {
      if (error instanceof TypeError) throw error;
      throw new TypeError("init.capabilities cannot be inspected safely.");
    }

    if (capabilitiesValue !== undefined) {
      if (!Array.isArray(capabilitiesValue)) {
        throw new TypeError("init.capabilities must be an array.");
      }
      const lengthDescriptor = Object.getOwnPropertyDescriptor(capabilitiesValue, "length");
      const length = lengthDescriptor?.value;
      if (typeof length !== "number" || !Number.isSafeInteger(length) || length > MAJIK_PRODUCT_LIMITS.capabilities) {
        throw new TypeError("init.capabilities exceeds the maximum of " + MAJIK_PRODUCT_LIMITS.capabilities + " entries.");
      }
      for (let index = 0; index < length; index += 1) {
        let descriptor: PropertyDescriptor | undefined;
        try {
          descriptor = Object.getOwnPropertyDescriptor(capabilitiesValue, String(index));
        } catch {
          throw new TypeError("init.capabilities[" + index + "] cannot be inspected safely.");
        }
        if (descriptor === undefined || !("value" in descriptor)) {
          throw new TypeError("init.capabilities[" + index + "] must be a data property.");
        }
        this.capabilities.register(descriptor.value as TCapability);
      }
    }

    this.assertValid();
  }

  /**
   * Detach plain update data before delegating to MajikSKU's atomic update path.
   * This preserves inherited shallow-merge and rollback semantics while
   * preventing caller-owned objects from remaining aliased in product state.
   */
  override update(update: MajikProductUpdate<TType, TAttributes>): this {
    return super.update(cloneProductData(update));
  }

  /** Product base unit price, backed by MajikMoney. */
  get price(): MajikMoney {
    return this.metadata.pricing.basePrice;
  }

  /** Optional product family grouping identifier. */
  get familyId(): string | undefined {
    return this.metadata.familyId;
  }

  /** Validate inherited SKU fields together with product-owned state. */
  override validateSelf(): MajikSKUValidationResult {
    return MajikSKUValidationResult.combine(
      super.validateSelf(),
      validateProduct(this.metadata, this.settings)
    );
  }

  /** Replace the pricing configuration after validating the complete next state. */
  setPricing(pricing: ProductPricing): this {
    const copied = cloneProductData(pricing);
    return this.updateMetadata({ pricing: copied } as Partial<ProductMetadata<TType, TAttributes>>);
  }

  /** Update the base price while retaining comparison price and existing tiers. */
  setPrice(price: MajikMoney): this {
    this.assertValid();
    const pricing: ProductPricing = { ...this.metadata.pricing, basePrice: price };
    return this.setPricing(pricing);
  }

  /** Replace the typed JSON attribute object with a safe detached projection. */
  setAttributes(attributes: TAttributes): this {
    assertSafeDataGraph(attributes, "product attributes");
    const copied = createSafeDataProjection(attributes, "product attributes") as TAttributes;
    return this.updateMetadata({ attributes: copied } as Partial<ProductMetadata<TType, TAttributes>>);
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
    return this.updateMetadata(metadata);
  }

  /** Replace product costing configuration without calculating derived values. */
  setCosting(costing: ProductCosting): this {
    const copied = cloneProductData(costing);
    return this.updateMetadata({ costing: copied } as Partial<ProductMetadata<TType, TAttributes>>);
  }

  /** Replace the product's tracked or untracked inventory policy. */
  setInventory(inventory: ProductInventory): this {
    const copied = cloneProductData(inventory);
    return this.updateMetadata({ inventory: copied } as Partial<ProductMetadata<TType, TAttributes>>);
  }

  /** Replace sales forecasts and supply plans as distinct planning collections. */
  setPlanning(planning: ProductPlanning): this {
    const copied = cloneProductData(planning);
    return this.updateMetadata({ planning: copied } as Partial<ProductMetadata<TType, TAttributes>>);
  }

  /** Apply a typed, shallow product update using MajikSKU's atomic rollback path. */
  updateProduct(update: MajikProductUpdate<TType, TAttributes>): this {
    return this.update(update);
  }

  /** Expose the inherited base-envelope projection with its independent version. */
  override toBaseJSON(): MajikSKUBaseJSON<ProductMetadata<TType, TAttributes>, ProductSettings, TId> {
    return super.toBaseJSON();
  }
}
