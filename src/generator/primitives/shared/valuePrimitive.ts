import type {
  PrimitiveKind,
  PrimitiveOptions,
  PrimitiveVisualContext,
  ScalarValue,
} from "./types";
import { cloneScalarValues } from "./cloneScalarValues";

export function createValuePrimitive<TType extends PrimitiveKind>(
  type: TType,
  data: readonly ScalarValue[],
  options: PrimitiveOptions,
  visual?: (context: PrimitiveVisualContext<ScalarValue>) => void,
) {
  return {
    type,
    options: { ...options },
    data: cloneScalarValues(data),
    visual,
  };
}
