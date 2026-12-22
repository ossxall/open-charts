import type {
  PrimitiveOptions,
  PrimitiveVisualContext,
  ScalarValue,
} from "../shared/types";
import { createValuePrimitive } from "../shared/valuePrimitive";

export const DEFAULT_AREA_COLOR = "#e7e8ea";

export function createAreaPrimitive(
  data: readonly ScalarValue[],
  options: PrimitiveOptions,
  visual?: (context: PrimitiveVisualContext<ScalarValue>) => void,
) {
  return createValuePrimitive("area", data, options, visual);
}
