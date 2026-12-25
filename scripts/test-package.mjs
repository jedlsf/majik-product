import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(path.join(repositoryRoot, "package.json"), "utf8"));
const isWindows = process.platform === "win32";
const temporaryRoot = path.join(os.tmpdir(), "majik-product-package-smoke-" + process.pid + "-" + Date.now());

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    cwd: repositoryRoot,
    encoding: "utf8",
    stdio: "pipe",
    ...options
  });
}

function normalizePackPath(value) {
  return value.replaceAll("\\", "/").replace(/^package\//, "").replace(/^\.\//, "");
}

function createConsumerModule() {
  return [
    'import assert from "node:assert/strict";',
    'import { MajikMoney } from "@thezelijah/majik-money";',
    'import * as root from "@thezelijah/majik-product";',
    'import * as focused from "@thezelijah/majik-product/majik-product";',
    'import * as utilities from "@thezelijah/majik-product/utils";',
    "",
    "assert.equal(root.MajikProduct, focused.MajikProduct);",
    "assert.equal(root.Product, root.MajikProduct);",
    "assert.equal(focused.Product, focused.MajikProduct);",
    "assert.equal(root.createProduct, root.createMajikProduct);",
    "assert.equal(focused.createProduct, focused.createMajikProduct);",
    "assert.equal(focused.createMajikProduct, root.createMajikProduct);",
    "",
    'assert.equal(utilities.isValidProductMonth("2027-01"), true);',
    'assert.equal(utilities.assertProductMonth("2027-01"), "2027-01");',
    "assert.equal(utilities.isPositiveSafeInteger(3), true);",
    "",
    "const product = root.createMajikProduct({",
    '  id: "package-tarball-smoke",',
    '  name: "Package Tarball Smoke Test",',
    '  category: "Package Verification",',
    "  type: root.ProductType.PHYSICAL,",
    '  price: MajikMoney.fromMajor("125.50", "PHP")',
    "});",
    "",
    "const serialized = root.serializeMajikProduct(product);",
    "const restored = root.parseMajikProductJSON(serialized);",
    "const aliasRestored = focused.parseFromJSON(product.toJSON());",
    "",
    "assert.ok(restored instanceof focused.MajikProduct);",
    "assert.ok(aliasRestored instanceof root.MajikProduct);",
    "assert.ok(restored.metadata.pricing.basePrice instanceof MajikMoney);",
    'assert.equal(restored.metadata.pricing.basePrice.toMajorString(), "125.50");',
    'assert.equal(restored.id, "package-tarball-smoke");',
    "assert.equal(restored.toJSON().schemaVersion, 1);",
    "",
    'console.log("Packed package ESM entry points and protocol smoke test passed.");'
  ].join("\n");
}

function createConsumerTypes() {
  return [
    'import { MajikMoney } from "@thezelijah/majik-money";',
    "import {",
    "  assertProductId,",
    "  createMajikProduct,",
    "  parseFromJSON,",
    "  parseMajikProductJSON,",
    "  Product,",
    "  ProductType,",
    "  serializeMajikProduct,",
    "  type MajikProductJSON,",
    "  type ProductMonth,",
    "  type ProductSettingsJSON",
    '} from "@thezelijah/majik-product";',
    "import {",
    "  createProduct as createFocusedProduct,",
    "  Product as FocusedProduct",
    '} from "@thezelijah/majik-product/majik-product";',
    "import {",
    "  assertProductMonth,",
    "  isValidProductMonth",
    '} from "@thezelijah/majik-product/utils";',
    "",
    "const product = createMajikProduct({",
    '  id: "package-type-smoke",',
    '  name: "Package Type Smoke Test",',
    '  category: "Package Verification",',
    '  type: "custom-package-type",',
    '  price: MajikMoney.fromMajor(100, "PHP"),',
    '  attributes: { region: "APAC", enabled: true }',
    "});",
    "",
    "const dto: MajikProductJSON<",
    "  typeof product.type,",
    "  typeof product.id,",
    "  typeof product.metadata.attributes",
    "> = product.toJSON();",
    "const settingsDTO: ProductSettingsJSON = dto.settings;",
    "const productConstructor: typeof Product = Product;",
    "const focusedProductConstructor: typeof FocusedProduct = FocusedProduct;",
    "const focusedProduct = createFocusedProduct({",
    '  id: assertProductId("focused-package-type-smoke"),',
    '  name: "Focused Package Type Smoke Test",',
    '  category: "Package Verification",',
    "  type: ProductType.PHYSICAL,",
    '  price: MajikMoney.fromMajor(50, "PHP")',
    "});",
    "const parsed = parseMajikProductJSON(serializeMajikProduct(product));",
    "const parsedAlias = parseFromJSON(dto);",
    "const basePrice: MajikMoney = parsed.metadata.pricing.basePrice;",
    "const aliasPrice: MajikMoney = parsedAlias.metadata.pricing.basePrice;",
    'const month: ProductMonth = assertProductMonth("2027-01");',
    'let candidate = "2027-02";',
    "",
    "if (isValidProductMonth(candidate)) {",
    "  const narrowed: ProductMonth = candidate;",
    "  void narrowed;",
    "}",
    "",
    "void settingsDTO;",
    "void productConstructor;",
    "void focusedProductConstructor;",
    "void focusedProduct;",
    "void basePrice;",
    "void aliasPrice;",
    "void month;"
  ].join("\n");
}

try {
  const requiredBuildFiles = new Set([
    "dist/index.js",
    "dist/index.d.ts",
    "dist/majik-product.js",
    "dist/majik-product.d.ts",
    "dist/core/utils/index.js",
    "dist/core/utils/index.d.ts"
  ]);

  for (const requiredFile of requiredBuildFiles) {
    assert.ok(
      existsSync(path.join(repositoryRoot, requiredFile)),
      "Build output is missing " + requiredFile + ". Run npm run build before the package smoke test."
    );
  }

  mkdirSync(temporaryRoot, { recursive: true });
  const packOutput = run(
    isWindows ? "npm.cmd" : "npm",
    ["pack", "--json", "--pack-destination", temporaryRoot],
    { shell: isWindows }
  );
  const parsedPackOutput = JSON.parse(packOutput);
  const packResults = Array.isArray(parsedPackOutput)
    ? parsedPackOutput
    : parsedPackOutput !== null && typeof parsedPackOutput === "object"
      ? Array.isArray(parsedPackOutput.files)
        ? [parsedPackOutput]
        : Object.values(parsedPackOutput)
      : [];

  assert.equal(
    packResults.length,
    1,
    "npm pack did not return exactly one package result in a supported JSON format."
  );

  const packResult = packResults[0];
  assert.ok(
    packResult !== null &&
      typeof packResult === "object" &&
      Array.isArray(packResult.files),
    "npm pack returned a package result without a files array."
  );
  assert.equal(typeof packResult.filename, "string", "npm pack returned a package result without a tarball filename.");

  const packedFiles = new Set(packResult.files.map((entry) => normalizePackPath(entry.path)));
  const expectedFiles = [
    "package.json",
    "README.md",
    "API_REFERENCE.md",
    "INSTALLATION_GUIDE.md",
    "CONTRIBUTING.md",
    "LICENSE",
    "SECURITY.md",
    "RELEASE_NOTES.md",
    "docs/README.md",
    "docs/ARCHITECTURE.md",
    "docs/PROTOCOL.md",
    ...requiredBuildFiles
  ];
  for (const expectedFile of expectedFiles) {
    assert.ok(packedFiles.has(expectedFile), "Tarball is missing " + expectedFile + ".");
  }

  const forbiddenFiles = [...packedFiles].filter((file) =>
    /^(src|tests|scripts|\.github)\//.test(file) ||
    ["AGENTS.md", "package-lock.json", "tsconfig.json", "tsconfig.build.json", "vitest.config.ts"].includes(file)
  );
  assert.deepEqual(forbiddenFiles, [], "Tarball contains development-only files.");

  for (const [subpath, conditions] of Object.entries(manifest.exports)) {
    for (const condition of ["types", "import", "default"]) {
      const target = conditions[condition];
      assert.equal(typeof target, "string", "Export " + subpath + " is missing " + condition + ".");
      assert.ok(packedFiles.has(normalizePackPath(target)), "Tarball is missing export target " + target + ".");
    }
  }

  const tarballPath = path.join(temporaryRoot, packResult.filename);
  const packageDirectory = path.join(
    temporaryRoot,
    "node_modules",
    ...manifest.name.split("/")
  );
  mkdirSync(packageDirectory, { recursive: true });

  run("tar", [
    "-xzf",
    tarballPath,
    "-C",
    packageDirectory,
    "--strip-components=1"
  ]);

  // Reuse installed direct dependencies; the package under test is the actual
  // tarball extraction, not the source checkout.
  const consumerNodeModules = path.join(temporaryRoot, "node_modules");
  for (const dependencyName of Object.keys(manifest.dependencies ?? {})) {
    const installedDependency = path.join(repositoryRoot, "node_modules", ...dependencyName.split("/"));
    assert.ok(existsSync(installedDependency), "Dependency " + dependencyName + " is not installed in the repository.");
    const consumerDependency = path.join(consumerNodeModules, ...dependencyName.split("/"));
    mkdirSync(path.dirname(consumerDependency), { recursive: true });
    if (!existsSync(consumerDependency)) {
      symlinkSync(installedDependency, consumerDependency, isWindows ? "junction" : "dir");
    }
  }

  const consumerModule = path.join(temporaryRoot, "consumer.mjs");
  const consumerTypes = path.join(temporaryRoot, "consumer.mts");
  writeFileSync(consumerModule, createConsumerModule(), "utf8");
  writeFileSync(consumerTypes, createConsumerTypes(), "utf8");

  execFileSync(process.execPath, [consumerModule], {
    cwd: temporaryRoot,
    stdio: "inherit"
  });

  const compilerPath = path.join(repositoryRoot, "node_modules", "typescript", "bin", "tsc");
  execFileSync(process.execPath, [
    compilerPath,
    consumerTypes,
    "--noEmit",
    "--strict",
    "--exactOptionalPropertyTypes",
    "--noUncheckedIndexedAccess",
    "--skipLibCheck",
    "--target",
    "ES2022",
    "--module",
    "NodeNext",
    "--moduleResolution",
    "NodeNext"
  ], {
    cwd: temporaryRoot,
    stdio: "inherit"
  });

  console.log("Packed files: " + packedFiles.size + ".");
  console.log("Root, focused, and utility declarations compile from the extracted tarball.");
} finally {
  rmSync(temporaryRoot, { recursive: true, force: true });
}
