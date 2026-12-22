import type {
  PrimitiveOptions,
  PrimitiveVisualContext,
  ScalarValue,
} from "../shared/types";
import { createValuePrimitive } from "../shared/valuePrimitive";

export const DEFAULT_STEP_COLOR = "#e7e8ea";

export function createStepPrimitive(
  data: readonly ScalarValue[],
  options: PrimitiveOptions,
  visual?: (context: PrimitiveVisualContext<ScalarValue>) => void,
) {
  return createValuePrimitive("step", data, options, visual);
}
