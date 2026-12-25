import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import {
  parseProductMoneyJSON,
  serializeProductMoney
} from "../../../../src/core/serialization/index.js";

describe("MajikProduct Money JSON serialization", () => {
  it("projects supported MajikMoney instances into canonical V1 DTOs", () => {
    const money = MajikMoney.fromMajor("123.45", "PHP");
    expect(serializeProductMoney(money, "price")).toEqual({
      __type: "MajikMoney",
      amount: "12345",
      currency: "PHP"
    });
  });

  it("reconstructs canonical DTOs as MajikMoney instances", () => {
    const restored = parseProductMoneyJSON({
      __type: "MajikMoney",
      amount: "12345",
      currency: "PHP"
    }, "price");

    expect(restored).toBeInstanceOf(MajikMoney);
    expect(restored.toMajorString()).toBe("123.45");
    expect(restored.currency.code).toBe("PHP");
  });

  it("rejects DTOs with missing, extra, accessor, malformed, or unsupported fields", () => {
    expect(() => parseProductMoneyJSON({
      amount: "100",
      currency: "PHP"
    }, "price")).toThrow(/exactly|__type/i);

    expect(() => parseProductMoneyJSON({
      __type: "MajikMoney",
      amount: "100",
      currency: "PHP",
      extra: true
    }, "price")).toThrow(/exactly|unsupported/i);

    expect(() => parseProductMoneyJSON({
      __type: "MajikMoney",
      amount: "10.5",
      currency: "PHP"
    }, "price")).toThrow(/canonical integer/i);

    expect(() => parseProductMoneyJSON({
      __type: "MajikMoney",
      amount: "100",
      currency: "ZZZ"
    }, "price")).toThrow(/supported/i);

    let getterCalls = 0;
    const accessor = Object.defineProperty({
      __type: "MajikMoney",
      currency: "PHP"
    }, "amount", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return "100";
      }
    });
    expect(() => parseProductMoneyJSON(accessor, "price")).toThrow(/data property/i);
    expect(getterCalls).toBe(0);
  });

  it("rejects live Money instances with extra own properties during projection", () => {
    const money = MajikMoney.fromMajor(1, "PHP") as MajikMoney & { unexpected?: boolean };
    money.unexpected = true;
    expect(() => serializeProductMoney(money, "price")).toThrow(/only the MajikMoney amount and currency fields/i);
  });
});
