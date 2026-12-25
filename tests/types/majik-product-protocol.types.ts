import { MajikMoney } from "@thezelijah/majik-money";
import {
  assertProductId,
  createMajikProduct,
  parseFromJSON,
  parseMajikProductJSON,
  ProductType,
  serializeMajikProduct
} from "../../src/index.js";
import type {
  MajikProductJSON,
  MajikProductMoneyJSON,
  ProductMetadataJSON
} from "../../src/index.js";

const product = createMajikProduct({
  id: assertProductId("protocol-types"),
  name: "Protocol Types",
  category: "Tests",
  type: ProductType.PHYSICAL,
  price: MajikMoney.fromMajor(100, "PHP"),
  costing: {
    components: [{
      id: "materials",
      name: "Materials",
      unitCost: MajikMoney.fromMajor(30, "PHP"),
      quantity: 1
    }]
  }
});

const dto: MajikProductJSON<typeof product.type, typeof product.id> = product.toJSON();
const money: MajikProductMoneyJSON = dto.metadata.pricing.basePrice;
const metadata: ProductMetadataJSON = dto.metadata;
const serialized: string = serializeMajikProduct(product);
const parsed = parseMajikProductJSON(serialized);
const parsedAlias = parseFromJSON(dto);

const basePrice: MajikMoney = parsed.metadata.pricing.basePrice;
const aliasPrice: MajikMoney = parsedAlias.metadata.pricing.basePrice;

void money;
void metadata;
void serialized;
void basePrice;
void aliasPrice;

const customProduct = createMajikProduct({
  id: assertProductId("custom-protocol-types"),
  name: "Custom Protocol Types",
  category: "Tests",
  type: "custom-offer",
  price: MajikMoney.fromMajor(150, "PHP"),
  attributes: {
    classification: "custom",
    enabled: true
  }
});
const customDTO: MajikProductJSON<typeof customProduct.type, typeof customProduct.id> = customProduct.toJSON();
void customDTO;
