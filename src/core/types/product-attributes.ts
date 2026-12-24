/** JSON-compatible values allowed in typed product-specific attributes. */
export type ProductAttributeValue =
  | string
  | number
  | boolean
  | null
  | readonly ProductAttributeValue[]
  | { readonly [key: string]: ProductAttributeValue };

/** Readonly attribute object whose values are safe JSON data. */
export type ProductAttributes = Readonly<Record<string, ProductAttributeValue>>;
