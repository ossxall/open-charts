import type {
  PrimitiveOptions,
  PrimitiveVisualContext,
  ScalarValue,
} from "../shared/types";
import { createValuePrimitive } from "../shared/valuePrimitive";

export const DEFAULT_LINE_COLOR = "#e7e8ea";

export function createLinePrimitive(
  data: readonly ScalarValue[],
  options: PrimitiveOptions,
  visual?: (context: PrimitiveVisualContext<ScalarValue>) => void,
) {
  return createValuePrimitive("line", data, options, visual);
}
