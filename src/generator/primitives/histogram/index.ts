import type {
  PrimitiveOptions,
  PrimitiveVisualContext,
  ScalarValue,
} from "../shared/types";
import { createValuePrimitive } from "../shared/valuePrimitive";

export const DEFAULT_HISTOGRAM_COLOR = "#ab47bc";

export function createHistogramPrimitive(
  data: readonly ScalarValue[],
  options: PrimitiveOptions,
  visual?: (context: PrimitiveVisualContext<ScalarValue>) => void,
) {
  return createValuePrimitive("histogram", data, options, visual);
}
