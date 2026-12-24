import { MajikSKU } from "@thezelijah/majik-sku/majik-sku";
import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductId,
  createMajikProduct,
  type MajikProduct,
  type ProductAttributes,
  type ProductId,
  type ProductMetadata,
  type ProductType,
  type ProductSettings
} from "../../src/index.js";
import type { MajikSKUCapability } from "@thezelijah/majik-sku/capabilities";

type InventoryCapability = MajikSKUCapability<
  { readonly warehouseId: string },
  "majik.product.inventory"
> & { readonly availableUnits: number };

const productId: ProductId = assertProductId("product-seminar-001");
const typedProduct = createMajikProduct({
  id: productId,
  name: "Security Engineering Seminar",
  category: "Education",
  type: "seminar",
  price: MajikMoney.fromMajor(1200, "PHP"),
  attributes: {
    seats: 80,
    venue: { room: "Auditorium", accessible: true },
    tags: ["security", "engineering"]
  },
  capabilities: [{
    key: "majik.product.inventory",
    config: { warehouseId: "warehouse-001" },
    availableUnits: 80
  } satisfies InventoryCapability]
});

const expectedCustomType: "seminar" = typedProduct.type;
const expectedCustomAttribute: number = typedProduct.metadata.attributes.seats;
const asSKU: MajikSKU<ProductMetadata<"seminar", typeof typedProduct.metadata.attributes>, ProductSettings, ProductId> = typedProduct;
const explicitProduct: MajikProduct<"seminar", ProductId, typeof typedProduct.metadata.attributes, InventoryCapability> = typedProduct;
const acceptedAttributes: ProductAttributes = {
  nested: [null, true, 10, "value", { enabled: false }]
};

// @ts-expect-error ProductId must come from the runtime assertion or an explicit branded value.
const unbrandedProductId: ProductId = "product-unbranded";

// @ts-expect-error built-in ProductType does not contain arbitrary strings.
const invalidBuiltInType: ProductType = "not-a-product-type";

// @ts-expect-error JSON attributes cannot contain undefined.
const invalidAttributes: ProductAttributes = { value: undefined };

// @ts-expect-error custom product type remains narrowed through the factory.
typedProduct.setType("physical-only-on-built-ins");

void expectedCustomType;
void expectedCustomAttribute;
void asSKU;
void explicitProduct;
void acceptedAttributes;
void unbrandedProductId;
void invalidBuiltInType;
void invalidAttributes;
