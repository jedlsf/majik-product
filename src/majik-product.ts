/**
 * Focused public facade for the MajikProduct domain.
 * Internal src/core implementation paths are not supported package imports.
 */
export * from "./core/constants/index.js";
export * from "./core/types/index.js";
export * from "./core/contracts/index.js";
export * from "./core/validation/index.js";
export * from "./core/capabilities/index.js";
export { calculateGrossMargin, calculateMarkupRatio, calculateUnitProfit } from "./core/costing/index.js";
export * from "./core/majik-product.js";
/** Alias for MajikProduct. Both names reference the same class constructor. */
export { MajikProduct as Product } from "./core/majik-product.js";
export * from "./core/factory/index.js";
export * from "./core/protocol/index.js";
export * from "./core/utils/index.js";
