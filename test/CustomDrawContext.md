# CustomDrawContext examples

`draw(context)` runs when `ChartGenerator.update()` builds a snapshot. It can
read the primitive's values and timeline, then add serializable drawing
commands in time/value coordinates. It does not receive a Canvas context.

## Draw a series with its default style

The line inherits `color` and `lineWidth` from the primitive options:

```ts
chart1.custom(
  ema20Output,
  {
    id: "ema200",
    label: "EMA 200",
    color: "white",
    lineWidth: 3,
  },
  (ctx) => {
    ctx.line(
      ctx.data.map((value, index) =>
        value === null ? null : { time: ctx.times[index]!, value },
      ),
    );
  },
);
```

## Add a separately styled horizontal level

Multiple `ctx.line()` calls add multiple lines. Use chart timestamps for the
horizontal line endpoints:

```ts
  (ctx) => {
    const ema = ctx.data.map((value, index) =>
      value === null ? null : { time: ctx.times[index]!, value },
    );
    ctx.line(ema);

    const startIndex = Math.max(0, ctx.times.length - 80);
    const endIndex = ctx.times.length - 1;

    const startTime = ctx.times[startIndex];
    const endTime = ctx.times[endIndex];

    if (startTime !== undefined && endTime !== undefined) {
      ctx.line(
        [
          { time: startTime, value: 100 },
          { time: endTime, value: 100 },
        ],
        { color: "red", lineWidth: 1 },
      );
    }
  },
```

## Highlight values above a threshold

Returning `null` breaks the line at that point. Consecutive qualifying values
are drawn in the override color:

```ts
(ctx) => {
  const aboveThreshold = ctx.data.map((value, index) =>
    value !== null && value >= 150 ? { time: ctx.times[index]!, value } : null,
  );

  ctx.line(aboveThreshold, {
    color: "#26a69a",
    lineWidth: 2,
  });
};
```

## Current limits

- Coordinates are chart `time` and `value`, not pixels.
- Each custom drawing call currently emits a line.
- `ctx.data` and `ctx.times` are readonly; the callback should not mutate input
  or use side effects if deterministic snapshots are required.
- Canvas access, DOM access, markers, text, and other shapes are not currently
  part of `CustomDrawContext`.
