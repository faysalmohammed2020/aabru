/** Preserve React's pixel units when passing a runtime length through a CSS variable. */
export function toCssLength(value: string | number | null | undefined) {
  return typeof value === "number" ? `${value}px` : value ?? undefined;
}
