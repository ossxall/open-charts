import type { CustomDrawContext } from "./types";
import type { PrimitiveOptions, ScalarValue } from "../shared/types";
import { cloneScalarValues } from "../shared/cloneScalarValues";

export const DEFAULT_CUSTOM_COLOR = "#ff9800";

export function createCustomPrimitive(
  data: readonly ScalarValue[],
  options: PrimitiveOptions,
  draw: (context: CustomDrawContext) => void,
) {
  if (typeof draw !== "function") {
    throw new TypeError("Custom primitive requires a draw callback");
  }
  return {
    type: "custom" as const,
    options: { ...options },
    data: cloneScalarValues(data),
    draw,
  };
}
