import { z } from "zod";
import { createOHLCV } from "./utils";
import { ChartGenerator } from "open-charts";
export { ChartBuilder, ChartGenerator } from "open-charts";
export type {
  CandleOptions,
  CandleSeriesSnapshot,
  ChartDocument,
  ChartGeneratorOptions,
  ChartSnapshot,
  CustomDrawContext,
  CustomDrawPoint,
  CustomLineCommand,
  CustomSeriesSnapshot,
  PrimitiveLabelAnnotation,
  PrimitiveLabelOptions,
  PrimitiveMarkerAnnotation,
  PrimitiveMarkerOptions,
  PrimitiveMarkerShape,
  PrimitivePointColor,
  PrimitiveKind,
  PrimitiveOptions,
  PrimitiveVisualAnnotation,
  PrimitiveVisualContext,
  PrimitiveVisualSnapshot,
  ScalarValue,
  SeriesSnapshot,
  ValuePoint,
  ValueSeriesSnapshot,
} from "open-charts";
//---------------------------------------------

export function EMA(values: readonly number[], period = 30): number[] {
  if (!Number.isInteger(period) || period < 2 || period > 100000) {
    throw new RangeError("period debe ser un entero entre 2 y 100000");
  }

  const out = new Array<number>(values.length).fill(NaN);

  // Omite los NaN iniciales (útil al encadenar indicadores)
  let start = 0;
  while (start < values.length && Number.isNaN(values[start]!)) start++;

  const seedIndex = start + period - 1;
  if (seedIndex >= values.length) return out; // datos insuficientes

  // Semilla: SMA de los primeros `period` valores
  let sum = 0;
  for (let i = start; i <= seedIndex; i++) sum += values[i]!;

  let ema = sum / period;
  out[seedIndex] = ema;

  const k = 2 / (period + 1);
  for (let i = seedIndex + 1; i < values.length; i++) {
    ema = (values[i]! - ema) * k + ema;
    out[i] = ema;
  }

  return out;
}

//-----------------------------------------------------------------

export interface MACDResult {
  macd: number[];
  signal: number[];
  histogram: number[];
}

export function MACD(
  values: readonly number[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9,
): MACDResult {
  if (!Number.isInteger(signalPeriod) || signalPeriod < 1) {
    throw new RangeError("signalPeriod debe ser un entero >= 1");
  }
  // TA-Lib intercambia los periodos si vienen invertidos
  if (slowPeriod < fastPeriod)
    [fastPeriod, slowPeriod] = [slowPeriod, fastPeriod];

  let start = 0;
  while (start < values.length && Number.isNaN(values[start]!)) start++;

  const slow = EMA(values, slowPeriod);

  // Como TA-Lib: la EMA rápida arranca más tarde, para que su semilla
  // termine en la misma vela que la semilla de la EMA lenta
  const offset = start + slowPeriod - fastPeriod;
  const fast = EMA(values.slice(offset), fastPeriod);

  const line = values.map((_, i) =>
    i < offset ? NaN : fast[i - offset]! - slow[i]!,
  );
  const signal = signalPeriod === 1 ? [...line] : EMA(line, signalPeriod);

  // TA-Lib devuelve las tres series a partir de la primera señal válida
  const macd = line.map((v, i) => (Number.isNaN(signal[i]!) ? NaN : v));
  const histogram = macd.map((v, i) => v - signal[i]!);

  return { macd, signal, histogram };
}

//--------------------------------------------- VISUAL CONTRACT -----

const startTime = 1_704_067_200;
const ohlcvData = createOHLCV(1000).map((bar, index) => ({
  ...bar,
  time: startTime + index * 3600,
}));
const chartTimes = ohlcvData.map((bar) => bar.time);
const emaOutput = EMA(
  ohlcvData.map((bar) => bar.close),
  55,
).map((value) => (Number.isFinite(value) ? value : null));

const ema20Output = EMA(
  ohlcvData.map((bar) => bar.close),
  200,
).map((value) => (Number.isFinite(value) ? value : null));

const macdOutput = MACD(ohlcvData.map((bar) => bar.close));

// Each update creates a complete serializable snapshot; primitives never
// mutate the input arrays, and the frontend owns projection and interaction.
const engine = new ChartGenerator();

const chart2 = engine.createChart({
  id: "macd",
  title: "MACD",
  timeline: chartTimes,
});
chart2.line(macdOutput.macd, {
  id: "macd-line",
  label: "MACD",
  color: "white",
});
chart2.line(macdOutput.signal, {
  id: "signal-line",
  label: "Signal",
  color: "yellow",
});
chart2.histogram(macdOutput.histogram, {
  id: "histogram",
  label: "Histogram",
  color: "purple",
  negativeColor: "#ef5350",
}, (ctx) => {
  for (let index = 1; index < ctx.data.length; index += 1) {
    const current = ctx.data[index];
    const previous = ctx.data[index - 1];
    if (current === null || previous === null) continue;

    const rising = current > previous;
    ctx.colorAt(
      ctx.times[index]!,
      current >= 0
        ? rising
          ? "#26a69a"
          : "#80cbc4"
        : rising
          ? "#ef9a9a"
          : "#ef5350",
    );

    if (previous <= 0 && current > 0) {
      ctx.marker({
        time: ctx.times[index]!,
        value: 0,
        shape: "diamond",
        color: "#26a69a",
        label: "Zero",
      });
    }
  }
});

export const JSONInstructions = engine.update();

console.log(JSONInstructions);

