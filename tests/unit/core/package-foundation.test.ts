import { describe, expect, it } from "vitest";
import packageManifest from "../../../package.json" with { type: "json" };

describe("package foundation", () => {
  it("declares the supported ESM entry points", () => {
    expect(packageManifest.type).toBe("module");
    expect(packageManifest.exports).toEqual({
      ".": {
        types: "./dist/index.d.ts",
        import: "./dist/index.js",
        default: "./dist/index.js"
      },
      "./majik-product": {
        types: "./dist/majik-product.d.ts",
        import: "./dist/majik-product.js",
        default: "./dist/majik-product.js"
      },
      "./utils": {
        types: "./dist/core/utils/index.d.ts",
        import: "./dist/core/utils/index.js",
        default: "./dist/core/utils/index.js"
      }
    });
  });

  it("uses the MajikSKU and MajikMoney foundations", () => {
    expect(packageManifest.dependencies["@thezelijah/majik-sku"]).toBe("^0.1.0");
    expect(packageManifest.dependencies["@thezelijah/majik-money"]).toBe("^2.2.0");
  });

  it("provides strict verification scripts and the breaking release line", () => {
    expect(packageManifest.version).toBe("2.0.0");
    expect(packageManifest.license).toBe("Apache-2.0");
    expect(packageManifest.scripts["test:package"]).toBe("node scripts/test-package.mjs");
    expect(packageManifest.scripts["check:docs"]).toBe("node scripts/check-doc-links.mjs");
    expect(packageManifest.scripts.typecheck).toBe("tsc --noEmit -p tsconfig.json");
    expect(packageManifest.scripts.test).toBe("vitest run");
    expect(packageManifest.scripts.build).toBe("tsc -p tsconfig.build.json");
    expect(packageManifest.scripts.check).toBe(
      "npm run typecheck && npm test && npm run build && npm run test:package && npm run check:docs"
    );
  });
});
