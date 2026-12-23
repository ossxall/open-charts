import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { ChartGenerator } from "open-charts/generator";
import type {
  ChartBuilder,
  ChartDocument,
  OHLCV,
  ProfileBin,
  ScalarValue,
} from "open-charts/generator";
import { createOHLCV } from "../compiler/utils.js";

interface PrimitiveExample {
  name: string;
  title: string;
  expectedTypes: readonly string[];
  add(chart: ChartBuilder, bars: readonly OHLCV[]): void;
}

const outputDirectory = dirname(fileURLToPath(import.meta.url));
const bars = createOHLCV(1_000);
const closes = bars.map((bar) => bar.close);
const times = bars.map((bar) => bar.time);
const centeredCloses = closes.map((close) => close - closes[0]!);
const bandUpper = closes.map(
  (close, index) => close + 0.75 + Math.sin(index / 18) * 0.2,
);
const bandLower = closes.map(
  (close, index) => close - 0.75 - Math.sin(index / 18) * 0.2,
);
const changes: ScalarValue[] = closes.map((close, index) =>
  index === 0 ? null : close - closes[index - 1]!,
);

const examples: readonly PrimitiveExample[] = [
  {
    name: "candles",
    title: "Candles",
    expectedTypes: ["candles"],
    add: (chart, data) => {
      chart.candles(data, {
        id: "candles",
        label: "OHLC",
        bullColor: "#26a69a",
        bearColor: "#ef5350",
      });
    },
  },
  {
    name: "bars",
    title: "OHLC Bars",
    expectedTypes: ["bars"],
    add: (chart, data) => {
      chart.bars(data, {
        id: "bars",
        label: "OHLC",
        bullColor: "#26a69a",
        bearColor: "#ef5350",
      });
    },
  },
  {
    name: "line",
    title: "Line",
    expectedTypes: ["line"],
    add: (chart) => {
      chart.line(closes, {
        id: "line",
        label: "Close",
        color: "#64b5f6",
        lineWidth: 2,
      });
    },
  },
  {
    name: "step",
    title: "Step",
    expectedTypes: ["step"],
    add: (chart) => {
      chart.step(closes, {
        id: "step",
        label: "Close",
        color: "#ffb74d",
        lineWidth: 2,
      });
    },
  },
  {
    name: "dots",
    title: "Dots",
    expectedTypes: ["dots"],
    add: (chart) => {
      const sparseCloses = closes.map((close, index) =>
        index % 8 === 0 ? close : null,
      );
      chart.dots(sparseCloses, {
        id: "dots",
        label: "Close",
        color: "#ba68c8",
      });
    },
  },
  {
    name: "area",
    title: "Area",
    expectedTypes: ["area"],
    add: (chart) => {
      chart.area(centeredCloses, {
        id: "area",
        label: "Change from first close",
        color: "#4db6ac",
        baseValue: 0,
      });
    },
  },
  {
    name: "band",
    title: "Band",
    expectedTypes: ["band"],
    add: (chart) => {
      chart.band(bandUpper, bandLower, {
        id: "band",
        label: "Price envelope",
        color: "#7e57c2",
        fillOpacity: 0.2,
      });
    },
  },
  {
    name: "price-line",
    title: "Price Line",
    expectedTypes: ["candles", "priceLine"],
    add: (chart, data) => {
      const reference = data[500];
      if (!reference) {
        throw new RangeError("Price line preview data is missing its reference bar.");
      }
      chart
        .candles(data, {
          id: "candles",
          label: "OHLC",
          bullColor: "#26a69a",
          bearColor: "#ef5350",
        })
        .priceLine(reference.close, {
          id: "price-line",
          label: "Reference price",
          color: "#ffee58",
          lineStyle: "dashed",
          axisLabel: true,
        });
    },
  },
  {
    name: "time-line",
    title: "Time Line",
    expectedTypes: ["candles", "timeLine"],
    add: (chart, data) => {
      const eventBar = data[650];
      if (!eventBar) {
        throw new RangeError("Time line preview data is missing its event bar.");
      }
      chart
        .candles(data, {
          id: "candles",
          label: "OHLC",
          bullColor: "#26a69a",
          bearColor: "#ef5350",
        })
        .timeLine(eventBar.time, {
          id: "time-line",
          label: "Event",
          color: "#ffee58",
          lineStyle: "dotted",
        });
    },
  },
  {
    name: "profile",
    title: "Volume and Estimated Delta Profiles",
    expectedTypes: ["profile"],
    add: (chart, data) => {
      const windowSize = 14;
      const windowCount = 12;
      const colors = [
        "#42a5f5",
        "#7e57c2",
        "#26a69a",
        "#ffa726",
        "#ec407a",
        "#8d6e63",
      ];
      const volumeProfiles = Array.from({ length: windowCount }, (_, index) => {
        const startIndex = index * windowSize;
        const endIndex = startIndex + windowSize;
        const start = data[startIndex];
        const end = data[endIndex - 1];
        if (!start || !end) {
          throw new RangeError("Profile preview data does not cover every window.");
        }
        return {
          id: `volume-window-${index + 1}`,
          metric: "volume" as const,
          placement: {
            type: "range" as const,
            startTime: start.time,
            endTime: end.time,
          },
          color: colors[index % colors.length]!,
          bins: buildProfileBins(data, startIndex, endIndex, "volume"),
        };
      });
      const deltaStart = data.length - windowSize * windowCount;
      const deltaEnd = data.length;

      chart.profile(
        [
          ...volumeProfiles,
          {
            id: "edge-delta",
            metric: "delta",
            placement: { type: "edge", side: "right" },
            bins: buildProfileBins(data, deltaStart, deltaEnd, "delta"),
          },
        ],
        {
          id: "profiles",
          label: "14-bar volume profiles and estimated edge delta",
          maxWidth: 150,
          opacity: 0.8,
        },
      );
    },
  },
  {
    name: "histogram",
    title: "Histogram",
    expectedTypes: ["histogram"],
    add: (chart) => {
      chart.histogram(
        changes,
        {
          id: "histogram",
          label: "Close change",
          color: "#26a69a",
          negativeColor: "#ef5350",
          baseValue: 0,
        },
        (context) => {
          for (let index = 1; index < context.data.length; index += 1) {
            const current = context.data[index];
            const previous = context.data[index - 1];
            if (current === null || previous === null) continue;

            if (previous <= 0 && current > 0) {
              context.marker({
                time: context.times[index]!,
                value: current,
                shape: "diamond",
                color: "#ffee58",
                label: "Up",
              });
            }
          }
        },
      );
    },
  },
  {
    name: "custom",
    title: "Custom",
    expectedTypes: ["custom"],
    add: (chart) => {
      chart.custom(
        centeredCloses,
        {
          id: "custom",
          label: "Custom line",
          color: "#90caf9",
          lineWidth: 2,
        },
        (context) => {
          const shadeStart = context.times[400];
          const shadeEnd = context.times[520];
          const boxStart = context.times[560];
          const boxEnd = context.times[700];
          const rayStart = context.times[300];
          const rayEnd = context.times[380];
          if (
            shadeStart !== undefined &&
            shadeEnd !== undefined &&
            boxStart !== undefined &&
            boxEnd !== undefined &&
            rayStart !== undefined &&
            rayEnd !== undefined
          ) {
            context.timeRange({
              startTime: shadeStart,
              endTime: shadeEnd,
              color: "#ffb74d",
              opacity: 0.12,
            });
            context.rectangle({
              startTime: boxStart,
              endTime: boxEnd,
              topValue: 1.2,
              bottomValue: -0.8,
              color: "#26a69a",
              fillOpacity: 0.16,
            });
            context.line(
              [
                { time: rayStart, value: 0.5 },
                { time: rayEnd, value: 0.9 },
              ],
              { color: "#ffee58", lineWidth: 2, extend: "right" },
            );
          }
          context.line(
            context.data.map((value, index) =>
              value === null
                ? null
                : { time: context.times[index]!, value },
            ),
          );
        },
      );
    },
  },
];

function buildProfileBins(
  data: readonly OHLCV[],
  startIndex: number,
  endIndex: number,
  metric: "volume" | "delta",
): ProfileBin[] {
  const window = data.slice(startIndex, endIndex);
  if (window.length === 0) {
    throw new RangeError("Profile preview windows must contain OHLCV data.");
  }

  const low = Math.floor(Math.min(...window.map((bar) => bar.low)));
  const observedHigh = Math.ceil(Math.max(...window.map((bar) => bar.high)));
  const high = observedHigh > low ? observedHigh : low + 1;
  const binCount = 12;
  const binSize = (high - low) / binCount;
  const bins: ProfileBin[] = Array.from({ length: binCount }, (_, index) => ({
    low: low + index * binSize,
    high: index === binCount - 1 ? high : low + (index + 1) * binSize,
    value: 0,
  }));

  for (const bar of window) {
    const rawIndex = Math.floor((bar.close - low) / binSize);
    const binIndex = Math.max(0, Math.min(binCount - 1, rawIndex));
    const direction = bar.close >= bar.open ? 1 : -1;
    bins[binIndex]!.value += metric === "delta"
      ? direction * bar.volume
      : bar.volume;
  }

  return bins;
}

const browserEntry = `
import { ChartClient } from "open-charts/client";
import "open-charts/style.css";
import type { ChartDocument } from "open-charts/generator";

const chartElement = document.querySelector<HTMLElement>("#chart");
const documentElement = document.querySelector<HTMLScriptElement>(
  "#chart-document",
);

if (!chartElement || !documentElement?.textContent) {
  throw new Error("The chart preview document or mount element is missing.");
}

const chartDocument = JSON.parse(documentElement.textContent) as ChartDocument;
const client = new ChartClient();
client.mount(chartElement, chartDocument);
window.addEventListener("pagehide", () => client.destroy(), { once: true });
`;

function createDocument(example: PrimitiveExample): ChartDocument {
  const generator = new ChartGenerator();
  const chart = generator.createChart({
    id: `primitive-${example.name}`,
    title: example.title,
    timeline: times,
  });
  example.add(chart, bars);

  const document = generator.build();
  const series = document.charts[0]?.series;
  const actualTypes = series?.map(({ type }) => type);
  if (
    document.charts.length !== 1 ||
    actualTypes?.length !== example.expectedTypes.length ||
    example.expectedTypes.some((type, index) => actualTypes?.[index] !== type)
  ) {
    throw new Error(
      `The '${example.name}' preview must contain these primitive series in order: ${example.expectedTypes.join(", ")}.`,
    );
  }

  return document;
}

function createHtml(title: string, document: ChartDocument): string {
  const serializedDocument = JSON.stringify(document).replaceAll("<", "\\u003c");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="dark" />
    <title>${title} Primitive Preview</title>
    <style>
      html, body, #chart {
        width: 100%;
        height: 100%;
        margin: 0;
      }
      body {
        overflow: hidden;
        background: #0f172a;
      }
      #chart {
        display: flex;
        min-width: 0;
        min-height: 0;
      }
      #chart > .chart-client__chart {
        display: flex;
        flex: 1 0 320px;
        width: 100%;
        min-width: 0;
        min-height: 320px;
      }
      #chart > .chart-client__chart > .open-charts-root {
        flex: 1 1 0%;
        min-height: 0;
      }
    </style>
  </head>
  <body>
    <main id="chart" aria-label="${title} chart preview"></main>
    <script id="chart-document" type="application/json">${serializedDocument}</script>
    <script type="module" src="./main.ts"></script>
  </body>
</html>
`;
}

async function generatePreview(
  example: PrimitiveExample,
  sourceRoot: string,
): Promise<void> {
  const sourceDirectory = join(sourceRoot, example.name);
  const outputPath = join(outputDirectory, example.name);
  const bundlePath = join(sourceDirectory, "bundle");
  await mkdir(sourceDirectory, { recursive: true });
  await mkdir(outputPath, { recursive: true });

  await writeFile(
    join(sourceDirectory, "index.html"),
    createHtml(example.title, createDocument(example)),
  );
  await writeFile(join(sourceDirectory, "main.ts"), browserEntry);

  await build({
    configFile: false,
    root: sourceDirectory,
    base: "./",
    build: {
      outDir: bundlePath,
      emptyOutDir: true,
      rollupOptions: {
        input: join(sourceDirectory, "index.html"),
      },
    },
  });

  const builtHtml = await readFile(join(bundlePath, "index.html"), "utf8");
  const standaloneHtml = await inlineBuiltAssets(bundlePath, builtHtml);
  await removePreviouslyGeneratedAssets(outputPath);
  await writeFile(join(outputPath, "index.html"), standaloneHtml);
}

async function inlineBuiltAssets(
  bundlePath: string,
  html: string,
): Promise<string> {
  const scriptTags = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/gi)];
  if (scriptTags.length !== 1) {
    throw new Error(
      `Expected one bundled JavaScript file, received ${scriptTags.length}.`,
    );
  }

  const scriptTag = scriptTags[0]!;
  const scriptUrl = scriptTag[1]!;
  const scriptPath = join(bundlePath, scriptUrl.replace(/^\.\//, ""));
  const javascript = (await readFile(scriptPath, "utf8")).replace(
    /<\/script/gi,
    "<\\/script",
  );
  let standaloneHtml = html.replace(
    scriptTag[0],
    `<script type="module">\n${javascript}\n</script>`,
  );

  const stylesheetTags = [
    ...standaloneHtml.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/gi),
  ];
  for (const stylesheetTag of stylesheetTags) {
    const stylesheetUrl = stylesheetTag[0].match(/\bhref="([^"]+)"/i)?.[1];
    if (!stylesheetUrl) {
      throw new Error("The generated stylesheet link is missing its href.");
    }

    const stylesheetPath = join(
      bundlePath,
      stylesheetUrl.replace(/^\.\//, ""),
    );
    const css = await readFile(stylesheetPath, "utf8");
    standaloneHtml = standaloneHtml.replace(
      stylesheetTag[0],
      `<style>\n${css}\n</style>`,
    );
  }

  return standaloneHtml.replace(/[ \t]+$/gm, "");
}

async function removePreviouslyGeneratedAssets(outputPath: string): Promise<void> {
  let previousHtml: string;
  try {
    previousHtml = await readFile(join(outputPath, "index.html"), "utf8");
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return;
    }
    throw error;
  }

  const assetNames = new Set(
    [...previousHtml.matchAll(/(?:src|href)="\.\/assets\/([^"]+)"/g)].map(
      (match) => basename(match[1]!),
    ),
  );
  for (const assetName of assetNames) {
    await rm(join(outputPath, "assets", assetName), { force: true });
  }
}

async function main(): Promise<void> {
  const sourceRoot = await mkdtemp(join(outputDirectory, ".build-"));
  try {
    for (const example of examples) {
      await generatePreview(example, sourceRoot);
      console.info(`Generated ${example.name}/index.html`);
    }
  } finally {
    await rm(sourceRoot, { recursive: true, force: true });
  }
}

await main();
