import type { ScalarValue } from "./types";

export function cloneScalarValues(
  values: readonly ScalarValue[],
): ScalarValue[] {
  if (!Array.isArray(values)) {
    throw new TypeError("Primitive data must be an array");
  }
  return values.map((value) =>
    typeof value === "number" && Number.isFinite(value) ? value : null,
  );
}
