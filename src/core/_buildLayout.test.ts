import { afterEach, expect, test, vi } from "vitest";
import type { ChartEngine } from "./ChartEngine";
import { _buildLayout } from "./_buildLayout";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("adds an instance root without replacing existing host content", () => {
  const root = {
    className: "",
    style: {},
    innerHTML: "",
  } as unknown as HTMLElement;
  const createElement = vi.fn(() => root);
  vi.stubGlobal("document", { createElement });

  const existingChild = {} as HTMLElement;
  const children: HTMLElement[] = [existingChild];
  const host = {
    children,
    append(node: HTMLElement) {
      children.push(node);
    },
  } as unknown as HTMLElement;
  const engine = {
    area: host,
  } as ChartEngine;

  _buildLayout(engine);

  expect(createElement).toHaveBeenCalledWith("div");
  expect(children).toEqual([existingChild, root]);
  expect(engine.rootEl).toBe(root);
  expect(root.className).toBe("open-charts-root");
  expect(root.innerHTML).toContain("open-charts-canvas-main");
  expect(root.innerHTML).not.toMatch(/\sid=/);
});
