import type {
  PrimitiveOptions,
  PrimitiveVisualContext,
  ScalarValue,
} from "../shared/types";
import { createValuePrimitive } from "../shared/valuePrimitive";

export const DEFAULT_DOTS_COLOR = "#e7e8ea";

export function createDotsPrimitive(
  data: readonly ScalarValue[],
  options: PrimitiveOptions,
  visual?: (context: PrimitiveVisualContext<ScalarValue>) => void,
) {
  return createValuePrimitive("dots", data, options, visual);
}
